package id.saku.tunai

import android.content.Intent
import android.os.Bundle
import android.net.Uri
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import java.util.concurrent.Executors

class MainActivity : TauriActivity() {
    val appLock by lazy { AppLock(this) }

    override fun onPause() {
        appLock.cover()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        appLock.resume()
    }

    private var pending: Invoke? = null
    private var copy: String? = null
    private val io = Executors.newSingleThreadExecutor()
    private val create = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { finishFile(it) }
    private val open = registerForActivityResult(ActivityResultContracts.OpenDocument()) { finishFile(it) }
    private val permission = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        val result = pending ?: return@registerForActivityResult
        pending = null
        if (it) result.resolve(Reminders.status(this)) else result.reject("Izinkan notifikasi Saku di pengaturan Android.")
    }
    var shortcut = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) shortcut = intent.getStringExtra("shortcut").orEmpty()
        val content = findViewById<android.view.View>(android.R.id.content)
        ViewCompat.setOnApplyWindowInsetsListener(content) { v, insets ->
            val safe = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            v.setPadding(safe.left, safe.top, safe.right, safe.bottom)
            insets
        }
        ViewCompat.requestApplyInsets(content)
        appLock.initialize()
        Reminders.schedule(this)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        shortcut = intent.getStringExtra("shortcut").orEmpty()
    }

    fun ask(invoke: Invoke) {
        if (pending != null) { invoke.reject("Tunggu proses sebelumnya."); return }
        pending = invoke
        permission.launch(android.Manifest.permission.POST_NOTIFICATIONS)
    }

    fun file(invoke: Invoke, data: String?) {
        if (pending != null) { invoke.reject("Tunggu proses sebelumnya."); return }
        pending = invoke
        copy = data
        if (data == null) open.launch(arrayOf("application/json","text/plain","application/octet-stream"))
        else create.launch("Saku-" + java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.US).format(java.util.Date()) + ".json")
    }

    private fun finishFile(uri: Uri?) {
        val call = pending ?: return
        pending = null
        val data = copy
        copy = null
        if (uri == null) { call.resolve(JSObject().apply { put("cancelled", true) }); return }
        io.execute {
            try {
                val result = JSObject()
                if (data != null) {
                    requireNotNull(contentResolver.openOutputStream(uri,"wt")).use { it.write(data.toByteArray()) }
                } else {
                    requireNotNull(contentResolver.openInputStream(uri)).bufferedReader().use { reader ->
                        val out = StringBuilder()
                        val buf = CharArray(8192)
                        while (true) {
                            val n = reader.read(buf)
                            if (n < 0) break
                            require(out.length+n <= 16777216)
                            out.append(buf,0,n)
                        }
                        result.put("data",out.toString())
                    }
                }
                call.resolve(result)
            } catch (_: Exception) { call.reject("File tidak bisa diproses. Periksa ukuran atau lokasi file.") }
        }
    }
    override fun onDestroy() { appLock.dispose(); io.shutdown(); super.onDestroy() }
}
