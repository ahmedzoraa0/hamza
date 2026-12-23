package com.aaz.player

import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.util.UnstableApi
import java.nio.ByteBuffer
import kotlin.math.*
import org.json.JSONObject

/** Five complementary PCM bands. Unity settings leave the original samples untouched.
 *  Metering uses decoded audio only and never needs microphone permission. */
@UnstableApi
class HamzaMixer : BaseAudioProcessor() {
    private data class Mix(
        val gains: DoubleArray = DoubleArray(5) { 1.0 }, val pan: Double = 0.0,
        val repair: Boolean = false, val mono: Boolean = false, val swap: Boolean = false,
        val compress: Boolean = false, val normalize: Boolean = false
    )
    @Volatile private var mix = Mix()
    @Volatile var peaks = DoubleArray(5)
        private set
    private val low = Array(2) { DoubleArray(4) }
    private val alpha = DoubleArray(4)
    private var level = 1.0
    private var silentLeft = 0
    private var silentRight = 0

    fun configureMix(o: JSONObject) {
        val gains = DoubleArray(5) { k ->
            val db = o.optJSONArray("gains")?.optDouble(k, 0.0) ?: 0.0
            10.0.pow(db.coerceIn(-12.0, 12.0) / 20.0)
        }
        mix = Mix(gains, o.optDouble("balance", 0.0).coerceIn(-100.0, 100.0)/100,
            o.optBoolean("repair"), o.optBoolean("mono"), o.optBoolean("swap"),
            o.optBoolean("compress"), o.optBoolean("normalize"))
    }

    override fun onConfigure(inputAudioFormat: AudioProcessor.AudioFormat): AudioProcessor.AudioFormat {
        return if (inputAudioFormat.encoding == C.ENCODING_PCM_16BIT && inputAudioFormat.channelCount in 1..2)
            inputAudioFormat else AudioProcessor.AudioFormat.NOT_SET
    }

    override fun onFlush() {
        for (a in low) a.fill(0.0)
        silentLeft = 0
        silentRight = 0
        level = 1.0
        peaks = DoubleArray(5)
        val freq = doubleArrayOf(140.0, 500.0, 2000.0, 7000.0)
        if (inputAudioFormat.sampleRate > 0)
            for (k in alpha.indices) alpha[k] = 1 - exp(-2 * PI * freq[k] / inputAudioFormat.sampleRate)
    }

    private fun filter(sample: Double, channel: Int, cfg: Mix, meter: DoubleArray): Double {
        var prev = 0.0
        var result = sample
        for (k in 0..4) {
            val next = if (k == 4) sample else {
                low[channel][k] += alpha[k] * (sample - low[channel][k])
                low[channel][k]
            }
            val band = next - prev
            result += band * (cfg.gains[k] - 1)
            meter[k] = max(meter[k], abs(band))
            prev = next
        }
        return result
    }

    private fun output(sample: Double, cfg: Mix): Short {
        var x = sample * if (cfg.normalize) level else 1.0
        if (cfg.compress && abs(x) > 10000) x = sign(x) * (10000 + (abs(x) - 10000) * 0.35)
        return x.roundToInt().coerceIn(-32768, 32767).toShort()
    }

    override fun queueInput(inputBuffer: ByteBuffer) {
        val cfg = mix
        val out = replaceOutputBuffer(inputBuffer.remaining())
        val stereo = inputAudioFormat.channelCount == 2
        val meter = DoubleArray(5)
        val hold = inputAudioFormat.sampleRate / 5
        var lp = 0.0
        var rp = 0.0
        var peak = 0.0
        val frames = inputBuffer.remaining() / inputAudioFormat.bytesPerFrame
        repeat(frames) {
            var l = filter(inputBuffer.short.toDouble(), 0, cfg, meter)
            var r = if (stereo) filter(inputBuffer.short.toDouble(), 1, cfg, meter) else l
            lp = max(lp, abs(l))
            rp = max(rp, abs(r))
            peak = max(peak, max(lp, rp))
            if (cfg.repair && silentLeft >= hold && lp < 120) l = r
            if (cfg.repair && silentRight >= hold && rp < 120) r = l
            if (cfg.mono) { l = (l + r) / 2; r = l }
            if (cfg.swap) { val t = l; l = r; r = t }
            out.putShort(output(l * if (stereo) min(1.0, 1 - cfg.pan) else 1.0, cfg))
            if (stereo) out.putShort(output(r * min(1.0, 1 + cfg.pan), cfg))
        }
        silentLeft = if (rp > 180 && lp < rp * .01) min(hold, silentLeft + frames) else 0
        silentRight = if (lp > 180 && rp < lp * .01) min(hold, silentRight + frames) else 0
        if (peak > 180 && cfg.normalize) {
            val target = (24500 / peak).coerceIn(.35, 2.0)
            level += (target - level) * if (target < level) .5 else .015
        } else if (!cfg.normalize) level = 1.0
        for (i in meter.indices) meter[i] = max(peaks[i] * .92, sqrt(meter[i] / 25000).coerceAtMost(1.0))
        peaks = meter
        out.flip()
    }
}
