package id.saku.tunai

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import java.io.OutputStream
import java.text.NumberFormat
import java.util.Locale
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import org.json.JSONObject

object Reports {
    fun write(payload:String,type:String,out:OutputStream){
        val data=JSONObject(payload)
        val month=data.getString("month")
        fun table(name:String):List<List<Any>>{
            val a=data.getJSONArray(name)
            return List(a.length()){i->
                val row=a.getJSONArray(i)
                List(row.length()){j->row.get(j)}
            }
        }
        val summary=listOf(listOf("Ringkasan (Rp)",month,data.getString("previous")))+table("summary")
        val items=if (data.optBoolean("details",false)) listOf(listOf("Tanggal","Jenis","Pos","Dompet","Nominal (Rp)","Catatan"))+table("rows") else emptyList()
        if(type=="xlsx") workbook(out,summary,items) else pdf(out,month,summary,items)
    }

    private fun escape(s:String)=s.filter { it>=' ' || it=='\n' }.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;")
    fun workbook(out:OutputStream,summary:List<List<Any>>,items:List<List<Any>>){
        val rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
        val pkg="http://schemas.openxmlformats.org/package/2006/relationships"
        val ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
        val mime="application/vnd.openxmlformats-officedocument.spreadsheetml."
        ZipOutputStream(out).use { zip ->
            fun put(path:String,xml:String){
                zip.putNextEntry(ZipEntry(path))
                zip.write(xml.toByteArray())
                zip.closeEntry()
            }
            val details=items.isNotEmpty()
            fun detail(xml:String)=if(details) xml else ""
            put("[Content_Types].xml","""<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}worksheet+xml"/>${detail("""<Override PartName="/xl/worksheets/sheet2.xml" ContentType="${mime}worksheet+xml"/>""")}</Types>""")
            put("_rels/.rels","""<Relationships xmlns="$pkg"><Relationship Id="rId1" Type="$rel/officeDocument" Target="xl/workbook.xml"/></Relationships>""")
            put("xl/workbook.xml","""<workbook xmlns="$ns" xmlns:r="$rel"><sheets><sheet name="Ringkasan" sheetId="1" r:id="rId1"/>${detail("""<sheet name="Transaksi" sheetId="2" r:id="rId2"/>""")}</sheets></workbook>""")
            put("xl/_rels/workbook.xml.rels","""<Relationships xmlns="$pkg"><Relationship Id="rId1" Type="$rel/worksheet" Target="worksheets/sheet1.xml"/>${detail("""<Relationship Id="rId2" Type="$rel/worksheet" Target="worksheets/sheet2.xml"/>""")}</Relationships>""")
            listOf(summary,items).filter { it.isNotEmpty() }.forEachIndexed { idx,rows ->
                zip.putNextEntry(ZipEntry("xl/worksheets/sheet${idx+1}.xml"))
                fun emit(s:String)=zip.write(s.toByteArray())
                emit("""<worksheet xmlns="$ns"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>""")
                val sizes=if(idx==0)listOf(44,22,22) else listOf(16,20,36,36,20,55)
                sizes.forEachIndexed { j,width->emit("""<col min="${j+1}" max="${j+1}" width="$width" customWidth="1"/>""") }
                emit("</cols><sheetData>")
                rows.forEachIndexed { i,row ->
                    emit("""<row r="${i+1}">""")
                    row.forEachIndexed { j,v->
                        val ref="${'A'+j}${i+1}"
                        // Inline text keeps user-entered notes literal, including a leading equals sign.
                        emit(if(v is Number)"""<c r="$ref"><v>${v.toLong()}</v></c>"""
                            else """<c r="$ref" t="inlineStr"><is><t xml:space="preserve">${escape(v.toString())}</t></is></c>""")
                    }
                    emit("</row>")
                }
                emit("</sheetData></worksheet>")
                zip.closeEntry()
            }
        }
    }

    private fun pdf(out:OutputStream,month:String,summary:List<List<Any>>,items:List<List<Any>>){
        val money=NumberFormat.getIntegerInstance(Locale("id","ID"))
        val paint=Paint(Paint.ANTI_ALIAS_FLAG)
        val green=Color.rgb(16,78,62)
        val soft=Color.rgb(230,245,235)
        val ink=Color.rgb(20,47,40)
        val doc=PdfDocument()
        var number=0
        var page:PdfDocument.Page?=null
        var y=0f
        lateinit var canvas:Canvas
        fun next(){
            page?.let{ doc.finishPage(it) }
            number++
            val fresh=doc.startPage(PdfDocument.PageInfo.Builder(842,595,number).create())
            page=fresh;canvas=fresh.canvas
            paint.color=green;canvas.drawRect(0f,0f,842f,60f,paint)
            paint.color=Color.WHITE;paint.textSize=19f;paint.isFakeBoldText=true
            canvas.drawText("Saku    /    Laporan "+month,28f,38f,paint)
            paint.textSize=11f;canvas.drawText("Hal. "+number,758f,36f,paint)
            y=78f
        }
        fun table(rows:List<List<Any>>,widths:List<Int>){
            fun draw(row:List<Any>,header:Boolean):Boolean{
                paint.textSize=10f;paint.isFakeBoldText=header
                val lines=row.mapIndexed { j,v->
                    var s=if(v is Number) money.format(v) else v.toString().replace('\n',' ')
                    val split=mutableListOf<String>()
                    while(s.isNotEmpty()){
                        val cut=paint.breakText(s,true,widths[j]-16f,null).coerceAtLeast(1)
                        split.add(s.take(cut));s=s.drop(cut)
                    }
                    split
                }
                val h=12f+lines.maxOf { it.size }.coerceAtLeast(1)*14
                if(y+h>561)return false
                paint.color=if(header)soft else Color.rgb(224,231,226)
                canvas.drawRect(28f,if(header)y else y+h-1,814f,y+h,paint)
                paint.color=if(header)green else ink
                var x=36f
                lines.forEachIndexed { j,cell ->
                    cell.forEachIndexed { l,s->canvas.drawText(s,x,y+16f+14*l,paint) }
                    x+=widths[j]
                }
                y+=h
                return true
            }
            if(y>498)next()
            rows.forEachIndexed { i,row ->
                if(!draw(row,i==0)){
                    next()
                    if(i>0)check(draw(rows.first(),true))
                    check(draw(row,i==0))
                }
            }
            y+=18f
        }
        try{
            next()
            table(summary,listOf(376,205,205))
            if(items.isNotEmpty())table(items,listOf(83,97,139,141,112,214))
            doc.finishPage(requireNotNull(page));page=null
            doc.writeTo(out)
        } finally { page?.let { doc.finishPage(it) };doc.close() }
    }
}
