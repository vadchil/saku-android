package id.saku.tunai

import org.junit.Test
import org.junit.Assert.*
import java.net.URL

class ReleasePolicyTest {
    @Test fun keepNotesBoundedAndUnicodeSafe() {
        assertEquals("",ReleasePolicy.notes(null))
        assertEquals("Isi rilis",ReleasePolicy.notes("  Isi rilis\n"))
        val prefix = "a".repeat(16_383)
        assertEquals(prefix + "\n…",ReleasePolicy.notes(prefix + "🚀 akhir"))
    }
    @Test fun compareVersions() {
        assertEquals(1004000,ReleasePolicy.code("v1.4.0"))
        assertTrue(ReleasePolicy.code("v1.10.0") > ReleasePolicy.code("v1.9.99"))
        for(tag in listOf("v1.4.0-beta","v1.04.0","../xyz","v2.4.1000","v9999.0.0")) {
            assertThrows(IllegalArgumentException::class.java){ReleasePolicy.code(tag)}
        }
    }
    @Test fun restrictDownloads() {
        assertEquals("https://github.com/vadchil/saku-android/releases/download/v1.4.0/Saku-v1.4.0.apk",
            ReleasePolicy.url("v1.4.0","Saku-v1.4.0.apk"))
        for(name in listOf("Saku-v1.4.0-debug.apk","another.apk","Saku-v1.3.0.apk","../Saku-v1.4.0.apk")) {
            assertThrows(IllegalArgumentException::class.java){ReleasePolicy.url("v1.4.0",name)}
        }
        assertTrue(ReleasePolicy.allowedRedirect(URL("https://release-assets.githubusercontent.com/example")))
        assertFalse(ReleasePolicy.allowedRedirect(URL("http://github.com/example")))
        assertFalse(ReleasePolicy.allowedRedirect(URL("https://github.com.example.org/example")))
    }
    @Test fun requireSameIdentityAndUpgrade() {
        fun test(code:Long=1004000, name:String="1.4.0", id:String="id.saku.tunai", cert:String="A", old:Long=1003000) =
            ReleasePolicy.checkIdentity("v1.4.0",old,code,name,"id.saku.tunai",id,setOf("A"),setOf(cert))
        test()
        for (bad in listOf<()->Unit>({test(code=1004001)}, {test(old=1004000)}, {test(old=2000000)},
            {test(name="other")},{test(id="other.app")},{test(cert="B")})) {
            assertThrows(IllegalArgumentException::class.java){bad()}
        }
    }
    @Test fun checkAtMostOnceADayAfterSuccessAndDelayRetries() {
        val day=86400000L
        assertTrue(ReleasePolicy.due(day,0,0))
        assertFalse(ReleasePolicy.due(day+1,day,day))
        assertTrue(ReleasePolicy.due(day*2,day,day))
        assertFalse(ReleasePolicy.due(day,0,day-120000))
        assertTrue(ReleasePolicy.due(day,0,day-900000))
    }
}
