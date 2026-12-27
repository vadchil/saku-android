package id.saku.tunai

import android.content.Context
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.exifinterface.media.ExifInterface
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

object Receipt {
    // Run on the file worker, using a sampled bitmap for high-resolution camera photos.
    fun read(context:Context,uri:Uri):List<String>{
        fun stream()=requireNotNull(context.contentResolver.openInputStream(uri))
        val options=BitmapFactory.Options().apply { inJustDecodeBounds=true }
        stream().use { BitmapFactory.decodeStream(it,null,options) }
        require(options.outHeight>0 && options.outWidth>0)
        val rotation=runCatching { stream().use { ExifInterface(it).rotationDegrees } }.getOrDefault(0)
        options.inJustDecodeBounds=false
        options.inSampleSize=1
        while(maxOf(options.outHeight,options.outWidth)/options.inSampleSize>2600) options.inSampleSize*=2
        val bitmap=stream().use { requireNotNull(BitmapFactory.decodeStream(it,null,options)) }
        val reader=TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        try {
            val result=Tasks.await(reader.process(InputImage.fromBitmap(bitmap,rotation)))
            val lines=result.textBlocks.flatMap { it.lines }.sortedBy { it.boundingBox?.centerY()?:0 }
            val rows=mutableListOf<String>()
            var y=-10000
            var x=0
            for(line in lines.take(500)){
                val box=line.boundingBox
                if(box!=null && rows.isNotEmpty() && kotlin.math.abs(box.centerY()-y)<box.height()*0.55){
                    val i=rows.lastIndex
                    rows[i]=if(box.left<x) line.text+" "+rows[i] else rows[i]+" "+line.text
                } else {
                    rows.add(line.text)
                    y=box?.centerY()?:-10000
                    x=box?.left?:0
                }
            }
            return rows.map { it.take(260) }
        } finally { reader.close();bitmap.recycle() }
    }
}
