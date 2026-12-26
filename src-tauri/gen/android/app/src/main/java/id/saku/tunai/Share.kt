package id.saku.tunai

import android.content.Intent
import android.content.ClipData
import android.util.Base64
import androidx.core.content.FileProvider
import java.io.File
import java.util.UUID
import app.tauri.plugin.Invoke
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

object Share {
    fun recap(activity:MainActivity, data:String, call:Invoke){
        activity.lifecycleScope.launch {
            try {
                val uri=withContext(Dispatchers.IO) {
                    require(data.length in 16..3500000)
                    val png=Base64.decode(data,Base64.NO_WRAP)
                    require(png.take(8)==listOf<Byte>(-119,80,78,71,13,10,26,10))
                    val dir=File(activity.cacheDir,"recap").apply { mkdirs() }
                    dir.listFiles()?.filter { System.currentTimeMillis()-it.lastModified()>86400000L }?.forEach { it.delete() }
                    val file=File(dir,"saku-"+UUID.randomUUID()+".png")
                    file.writeBytes(png)
                    FileProvider.getUriForFile(activity,activity.packageName+".recap",file)
                }
                val send=Intent(Intent.ACTION_SEND).apply {
                    type="image/png"
                    putExtra(Intent.EXTRA_STREAM,uri)
                    clipData=ClipData.newUri(activity.contentResolver,"Rekap Saku",uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                activity.startActivity(Intent.createChooser(send,"Bagikan rekap"))
                call.resolve()
            }catch(_:Exception){call.reject("Gambar belum bisa dibagikan. Periksa ruang penyimpanan.")}
        }
    }
}