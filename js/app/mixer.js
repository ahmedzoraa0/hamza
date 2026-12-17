import { createVisualizer } from '../modules/visualizer.js';
import { makeOverdriveCurve } from '../modules/volume-overdrive.js';
import { channelGraph, enabled as channelsActive } from '../player/channel-tools.js';

const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000];

export function createMixer({el, state, channels, resolveEffectiveSinkId, handleAudioSinkFallback, isNative, log}) {
  return {
    ctx: null,
    source: null,
    filters: [],
    preamp: null,
    overdrive: null,
    overdriveGainWanted: 1,
    analyser: null,
    freqData: null,
    timeData: null,
    rafId: null,
    initialized: false,
    failed: false,
    analyserL: null,
    analyserR: null,
    freqDataL: null,
    freqDataR: null,
    viz: null,
    connecting: false,
    unlockListenerBound: false,

    hasActiveDSP() {
      if (channelsActive(channels.settings)) return true;
      if (state.preampGain > 1.001) return true;
      if (Number.isFinite(state.volume) && state.volume > 1) return true;
      return Array.isArray(state.eqGains) && state.eqGains.some((g) => Math.abs(Number(g) || 0) > 0.05);
    },

    needsAudioGraph() {
      if (isNative()) return false; // the element is silent while native decodes
      return this.hasActiveDSP() || Boolean(el.audioStage && !el.audioStage.hidden);
    },

    bindGestureUnlock() {
      if (this.unlockListenerBound) return;
      this.unlockListenerBound = true;
      const unlock = () => {
        this.unlockListenerBound = false;
        document.removeEventListener('pointerdown', unlock, true);
        document.removeEventListener('keydown', unlock, true);
        if (!this.initialized && this.needsAudioGraph() && !el.media.paused) {
          this.ensureInit(true);
        } else if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch((err) => log('audio.ctx.resumeGesture', err));
        }
      };
      document.addEventListener('pointerdown', unlock, true);
      document.addEventListener('keydown', unlock, true);
    },

    ensureInit(force = false) {
      if (this.failed) return false;
      if (this.initialized) {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch((err) => log('audio.ctx.resume', err));
        }
        return true;
      }
      // Keep native <video>/<audio> OS default playback untouched until EQ, Preamp, or Audio Visualizer is actually needed!
      // This prevents WebView2's AudioContext from silencing newly launched files before a channel is manually chosen.
      if (!force && !this.needsAudioGraph()) {
        return false;
      }
      if (this.connecting) return false;

      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) {
          this.failed = true;
          return false;
        }
        const effectiveSink = resolveEffectiveSinkId(state.audioSinkId);
        if (!this.ctx) {
          if (effectiveSink) {
            try {
              this.ctx = new AudioCtx({ sinkId: effectiveSink });
            } catch (err) {
              this.ctx = new AudioCtx();
              handleAudioSinkFallback('audio.ctx.constructorSinkId', err);
            }
          } else {
            this.ctx = new AudioCtx();
          }
        }

        const finalizeGraph = () => {
          if (this.initialized || this.failed || !this.ctx) return true;
          try {
            this.source = this.ctx.createMediaElementSource(el.media);

            this.filters = EQ_FREQUENCIES.map((freq, idx) => {
              const filter = this.ctx.createBiquadFilter();
              filter.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
              filter.frequency.value = freq;
              filter.Q.value = 1.05;
              filter.gain.value = state.eqGains[idx] || 0;
              return filter;
            });

            this.preamp = this.ctx.createGain();
            this.preamp.gain.value = state.preampGain || 1;

            // Volume overdrive stage (100%..200%): soft-limited WaveShaper so
            // amplified peaks can never hard-clip past the tested ceiling.
            this.overdrive = this.ctx.createWaveShaper();
            this.overdrive.oversample = '4x';
            if (this.overdriveGainWanted > 1) {
              this.overdrive.curve = makeOverdriveCurve(this.overdriveGainWanted);
            }

            this.analyser = this.ctx.createAnalyser();
            this.analyser.fftSize = 2048;
            this.analyser.smoothingTimeConstant = 0.72;
            this.analyser.minDecibels = -92;
            this.analyser.maxDecibels = -22;
            this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
            this.timeData = new Uint8Array(this.analyser.fftSize);

            let node = this.source;
            for (const f of this.filters) {
              node.connect(f);
              node = f;
            }
            node.connect(this.preamp);
            try {
              this.routeChannels = channelGraph(this.ctx, this.preamp, this.overdrive, el.media, channels.settings);
            } catch (err) {
              log('audio.channelGraph', err);
              this.preamp.disconnect();
              this.preamp.connect(this.overdrive);
            }
            this.overdrive.connect(this.analyser);
            this.analyser.connect(this.ctx.destination);

            // Per-channel analysers (dead-end taps) power the Stereo Bars visualizer.
            try {
              const splitter = this.ctx.createChannelSplitter(2);
              this.analyserL = this.ctx.createAnalyser();
              this.analyserR = this.ctx.createAnalyser();
              for (const an of [this.analyserL, this.analyserR]) {
                an.fftSize = 1024;
                an.smoothingTimeConstant = 0.72;
                an.minDecibels = -92;
                an.maxDecibels = -22;
              }
              this.freqDataL = new Uint8Array(this.analyserL.frequencyBinCount);
              this.freqDataR = new Uint8Array(this.analyserR.frequencyBinCount);
              this.overdrive.connect(splitter);
              splitter.connect(this.analyserL, 0);
              splitter.connect(this.analyserR, 1);
            } catch (err) {
              this.analyserL = null;
              this.analyserR = null;
              log('audio.stereoAnalysers', err);
            }

            this.initialized = true;
            this.connecting = false;

            // Bind concrete hardware audio sink if resolved (never call setSinkId('') redundantly on fresh AudioContext)
            const targetSink = resolveEffectiveSinkId(state.audioSinkId);
            if (targetSink && typeof this.ctx.setSinkId === 'function' && this.ctx.sinkId !== targetSink) {
              this.ctx.setSinkId(targetSink).catch((err) => {
                handleAudioSinkFallback('audio.ctx.setSinkId', err);
              });
            }
            return true;
          } catch (err) {
            log('audio.finalizeGraph', err);
            this.connecting = false;
            this.failed = true;
            return false;
          }
        };

        // Only attach MediaElementSource when AudioContext is confirmed running — never hijack <video> with a suspended context!
        if (this.ctx.state === 'running') {
          return finalizeGraph();
        }

        this.connecting = true;
        this.ctx.resume()
          .then(() => {
            this.connecting = false;
            if (this.ctx && this.ctx.state === 'running') {
              finalizeGraph();
            } else {
              this.bindGestureUnlock();
            }
          })
          .catch((err) => {
            log('audio.ctx.resumeInit', err);
            this.connecting = false;
            this.bindGestureUnlock();
          });
        return false;
      } catch (err) {
        log('audio.ensureInit', err);
        this.connecting = false;
        this.failed = true;
        return false;
      }
    },

    /**
     * Volume >100% gain stage. Returns false when the Web Audio path is
     * unavailable so the caller can clamp honestly at 100% instead of
     * claiming amplification the output never receives.
     */
    setOverdrive(gain) {
      const g = Math.max(1, Number(gain) || 1);
      this.overdriveGainWanted = g;
      if (g <= 1) {
        if (this.overdrive) this.overdrive.curve = null;
        return true;
      }
      if (this.failed) return false;
      if (!this.initialized) {
        this.ensureInit(true); // async; curve applied in finalizeGraph
        return !this.failed;
      }
      if (this.overdrive) this.overdrive.curve = makeOverdriveCurve(g);
      return true;
    },

    applyEQ() {
      if (!this.initialized) {
        if (this.hasActiveDSP()) this.ensureInit(true);
        return;
      }
      this.filters.forEach((filter, idx) => {
        filter.gain.setTargetAtTime(state.eqGains[idx] || 0, this.ctx.currentTime, 0.02);
      });
      if (this.preamp) {
        this.preamp.gain.setTargetAtTime(state.preampGain || 1, this.ctx.currentTime, 0.02);
      }
    },

    /** Refreshes the analyser byte arrays and hands them to the visualizer engine. */
    getVizSources() {
      if (!this.initialized || !this.analyser) return null;
      this.analyser.getByteFrequencyData(this.freqData);
      let freqL = null;
      let freqR = null;
      if (this.analyserL && this.analyserR) {
        this.analyserL.getByteFrequencyData(this.freqDataL);
        this.analyserR.getByteFrequencyData(this.freqDataR);
        freqL = this.freqDataL;
        freqR = this.freqDataR;
      }
      return {
        freq: this.freqData,
        freqL,
        freqR,
        sampleRate: this.ctx ? this.ctx.sampleRate : 48000,
      };
    },

    ensureViz() {
      if (this.viz || !el.visualizerCanvas) return this.viz;
      this.viz = createVisualizer({
        canvas: el.visualizerCanvas,
        hero: el.audioStage ? el.audioStage.querySelector('.audio-hero-inner') : null,
        getSources: () => this.getVizSources(),
        isPlaying: () => !el.media.paused && !el.media.ended,
        isVisible: () => Boolean(el.audioStage) && !el.audioStage.hidden,
        logoUrl: './brand/hamza-icon.svg',
        onLevel: (level) => {
          const root = document.documentElement;
          const bass = Math.round(Math.max(0, Math.min(1, Number(level && level.bass) || 0)) * 100) / 100;
          const pulse = Math.round(Math.max(0, Math.min(1, Number(level && level.pulse) || 0)) * 100) / 100;
          if (root.style.getPropertyValue('--audio-bass') !== String(bass)) root.style.setProperty('--audio-bass', String(bass));
          if (root.style.getPropertyValue('--audio-pulse') !== String(pulse)) root.style.setProperty('--audio-pulse', String(pulse));
          const live = level && level.playing && level.hasData ? 'live' : 'idle';
          if (root.dataset.audio !== live) root.dataset.audio = live;
        },
      });
      this.viz.setPrefs(state.vizPrefs);
      this.viz.setMode(state.vizMode);
      return this.viz;
    },

    startVisualizer() {
      const viz = this.ensureViz();
      if (viz) viz.start();
    },

    stopVisualizer() {
      const viz = this.ensureViz();
      if (viz) viz.stop();
    },

    renderIdleFrame() {
      const viz = this.ensureViz();
      if (viz) viz.renderIdle();
    }
  };
}
