package id.saku.tunai

import org.junit.Test
import org.junit.Assert.*
import java.io.ByteArrayOutputStream
import java.util.zip.ZipInputStream
import javax.xml.parsers.DocumentBuilderFactory

class WorkbookTest {
    @Test fun summaryHasNoTransactionSheetOrReferences(){
        val out=ByteArrayOutputStream()
        Reports.workbook(out,listOf(listOf("Uang masuk",8000)),emptyList())
        val names=mutableListOf<String>()
        ZipInputStream(out.toByteArray().inputStream()).use { zip ->
            while(true){
                val entry=zip.nextEntry?:break
                names.add(entry.name)
                val bytes=zip.readBytes()
                DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(bytes.inputStream())
                assertFalse(String(bytes).contains("sheet2"))
                assertFalse(String(bytes).contains("Transaksi"))
            }
        }
        assertEquals(5,names.size)
        assertTrue("xl/worksheets/sheet1.xml" in names)
    }

    @Test fun validWorkbookWithNumericRupiahAndLiteralNotes(){
        val out=ByteArrayOutputStream()
        val note="=SUM(A1)&<tag>"
        Reports.workbook(out,listOf(listOf("Belanja",12345,-450)),listOf(listOf("2026-12-25",note)))
        val docs=mutableMapOf<String,String>()
        ZipInputStream(out.toByteArray().inputStream()).use { zip ->
            while(true){
                val e=zip.nextEntry?:break
                val data=zip.readBytes()
                DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(data.inputStream())
                docs[e.name]=String(data)
            }
        }
        assertEquals(6,docs.size)
        assertTrue(docs.getValue("xl/worksheets/sheet1.xml").contains("<v>-450</v>"))
        val text=docs.getValue("xl/worksheets/sheet2.xml")
        assertTrue(text.contains("=SUM(A1)&amp;&lt;tag&gt;"))
        assertFalse(text.contains("<f>"))
    }
}