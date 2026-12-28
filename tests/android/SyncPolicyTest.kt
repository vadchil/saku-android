package id.saku.tunai

import org.junit.Assert.*
import org.junit.Test

class SyncPolicyTest {
    @Test fun coalescesOfflineBurstsWithoutLosingInFlightEdits(){
        val queue=SyncQueue()
        assertTrue(queue.reserve("a","first"))
        repeat(20000){assertFalse(queue.reserve("a",it.toString()))}
        assertTrue(queue.reserve("b","second"))
        queue.release("a","first")
        assertTrue(queue.reserve("a","third"))
        queue.release("a","first")
        assertFalse(queue.reserve("a","fourth"))
        queue.release("a","third")
        assertTrue(queue.reserve("a","retry"))
        assertFalse(queue.reserve("b","retry"))
    }
    @Test fun versionIsMandatoryOnceSupplied(){
        assertTrue(SyncPolicy.matches("book","v2",null,"v2"))
        assertFalse(SyncPolicy.matches("book","v2","book","v1"))
        assertFalse(SyncPolicy.matches("book","",null,""))
        assertTrue(SyncPolicy.matches("book","","book",null))
        assertFalse(SyncPolicy.matches("new","","old",null))
    }
    @Test fun metadataPollsOmitBooksButConflictsAlwaysIncludeBothSidesWhenChanged(){
        assertFalse(SyncPolicy.includeBook("syncWrite",true,false,true))
        assertFalse(SyncPolicy.includeBook("syncPoll",true,true,false))
        assertFalse(SyncPolicy.includeBook("syncPoll",false,false,true))
        assertTrue(SyncPolicy.includeBook("syncPoll",true,true,true))
        assertTrue(SyncPolicy.includeBook("syncOpen",false,false,false))
        assertTrue(SyncPolicy.includeBook("syncPoll",true,false,false))
    }
    @Test fun undoDuringUploadRemainsPending(){
        assertTrue(SyncPolicy.needsUpload("original","edit"))
        assertFalse(SyncPolicy.needsUpload("edit","edit"))
    }
}
