package com.aaz.player

import android.webkit.WebView

/** Receives events from the native player and forwards them to the web layer (`window.__aazOnAndroidEvent`). */
fun interface AazEventSink {
    fun emit(name: String, payload: Any)
}

/**
 * Contract between MainActivity and an optional native playback engine.
 *
 * The Media3 implementation (`AazNativePlayer`, in `android-native/media3/`) is only compiled into the APK when the
 * build opts in (`AAZ_MEDIA3=1`, see desktop/scripts/configure-android.cjs). Without it [AazNativeEngineLoader.create]
 * returns null and the app keeps using the WebView's HTML media element exactly as before.
 */
interface AazNativeEngine {
    /** JSON in / JSON out. Called from the JavaBridge thread; implementations must hop to the main thread themselves and never throw. */
    fun call(method: String, argsJson: String): String

    /** Final teardown (activity destroyed). */
    fun release()
}

object AazNativeEngineLoader {
    private const val IMPLEMENTATION = "com.aaz.player.AazNativePlayer"

    fun create(activity: MainActivity, webView: WebView, sink: AazEventSink): AazNativeEngine? {
        return try {
            val cls = Class.forName(IMPLEMENTATION)
            val ctor = cls.getConstructor(MainActivity::class.java, WebView::class.java, AazEventSink::class.java)
            ctor.newInstance(activity, webView, sink) as? AazNativeEngine
        } catch (_: ClassNotFoundException) {
            null // default build: Media3 not included
        } catch (t: Throwable) {
            android.util.Log.w("AazNative", "native player could not start; falling back to the HTML element", t)
            null
        }
    }
}
