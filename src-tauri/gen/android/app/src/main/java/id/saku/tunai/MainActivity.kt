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
    private val photo = registerForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val file = capture
        finishScan(if (ok && file != null) scanUri(file) else null)
    }
    private val image = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri -> finishScan(uri) }
    private var capture: java.io.File? = null
    private fun scanUri(file:java.io.File) = androidx.core.content.FileProvider.getUriForFile(this,packageName+".recap",file)

    fun scan(call: Invoke, camera: Boolean) {
        if (pending != null) { call.reject("Tunggu proses sebelumnya."); return }
        pending=call
        try {
            if (camera) {
                val folder=java.io.File(cacheDir,"scan").apply { mkdirs() }
                val file=java.io.File.createTempFile("receipt-", ".jpg", folder)
                capture=file
                photo.launch(scanUri(file))
            } else image.launch(arrayOf("image/*"))
        } catch (_:Exception) {
            pending=null
            capture?.delete()
            capture=null
            call.reject("Kamera atau pemilih gambar tidak tersedia. Pilih cara lain.")
        }
    }
    private fun finishScan(uri:Uri?) {
        val file=capture
        capture=null
        val call=pending ?: run { file?.delete();return }
        pending=null
        if(uri==null){file?.delete();call.resolve(JSObject().apply { put("cancelled",true) });return}
        io.execute {
            try {
                require(uri.scheme=="content")
                val lines=Receipt.read(this,uri)
                call.resolve(JSObject().apply { put("lines",org.json.JSONArray(lines)) })
            } catch (_:Exception) {
                call.reject("Struk belum terbaca. Coba foto yang lebih terang atau isi manual.")
            } finally { file?.delete() }
        }
    }
    private var reportType:String?=null
    private val pdf = registerForActivityResult(ActivityResultContracts.CreateDocument("application/pdf")) { finishFile(it) }
    private val excel = registerForActivityResult(ActivityResultContracts.CreateDocument("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")) { finishFile(it) }
    fun report(call:Invoke,payload:String,type:String) {
        if (pending != null) { call.reject("Tunggu proses sebelumnya.");return }
        val period=org.json.JSONObject(payload).getString("month")
        require(period.matches(Regex("[0-9]{4}-[0-9]{2}")))
        pending=call
        reportType=type
        copy=payload
        try {
            (if(type=="pdf") pdf else excel).launch("Saku-"+period+"."+type)
        } catch (_:Exception) {
            pending=null;reportType=null;copy=null
            call.reject("Pilih lokasi untuk menyimpan laporan.")
        }
    }
    var shortcut = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) shortcut = intent.getStringExtra("shortcut").orEmpty()
        val content = findViewById<android.view.View>(android.R.id.content)
        ViewCompat.setOnApplyWindowInsetsListener(content) { v, insets ->
            val safe = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            v.setPadding(safe.left, safe.top, safe.right, safe.bottom)
            insets
        }
        ViewCompat.requestApplyInsets(content)
        io.execute {
            java.io.File(cacheDir,"scan").listFiles()?.filter { it.name.startsWith("receipt-") && System.currentTimeMillis()-it.lastModified()>3600000L }?.forEach { it.delete() }
        }
        appLock.initialize()
        Reminders.schedule(this)
    }

    override fun onWebViewCreate(webView: android.webkit.WebView) {
        super.onWebViewCreate(webView)
        // The IME consumes Back first. Let the active Saku layer handle the next press.
        onBackPressedDispatcher.addCallback(this, object : androidx.activity.OnBackPressedCallback(true) {
            private var handling = false
            override fun handleOnBackPressed() {
                if (handling || isFinishing || isDestroyed) return
                if (appLock.locked) {
                    moveTaskToBack(true)
                    return
                }
                handling = true
                webView.evaluateJavascript("typeof window.sakuBack === 'function' && window.sakuBack()") { handled ->
                    handling = false
                    if (handled != "true" && !isFinishing && !isDestroyed) moveTaskToBack(true)
                }
            }
        })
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
        val type = reportType
        reportType=null
        val data = copy
        copy = null
        if (uri == null) { call.resolve(JSObject().apply { put("cancelled", true) }); return }
        io.execute {
            try {
                val result = JSObject()
                if (data != null) {
                    requireNotNull(contentResolver.openOutputStream(uri,"wt")).use { output ->
                        if(type==null)output.write(data.toByteArray()) else Reports.write(data,type,output)
                    }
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
