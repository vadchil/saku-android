package id.saku.tunai

import android.content.Context
import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.io.InterruptedIOException
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors
import javax.net.ssl.HttpsURLConnection

// The webview never supplies a URL, file path, certificate, or release metadata.
object Updates {
    private val worker = Executors.newSingleThreadExecutor()
    @Volatile private var task = ""
    @Volatile private var progress = 0
    @Volatile private var cancelled = false
    @Volatile private var issue = ""
    private data class Offer(val tag: String, val url: String, val size: Long, val sha: String) {
        init {
            require(size in 1..ReleasePolicy.MAX_BYTES && Regex("[0-9a-f]{64}").matches(sha))
            require(url == ReleasePolicy.url(tag, url.substringAfterLast('/')))
        }
        fun json() = JSONObject().put("tag",tag).put("url",url).put("size",size).put("sha",sha).toString()
    }

    private fun prefs(ctx: Context) = ctx.getSharedPreferences("saku-updates", Context.MODE_PRIVATE)
    private fun cached(ctx: Context): Offer? = runCatching {
        val o = JSONObject(prefs(ctx).getString("offer","")!!)
        Offer(o.getString("tag"),o.getString("url"),o.getLong("size"),o.getString("sha"))
            .takeIf { ReleasePolicy.code(it.tag) > BuildConfig.VERSION_CODE }
    }.getOrNull()
    private fun folder(ctx: Context) = File(ctx.cacheDir, "updates")
    private fun apk(ctx: Context) = File(folder(ctx), "saku.apk")
    private fun ready(ctx: Context, offer: Offer) =
        prefs(ctx).getString("verified","") == offer.sha && apk(ctx).length() == offer.size
    private fun allowed(ctx: Context) = Build.VERSION.SDK_INT < 26 || ctx.packageManager.canRequestPackageInstalls()

    private fun status(ctx: Context): JSObject {
        val p = prefs(ctx)
        val offer = cached(ctx)
        return JSObject().apply {
            put("version", BuildConfig.VERSION_NAME)
            put("auto", p.getBoolean("auto",true))
            put("last", p.getLong("last",0))
            put("task",task)
            put("percent",progress)
            put("error",issue)
            put("tag",offer?.tag.orEmpty())
            val notesTag = p.getString("notesTag","")
            if (notesTag == (offer?.tag ?: "v" + BuildConfig.VERSION_NAME)) {
                put("notesTag",notesTag)
                put("notes",p.getString("notes",""))
            }
            put("size",offer?.size ?: 0L)
            put("ready",offer != null && ready(ctx,offer))
            put("allowed",allowed(ctx))
            put("muted",offer != null && p.getString("later","") == offer.tag &&
                System.currentTimeMillis() < p.getLong("until",0))
        }
    }

    // Native calls are serialized by SakuPlugin on the main thread. The worker only
    // touches update preferences and its own private cache, never the user's ledger.
    fun run(screen: MainActivity, req: Request, call: Invoke) {
        val ctx = screen.applicationContext
        val p = prefs(ctx)
        val now = System.currentTimeMillis()
        when (req.action) {
            "updateToggle" -> p.edit().putBoolean("auto",req.payload == "true").apply()
            "updateLater" -> p.edit().putString("later", cached(ctx)?.tag)
                .putLong("until",now + 86_400_000L).apply()
            "updateCancel" -> if(task == "download") cancelled = true
            "updateCheck","updateAuto" -> if (task.isEmpty()) {
                val manual = req.action == "updateCheck"
                // Refresh on the first launch after an upgrade, respecting the user's toggle.
                val sameVersion = p.getInt("checkedVersion",0) == BuildConfig.VERSION_CODE
                if (manual || (p.getBoolean("auto",true) &&
                    ReleasePolicy.due(now,if (sameVersion) p.getLong("last",0) else 0L,p.getLong("attempt",0)))) {
                    p.edit().putLong("attempt",now).apply()
                    start("check") { checkRelease(ctx) }
                }
            }
            "updateDownload","updateInstall" -> if (task.isEmpty()) {
                val offer = cached(ctx) ?: return call.reject("Periksa versi terbaru dahulu.")
                if (req.action == "updateDownload") {
                    start("download") { download(ctx, offer) }
                } else if (!ready(ctx,offer)) {
                    issue = "File pembaruan tidak tersedia. Unduh lagi."
                } else if (!allowed(ctx)) {
                    screen.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + ctx.packageName)))
                } else {
                    start("verify") {
                        val file = apk(ctx)
                        try { verify(ctx, file, offer) }
                        catch (e: Exception) { file.delete(); throw e }
                        screen.runOnUiThread {
                            if(!screen.isDestroyed && !screen.isFinishing && screen.hasWindowFocus()) {
                                try {
                                    val uri = FileProvider.getUriForFile(screen,ctx.packageName+".recap",file)
                                    val intent = Intent(Intent.ACTION_VIEW)
                                        .setDataAndType(uri,"application/vnd.android.package-archive")
                                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                                    screen.startActivity(intent)
                                } catch (_: Exception) { issue = "Pemasang Android tidak tersedia di perangkat ini." }
                            }
                        }
                    }
                }
            }
        }
        call.resolve(status(ctx))
    }

    private fun start(name: String, work: () -> Unit) {
        issue = ""
        progress = 0
        cancelled = false
        task = name
        worker.execute {
            try { work() }
            catch (_: Exception) {
                issue = when {
                    cancelled -> "Unduhan dibatalkan."
                    name == "check" -> "Belum dapat memeriksa rilis GitHub. Coba lagi saat terhubung."
                    name == "verify" || task == "verify" -> "APK tidak lolos pemeriksaan. Unduh ulang dari rilis resmi."
                    else -> "Unduhan gagal. Periksa koneksi dan ruang penyimpanan."
                }
            } finally { task = "" }
        }
    }

    private fun <T> fetch(address: String, limit: Long, read: (java.io.InputStream) -> T): T {
        var url = URL(address)
        repeat(5) {
            val request = url.openConnection() as HttpsURLConnection
            try {
                request.instanceFollowRedirects = false
                request.connectTimeout = 12_000
                request.readTimeout = 25_000
                request.useCaches = false
                request.setRequestProperty("User-Agent","Saku-Android")
                request.setRequestProperty("Accept-Encoding","identity")
                when (request.responseCode) {
                    200 -> {
                        require(request.contentLengthLong <= limit)
                        return request.inputStream.buffered().use(read)
                    }
                    301,302,303,307,308 -> {
                        require(address != ReleasePolicy.LATEST)
                        url = URL(url,requireNotNull(request.getHeaderField("Location")))
                        require(ReleasePolicy.allowedRedirect(url))
                    }
                    else -> throw IOException()
                }
            } finally { request.disconnect() }
        }
        throw IOException()
    }

    private fun checkRelease(ctx: Context) {
        val meta = fetch(ReleasePolicy.LATEST, 524288L) { input ->
            val bytes = ByteArrayOutputStream()
            val buf = ByteArray(8192)
            while(true) {
                val n=input.read(buf)
                if(n<0) break
                require(bytes.size()+n <= 524288)
                bytes.write(buf,0,n)
            }
            JSONObject(bytes.toString("UTF-8"))
        }
        require(!meta.getBoolean("prerelease") && !meta.getBoolean("draft"))
        val tag = meta.getString("tag_name")
        var next: Offer? = null
        if (ReleasePolicy.code(tag) > BuildConfig.VERSION_CODE) {
            val assets = meta.getJSONArray("assets")
            for (i in 0 until assets.length()) {
                val a = assets.getJSONObject(i)
                val url = runCatching { ReleasePolicy.url(tag,a.getString("name")) }.getOrNull() ?: continue
                if (a.optString("state") != "uploaded" || a.optString("browser_download_url") != url) continue
                val digest = a.getString("digest")
                require(digest.startsWith("sha256:"))
                next = Offer(tag,url,a.getLong("size"),digest.removePrefix("sha256:"))
                break
            }
            requireNotNull(next)
        }
        val edit = prefs(ctx).edit().putLong("last",System.currentTimeMillis()).putString("offer",next?.json())
            .putInt("checkedVersion",BuildConfig.VERSION_CODE)
            .putString("notesTag",tag)
            .putString("notes",ReleasePolicy.notes(meta.opt("body") as? String))
        if (next == null || !ready(ctx,next)) {
            edit.remove("verified")
            apk(ctx).delete()
        }
        edit.apply()
    }

    private fun download(ctx: Context, offer: Offer) {
        folder(ctx).mkdirs()
        val temp = File(folder(ctx),"incoming.tmp.apk")
        try {
            fetch(offer.url, offer.size) { input ->
                temp.outputStream().use { output ->
                    val buf = ByteArray(65536)
                    var total = 0L
                    while(true) {
                        if(cancelled) throw InterruptedIOException()
                        val n = input.read(buf)
                        if(n < 0) break
                        total += n
                        require(total <= offer.size)
                        output.write(buf,0,n)
                        progress = (total*100/offer.size).toInt()
                    }
                    require(total == offer.size)
                }
            }
            if(cancelled) throw InterruptedIOException()
            task = "verify"
            verify(ctx,temp,offer)
            require(temp.renameTo(apk(ctx)))
            prefs(ctx).edit().putString("verified",offer.sha).remove("later").apply()
        } finally { temp.delete() }
    }

    @Suppress("DEPRECATION")
    private fun verify(ctx: Context, file: File, offer: Offer) {
        require(file.length() == offer.size)
        val sha = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buf = ByteArray(65536)
            while(true) {
                val n = input.read(buf)
                if(n < 0) break
                sha.update(buf,0,n)
            }
        }
        require(sha.digest().joinToString("") { "%02x".format(it) } == offer.sha)
        val flags = if (Build.VERSION.SDK_INT >= 28) PackageManager.GET_SIGNING_CERTIFICATES
            else PackageManager.GET_SIGNATURES
        fun certs(info: PackageInfo) = requireNotNull(if (Build.VERSION.SDK_INT >= 28)
            info.signingInfo?.apkContentsSigners else info.signatures).map { it.toCharsString() }.toSet()
        fun code(info: PackageInfo) = if(Build.VERSION.SDK_INT >= 28) info.longVersionCode else info.versionCode.toLong()
        val pm = ctx.packageManager
        val installed = pm.getPackageInfo(ctx.packageName,flags)
        val incoming = requireNotNull(pm.getPackageArchiveInfo(file.absolutePath,flags))
        ReleasePolicy.checkIdentity(offer.tag,code(installed),code(incoming),incoming.versionName,
            ctx.packageName,incoming.packageName,certs(installed),certs(incoming))
    }
}
