package id.saku.tunai

// WorkManager serializes workers for a UID. Combine signals only until a worker
// starts. Any save during a transfer must be able to enqueue a successor.
internal class SyncQueue {
    private val queued = mutableMapOf<String, String>()

    @Synchronized fun reserve(uid: String, workId: String): Boolean {
        if (queued.containsKey(uid)) return false
        queued[uid] = workId
        return true
    }

    @Synchronized fun release(uid: String, workId: String) {
        if (queued[uid] == workId) queued.remove(uid)
    }
}

internal object SyncPolicy {
    fun matches(current: String, currentVersion: String, previous: String?, version: String?): Boolean =
        if (!version.isNullOrBlank()) version == currentVersion
        else previous != null && previous == current

    // An undo during an upload can clear the old pending flag. In that case
    // the just-acknowledged server book becomes the new common ancestor.
    fun needsUpload(local: String, sent: String): Boolean = local != sent

    fun includeBook(action: String, changed: Boolean, sameBook: Boolean, incoming: Boolean): Boolean =
        action != "syncWrite" && (action != "syncPoll" || changed) && (incoming || !sameBook)
}
