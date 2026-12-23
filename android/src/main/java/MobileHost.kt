package com.aaz.player

import android.os.Bundle
import android.view.KeyEvent
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.core.view.WindowCompat
import java.io.ByteArrayInputStream

// The shared MainActivity has the same hook in the generated Tauri project.
// This module uses only the Kotlin bridge and Media3, with no Rust runtime.
typealias TauriActivity = MobileHost

abstract class MobileHost : ComponentActivity() {
    private lateinit var browser: WebView
    open fun onWebViewCreate(webView: WebView) {}

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val stage = FrameLayout(this)
        stage.layoutDirection = android.view.View.LAYOUT_DIRECTION_LTR
        browser = WebView(this)
        stage.addView(browser, FrameLayout.LayoutParams(-1, -1))
        setContentView(stage)
        val types = mapOf("js" to "text/javascript", "css" to "text/css", "html" to "text/html",
            "svg" to "image/svg+xml", "woff2" to "font/woff2")
        // The bridge is only exposed to bundled pages. No remote navigation or fallback requests.
        browser.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
                val url = request.url
                val file = url.path.orEmpty().removePrefix("/")
                val type = types[file.substringAfterLast('.')]
                if (url.scheme == "https" && url.authority == "appassets.androidplatform.net" &&
                    type != null && !file.contains("..") && !file.contains('\\') && !file.startsWith('/')) {
                    try {
                        return WebResourceResponse(type, if (type.startsWith("text/")) "UTF-8" else null,
                            assets.open(file))
                    } catch (_: java.io.IOException) { /* return a local 404 */ }
                }
                return WebResourceResponse("text/plain", "UTF-8", 404, "Not found", emptyMap(), ByteArrayInputStream(byteArrayOf()))
            }
        }
        browser.settings.javaScriptEnabled = true
        onWebViewCreate(browser)
        browser.isFocusableInTouchMode = true
        browser.requestFocus()
        browser.loadUrl("https://appassets.androidplatform.net/index.html")
    }

    // A focused WebView may consume hardware Back before the activity sees it.
    // Key and gesture navigation must both traverse the same sheet/player stack.
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.keyCode != KeyEvent.KEYCODE_BACK) return super.dispatchKeyEvent(event)
        if (event.action == KeyEvent.ACTION_UP && !event.isCanceled) {
            onBackPressedDispatcher.onBackPressed()
        }
        return true
    }

    override fun onDestroy() {
        (browser.parent as? FrameLayout)?.removeView(browser)
        browser.destroy()
        super.onDestroy()
    }
}
