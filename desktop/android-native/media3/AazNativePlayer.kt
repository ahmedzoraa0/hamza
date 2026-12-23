package com.aaz.player

import android.graphics.Color
import android.graphics.Rect
import android.os.Handler
import android.os.Looper
import android.view.SurfaceView
import android.view.View
import android.webkit.WebView
import android.widget.FrameLayout
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.Tracks
import androidx.media3.common.VideoSize
import androidx.media3.common.text.CueGroup
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlaybackException
import androidx.media3.exoplayer.ExoPlayer
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Native playback engine (Media3 / ExoPlayer) used for files the WebView cannot play.
 *
 * - Plays `content://` URIs directly (no local HTTP server).
 * - Audio: platform MediaCodec first, FFmpeg software decoders (Media3 FFmpeg extension, when present on the class path)
 *   as fallback. Video: hardware MediaCodec only; a missing decoder is reported with the codec name.
 * - Video is rendered into a SurfaceView placed BEHIND the (transparent) WebView at the rectangle the web layer reports.
 * - Every call arrives on the JavaBridge thread and is posted to the main thread (ExoPlayer's application thread).
 *
 * Wire protocol: see js/core/desktop-bridge.js (`createNativePlayerApi`) and js/core/native-media-shim.js.
 */
@UnstableApi
class AazNativePlayer(
    private val activity: MainActivity,
    private val webView: WebView,
    private val sink: AazEventSink,
) : AazNativeEngine {

    private val main = Handler(Looper.getMainLooper())
    private val mixer = HamzaMixer()
    private var player: ExoPlayer? = null
    private var surfaceView: SurfaceView? = null
    private var videoWanted = false
    private var readySent = false
    private var loopStartMs = -1L
    private var loopEndMs = -1L
    private var currentName = ""
    private var currentMime = ""
    private var lastVideoW = 0
    private var lastVideoH = 0

    private val audioChoices = ArrayList<Pair<Tracks.Group, Int>>()
    private val textChoices = ArrayList<Pair<Tracks.Group, Int>>()

    @Volatile
    private var tracksJson: String = "{\"ok\":true,\"audio\":[],\"text\":[]}"

    private val ticker = object : Runnable {
        override fun run() {
            val p = player ?: return
            emitPosition(p)
            enforceAbLoop(p)
            if (p.playWhenReady && p.playbackState != Player.STATE_ENDED && p.playbackState != Player.STATE_IDLE) {
                main.postDelayed(this, 250L)
            }
        }
    }

    private val listener = object : Player.Listener {
        override fun onPlaybackStateChanged(state: Int) {
            val p = player ?: return
            when (state) {
                Player.STATE_BUFFERING -> emit(JSONObject().put("type", "state").put("buffering", true).put("playing", false))
                Player.STATE_READY -> {
                    if (!readySent) {
                        readySent = true
                        val size = p.videoSize
                        lastVideoW = size.width
                        lastVideoH = size.height
                        emit(
                            JSONObject()
                                .put("type", "ready")
                                .put("duration", durationSeconds(p))
                                .put("videoWidth", size.width)
                                .put("videoHeight", size.height)
                        )
                    }
                    emit(JSONObject().put("type", "state").put("playing", p.playWhenReady))
                    startTicker()
                }
                Player.STATE_ENDED -> {
                    emitPosition(p)
                    emit(JSONObject().put("type", "ended"))
                }
                else -> Unit
            }
        }

        override fun onPlayWhenReadyChanged(playWhenReady: Boolean, reason: Int) {
            // Covers pause/play from the notification, headset buttons, audio focus loss and "becoming noisy" (unplug).
            emit(JSONObject().put("type", "state").put("playing", playWhenReady).put("userPaused", !playWhenReady))
            if (playWhenReady) startTicker()
        }

        override fun onPositionDiscontinuity(
            oldPosition: Player.PositionInfo,
            newPosition: Player.PositionInfo,
            reason: Int,
        ) {
            if (reason == Player.DISCONTINUITY_REASON_SEEK || reason == Player.DISCONTINUITY_REASON_SEEK_ADJUSTMENT) {
                emit(JSONObject().put("type", "seeked").put("position", newPosition.positionMs / 1000.0))
            }
        }

        override fun onVideoSizeChanged(videoSize: VideoSize) {
            if (videoSize.width == lastVideoW && videoSize.height == lastVideoH) return
            lastVideoW = videoSize.width
            lastVideoH = videoSize.height
            emit(
                JSONObject()
                    .put("type", "videosize")
                    .put("videoWidth", videoSize.width)
                    .put("videoHeight", videoSize.height)
            )
        }

        override fun onTracksChanged(tracks: Tracks) {
            publishTracks(tracks)
        }

        override fun onCues(cueGroup: CueGroup) {
            val text = cueGroup.cues.joinToString("\n") { it.text?.toString().orEmpty() }.trim()
            emit(JSONObject().put("type", "cue").put("text", text))
        }

        override fun onPlayerError(error: PlaybackException) {
            emit(classifyError(error))
        }
    }

    // ---------------------------------------------------------------- bridge entry

    override fun call(method: String, argsJson: String): String {
        val args = try {
            if (argsJson.isBlank()) JSONObject() else JSONObject(argsJson)
        } catch (_: Exception) {
            JSONObject()
        }
        return try {
            when (method) {
                "mix" -> { mixer.configureMix(args); ok() }
                "load" -> {
                    val uri = android.net.Uri.parse(args.optString("uri"))
                    if (uri.scheme != "content" || uri.authority.isNullOrBlank()) return fail("local-only")
                    main.post {
                        try { load(args) } catch (_: Exception) {
                            emit(JSONObject().put("type", "error").put("kind", "io"))
                        }
                    }
                    ok()
                }
                "play" -> { main.post { player?.play() }; ok() }
                "pause" -> { main.post { player?.pause() }; ok() }
                "seek" -> { val ms = args.optLong("ms", 0L); main.post { player?.seekTo(ms) }; ok() }
                "setRate" -> {
                    val r = args.optDouble("rate", 1.0).toFloat().coerceIn(0.25f, 4f)
                    main.post { player?.setPlaybackSpeed(r) }; ok()
                }
                "setVolume" -> {
                    val v = args.optDouble("volume", 1.0).toFloat().coerceIn(0f, 1f)
                    main.post { volumeState = v; applyVolume() }; ok()
                }
                "setMuted" -> {
                    val muted = args.optBoolean("muted", false)
                    main.post { mutedState = muted; applyVolume() }; ok()
                }
                "setLoop" -> {
                    val loop = args.optBoolean("loop", false)
                    main.post { player?.repeatMode = if (loop) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF }; ok()
                }
                "setRect" -> { val a = args; main.post { applyRect(a) }; ok() }
                "setVideoVisible" -> {
                    val visible = args.optBoolean("visible", false)
                    main.post { setVideoVisible(visible) }; ok()
                }
                "setVideoScaleMode" -> ok() // the web layer already computes the final picture rectangle
                "listTracks" -> tracksJson
                "setAudioTrack" -> { val i = args.optInt("index", -1); main.post { selectTrack(C.TRACK_TYPE_AUDIO, i) }; ok() }
                "setSubtitleTrack" -> { val i = args.optInt("index", -1); main.post { selectTrack(C.TRACK_TYPE_TEXT, i) }; ok() }
                "loadSubtitle" -> fail("handled-by-js") // sidecar srt/vtt are rendered by the web layer (clock = native position)
                "setAbLoop" -> {
                    val s = args.optLong("startMs", -1L)
                    val e = args.optLong("endMs", -1L)
                    main.post { loopStartMs = s; loopEndMs = e }; ok()
                }
                "release" -> { main.post { stopPlayback() }; ok() }
                else -> fail("unknown-method")
            }
        } catch (t: Throwable) {
            fail(t.message ?: "error")
        }
    }

    override fun release() {
        main.post {
            stopPlayback()
            player?.removeListener(listener)
            player?.release()
            player = null
            surfaceView?.let { (it.parent as? FrameLayout)?.removeView(it) }
            surfaceView = null
        }
    }

    // ---------------------------------------------------------------- main-thread operations

    private var mutedState = false
    private var volumeState = 1f

    private fun applyVolume() {
        player?.volume = if (mutedState) 0f else volumeState
    }

    private fun ensurePlayer(): ExoPlayer {
        player?.let { return it }
        val renderers = object : DefaultRenderersFactory(activity) {
            override fun buildAudioSink(context: android.content.Context, enableFloatOutput: Boolean,
                enableAudioTrackPlaybackParams: Boolean): androidx.media3.exoplayer.audio.AudioSink {
                return androidx.media3.exoplayer.audio.DefaultAudioSink.Builder(context)
                    .setAudioProcessors(arrayOf(mixer)).build()
            }
        }
            .setExtensionRendererMode(DefaultRenderersFactory.EXTENSION_RENDERER_MODE_ON) // FFmpeg audio after platform decoders
            .setEnableDecoderFallback(true)
        val p = ExoPlayer.Builder(activity, renderers)
            .setAudioAttributes(
                AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(),
                /* handleAudioFocus = */ true,
            )
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_LOCAL)
            .build()
        p.addListener(listener)
        player = p
        return p
    }

    private fun load(args: JSONObject) {
        val uri = args.optString("uri")
        if (uri.isBlank()) {
            emit(JSONObject().put("type", "error").put("kind", "io").put("message", "empty uri"))
            return
        }
        val p = ensurePlayer()
        currentName = args.optString("name")
        currentMime = args.optString("mime")
        readySent = false
        lastVideoW = 0
        lastVideoH = 0
        loopStartMs = -1L
        loopEndMs = -1L
        audioChoices.clear()
        textChoices.clear()
        tracksJson = "{\"ok\":true,\"audio\":[],\"text\":[]}"
        val item = MediaItem.Builder()
            .setUri(uri)
            .apply { if (currentMime.isNotBlank()) setMimeType(currentMime) }
            .build()
        p.trackSelectionParameters = p.trackSelectionParameters.buildUpon()
            .clearOverrides().setTrackTypeDisabled(C.TRACK_TYPE_TEXT, false).build()
        p.setMediaItem(item, args.optLong("startMs", 0L).coerceAtLeast(0L))
        p.playWhenReady = args.optBoolean("autoPlay", false)
        p.prepare()
        if (videoWanted) bindSurface()
    }

    private fun stopPlayback() {
        main.removeCallbacks(ticker)
        player?.let {
            it.stop()
            it.clearMediaItems()
        }
        setVideoVisible(false)
    }

    private fun startTicker() {
        main.removeCallbacks(ticker)
        main.post(ticker)
    }

    private fun emitPosition(p: ExoPlayer) {
        emit(
            JSONObject()
                .put("type", "position")
                .put("position", p.currentPosition.coerceAtLeast(0L) / 1000.0)
                .put("spectrum", JSONArray(mixer.peaks.toList()))
                .put("duration", durationSeconds(p))
        )
    }

    private fun durationSeconds(p: ExoPlayer): Double {
        val d = p.duration
        return if (d == C.TIME_UNSET || d <= 0L) 0.0 else d / 1000.0
    }

    private fun enforceAbLoop(p: ExoPlayer) {
        if (loopStartMs >= 0L && loopEndMs > loopStartMs && p.currentPosition >= loopEndMs) {
            p.seekTo(loopStartMs)
        }
    }

    // ---------------------------------------------------------------- video surface

    private fun ensureSurface(): SurfaceView? {
        surfaceView?.let { return it }
        val parent = webView.parent as? FrameLayout ?: return null
        val sv = SurfaceView(activity)
        sv.visibility = View.GONE
        parent.addView(sv, 0, FrameLayout.LayoutParams(1, 1)) // index 0: below the WebView
        surfaceView = sv
        return sv
    }

    private fun bindSurface() {
        val sv = ensureSurface() ?: return
        ensurePlayer().setVideoSurfaceView(sv)
    }

    private fun setVideoVisible(visible: Boolean) {
        videoWanted = visible
        if (visible) {
            val sv = ensureSurface()
            if (sv == null) {
                // Parent is not a FrameLayout: audio keeps working, video cannot be shown natively on this device.
                emit(JSONObject().put("type", "error").put("kind", "surface").put("message", "no video surface"))
                return
            }
            bindSurface()
            sv.visibility = View.VISIBLE
            webView.setBackgroundColor(Color.TRANSPARENT)
        } else {
            surfaceView?.let { sv ->
                sv.visibility = View.GONE
                player?.clearVideoSurfaceView(sv)
            }
            webView.setBackgroundColor(Color.TRANSPARENT)
        }
    }

    private fun applyRect(args: JSONObject) {
        val sv = surfaceView ?: return
        val dpr = args.optDouble("dpr", 1.0).takeIf { it > 0.0 } ?: 1.0
        val x = args.optDouble("x", 0.0)
        val y = args.optDouble("y", 0.0)
        val w = max(1, (args.optDouble("w", 0.0) * dpr).roundToInt())
        val h = max(1, (args.optDouble("h", 0.0) * dpr).roundToInt())
        val left = (webView.left + x * dpr).roundToInt()
        val top = (webView.top + y * dpr).roundToInt()
        val lp = FrameLayout.LayoutParams(w, h, android.view.Gravity.TOP or android.view.Gravity.LEFT)
        lp.leftMargin = left
        lp.topMargin = top
        sv.layoutParams = lp
        // Visible part (the video frame) so a zoomed picture never paints outside it
        val cw = (args.optDouble("cw", args.optDouble("w", 0.0)) * dpr).roundToInt()
        val ch = (args.optDouble("ch", args.optDouble("h", 0.0)) * dpr).roundToInt()
        val cl = (webView.left + args.optDouble("cx", x) * dpr).roundToInt() - left
        val ct = (webView.top + args.optDouble("cy", y) * dpr).roundToInt() - top
        sv.clipBounds = if (cw > 0 && ch > 0) Rect(cl, ct, cl + cw, ct + ch) else Rect(0, 0, 0, 0)
    }

    // ---------------------------------------------------------------- tracks

    private fun publishTracks(tracks: Tracks) {
        audioChoices.clear()
        textChoices.clear()
        val audio = JSONArray()
        val text = JSONArray()
        for (group in tracks.groups) {
            val type = group.type
            if (type != C.TRACK_TYPE_AUDIO && type != C.TRACK_TYPE_TEXT) continue
            for (i in 0 until group.length) {
                if (!group.isTrackSupported(i)) continue
                val f = group.getTrackFormat(i)
                val list = if (type == C.TRACK_TYPE_AUDIO) audioChoices else textChoices
                val index = list.size
                list.add(group to i)
                val o = JSONObject()
                    .put("index", index)
                    .put("id", f.id ?: "")
                    .put("label", f.label ?: "")
                    .put("lang", f.language ?: "")
                    .put("codec", f.sampleMimeType ?: "")
                    .put("channels", f.channelCount)
                    .put("selected", group.isTrackSelected(i))
                if (type == C.TRACK_TYPE_AUDIO) audio.put(o) else text.put(o)
            }
        }
        val payload = JSONObject().put("ok", true).put("audio", audio).put("text", text)
        tracksJson = payload.toString()
        emit(JSONObject(payload.toString()).put("type", "tracks"))
    }

    private fun selectTrack(trackType: Int, index: Int) {
        val p = player ?: return
        val choices = if (trackType == C.TRACK_TYPE_AUDIO) audioChoices else textChoices
        var params = p.trackSelectionParameters.buildUpon()
        if (index < 0 || index >= choices.size) {
            params = params.setTrackTypeDisabled(trackType, true)
        } else {
            val (group, i) = choices[index]
            params = params.setTrackTypeDisabled(trackType, false)
                .setOverrideForType(TrackSelectionOverride(group.mediaTrackGroup, i))
        }
        p.trackSelectionParameters = params.build()
    }

    // ---------------------------------------------------------------- errors

    private fun classifyError(error: PlaybackException): JSONObject {
        val out = JSONObject().put("type", "error").put("code", error.errorCodeName).put("message", error.message ?: "")
        val rendererMime = (error as? ExoPlaybackException)?.rendererFormat?.sampleMimeType
        val ext = currentName.substringAfterLast('.', "").lowercase()
        when (error.errorCode) {
            PlaybackException.ERROR_CODE_DECODER_INIT_FAILED,
            PlaybackException.ERROR_CODE_DECODER_QUERY_FAILED,
            PlaybackException.ERROR_CODE_DECODING_FORMAT_UNSUPPORTED,
            PlaybackException.ERROR_CODE_DECODING_FORMAT_EXCEEDS_CAPABILITIES -> {
                out.put("kind", "no-decoder").put("codec", rendererMime ?: "")
            }
            PlaybackException.ERROR_CODE_PARSING_CONTAINER_UNSUPPORTED,
            PlaybackException.ERROR_CODE_PARSING_CONTAINER_MALFORMED,
            PlaybackException.ERROR_CODE_PARSING_MANIFEST_UNSUPPORTED -> {
                out.put("kind", "unsupported-container").put("container", ext.ifEmpty { currentMime })
            }
            PlaybackException.ERROR_CODE_IO_FILE_NOT_FOUND,
            PlaybackException.ERROR_CODE_IO_NO_PERMISSION,
            PlaybackException.ERROR_CODE_IO_UNSPECIFIED,
            PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS,
            PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED -> out.put("kind", "io")
            else -> out.put("kind", "unknown")
        }
        return out
    }

    // ---------------------------------------------------------------- helpers

    private fun emit(payload: JSONObject) {
        sink.emit("native-player", payload)
    }

    private fun ok(): String = "{\"ok\":true}"

    private fun fail(reason: String): String = JSONObject().put("ok", false).put("error", reason).toString()
}
