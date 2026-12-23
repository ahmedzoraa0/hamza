package com.aaz.player

import android.content.Intent
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import androidx.core.content.FileProvider
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.TimeUnit

@RunWith(AndroidJUnit4::class)
class TouchTest {
    private fun browser(v: View): WebView? {
        if (v is WebView) return v
        if (v is ViewGroup) for (i in 0 until v.childCount) browser(v.getChildAt(i))?.let { return it }
        return null
    }

    private fun ActivityScenario<MainActivity>.js(code: String): String {
        val result = ArrayBlockingQueue<String>(1)
        onActivity { a ->
            val web = checkNotNull(browser(a.window.decorView))
            web.evaluateJavascript(code) { result.offer(it ?: "null") }
        }
        return result.poll(8, TimeUnit.SECONDS) ?: error("WebView timeout")
    }

    private fun ActivityScenario<MainActivity>.until(code: String) {
        repeat(85) {
            if (js(code) == "true") return
            Thread.sleep(200)
        }
        error("Not ready: $code. UI = " + js("document.body?.innerText?.slice(0,350)") +
            " viewport=" + js("JSON.stringify([innerWidth,innerHeight,document.querySelector(\'#player\')?.className])"))
    }

    // This fixture is a 20 s, 160x90 solid red VP8 clip, generated with:
    // ffmpeg -f lavfi -i color=red:s=160x90:r=6:d=20 -c:v libvpx -pix_fmt yuv420p -an color-check.webm
    // Read the composited screen so an opaque WebView above a playing SurfaceView fails the test.
    private fun ActivityScenario<MainActivity>.waitForWindow() {
        var focused = false
        repeat(45) {
            onActivity { focused = it.hasWindowFocus() }
            if (focused) return
            Thread.sleep(200)
        }
        val window = InstrumentationRegistry.getInstrumentation().uiAutomation.rootInActiveWindow
        error("Android window lacks focus: " + window?.packageName + "/" + window?.className)
    }

    private fun assertRedVideo() {
        val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
        var hits = 0
        var center = 0
        repeat(24) {
            Thread.sleep(300)
            val bmp = automation.takeScreenshot() ?: return@repeat
            hits = 0
            for (y in 1..19) for (x in 2..8) {
                val c = bmp.getPixel(bmp.width*x/10, bmp.height*y/20)
                if (android.graphics.Color.red(c) > 160 && android.graphics.Color.green(c) < 75 &&
                    android.graphics.Color.blue(c) < 75) hits++
            }
            center = bmp.getPixel(bmp.width / 2, bmp.height / 2)
            bmp.recycle()
            if (hits >= 10) return
        }
        error("No visible video ($hits red samples, center=${center.toUInt().toString(16)}, foreground=${automation.rootInActiveWindow?.packageName})")
    }

    private fun audioFixture(ctx: android.content.Context): Pair<File,Intent> {
        val dir = File(ctx.cacheDir, "updates").apply { mkdirs() }
        val file = File(dir, "touch-test.wav")
        val n = 8000 * 30 * 2
        val buf = ByteBuffer.allocate(44 + n).order(ByteOrder.LITTLE_ENDIAN)
        buf.put("RIFF".toByteArray()).putInt(36 + n).put("WAVEfmt ".toByteArray()).putInt(16)
            .putShort(1).putShort(1).putInt(8000).putInt(16000).putShort(2).putShort(16)
            .put("data".toByteArray()).putInt(n)
        file.writeBytes(buf.array())
        val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".fileprovider", file)
        val intent = Intent(ctx, MainActivity::class.java).setAction(Intent.ACTION_VIEW)
            .setDataAndType(uri, "audio/wav").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        return file to intent
    }

    @Test fun visibleVideoAndFullscreen() {
        val inst = InstrumentationRegistry.getInstrumentation()
        val ctx = inst.targetContext
        inst.uiAutomation.executeShellCommand("pm grant " + ctx.packageName + " android.permission.POST_NOTIFICATIONS").use {
            android.os.ParcelFileDescriptor.AutoCloseInputStream(it).readBytes()
        }
        val file = File(File(ctx.cacheDir, "updates").apply { mkdirs() }, "color-check.webm")
        inst.context.assets.open(file.name).use { input -> file.outputStream().use { input.copyTo(it) } }
        val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".fileprovider", file)
        val intent = Intent(ctx, MainActivity::class.java).setAction(Intent.ACTION_VIEW)
            .setDataAndType(uri, "video/webm").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        try {
            ActivityScenario.launch<MainActivity>(intent).use { app ->
                app.until("document.querySelector('#track h2')?.textContent==='color-check'")
                app.until("Number(document.querySelector('#seek').value) > 0")
                app.waitForWindow()
                assertRedVideo()
                app.js("document.querySelector('#transport .mainPlay').click()")
                app.until("!!document.querySelector('#transport .mainPlay [data-icon=play]')")
                app.js("document.querySelector('#tools [data-icon=full]').parentNode.click()")
                app.until("document.getElementById('player').classList.contains('cinema')")
                app.waitForWindow()
                assertRedVideo()
                app.until("""Array.from(document.querySelectorAll('#videoKeys button')).every(b=>{
                    const r=b.getBoundingClientRect();
                    return r.width>=48 && r.height>=48 && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===b;
                })""")
                app.waitForWindow()
                inst.sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK)
                app.until("!document.getElementById('player').classList.contains('cinema') && !document.getElementById('player').hidden")
                // New ACTION_VIEW while the same, paused video activity is alive.
                val (audio, next) = audioFixture(ctx)
                try {
                    app.onActivity { it.startActivity(next) }
                    app.until("document.querySelector('#track h2')?.textContent==='touch-test' && !document.getElementById('player').classList.contains('video')")
                    app.until("document.querySelector('#duration')?.textContent==='0:30' && Number(document.querySelector('#seek').value) > 0")
                    app.js("document.querySelector('#transport .mainPlay').click()")
                    app.until("!!document.querySelector('#transport .mainPlay [data-icon=play]')")
                } finally {
                    // ActivityScenario filters lifecycle events by its launch intent.
                    // onNewIntent updated the same instance to the audio URI. Restore
                    // only the test fixture identity before Scenario.close observes teardown.
                    app.onActivity { it.intent = intent }
                    audio.delete()
                }
            }
        } finally { file.delete() }
    }

    @Test fun launchLocalAudioAndNavigate() {
        val inst = InstrumentationRegistry.getInstrumentation()
        val ctx = inst.targetContext
        inst.uiAutomation.executeShellCommand("pm grant " + ctx.packageName + " android.permission.POST_NOTIFICATIONS").use {
            android.os.ParcelFileDescriptor.AutoCloseInputStream(it).readBytes()
        }
        val (file, intent) = audioFixture(ctx)
        try {
            ActivityScenario.launch<MainActivity>(intent).use { app ->
                app.until("document.querySelectorAll('.tab').length===4")
                app.until("document.querySelector('#track h2')?.textContent==='touch-test'")
                app.until("document.querySelector('#duration')?.textContent==='0:30'")
                app.until("Number(document.querySelector('#seek').value) > 0")
                app.js("document.querySelector('#transport .mainPlay').click()")
                app.until("!!document.querySelector('#transport .mainPlay [data-icon=play]')")
                app.js("document.querySelector('#now [data-icon=more]').parentNode.click()")
                app.until("document.querySelector('dialog').open")
                app.waitForWindow()
                inst.sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK)
                app.until("!document.querySelector('dialog').open && !document.getElementById('player').hidden")
                inst.sendKeyDownUpSync(android.view.KeyEvent.KEYCODE_BACK)
                app.until("!document.querySelector('#mini').hidden && !document.querySelector('#home').hidden")
                app.js("document.querySelectorAll('.tab')[2].click()")
                app.until("document.querySelectorAll('.world').length===11")
                app.js("document.querySelectorAll('.world')[1].click()")
                app.until("document.documentElement.dataset.skin==='winter'")
                app.js("document.querySelectorAll('.tab')[3].click()")
                app.until("document.querySelectorAll('#page .row').length >= 8")
            }
        } finally { file.delete() }
    }
}
