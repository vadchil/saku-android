package id.saku.tunai

/** Release naming convention shared by Tauri's Android versionCode and the release job. */
internal object ReleasePolicy {
    const val MAX_BYTES = 150L * 1024 * 1024
    const val LATEST = "https://api.github.com/repos/vadchil/saku-android/releases/latest"
    private val version = Regex("""v(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})""")
    fun code(tag: String): Int {
        val (major, minor, patch) = requireNotNull(version.matchEntire(tag)).destructured
        val value = major.toLong() * 1_000_000 + minor.toLong() * 1_000 + patch.toLong()
        require(value in 1..2_100_000_000L)
        return value.toInt()
    }
    fun url(tag: String, name: String): String {
        code(tag)
        require(name == "Saku-$tag.apk" || name == "Saku-$tag-universal.apk")
        return "https://github.com/vadchil/saku-android/releases/download/$tag/$name"
    }
    fun allowedRedirect(url: java.net.URL): Boolean =
        url.protocol == "https" && url.userInfo == null && url.port in setOf(-1,443) &&
            url.host in setOf("github.com","release-assets.githubusercontent.com","objects.githubusercontent.com")

    // Keep the cached body bounded even for releases with large generated notes.
    fun notes(body: String?): String {
        val text = body.orEmpty().trim()
        if (text.length <= 16_384) return text
        return text.take(16_384).dropLastWhile { it.isHighSurrogate() } + "\n…"
    }

    fun due(now: Long, last: Long, attempt: Long): Boolean =
        (last <= 0 || now < last || now-last >= 86_400_000L) &&
        (attempt <= 0 || now < attempt || now-attempt >= 900_000L)

    fun checkIdentity(tag: String, installedCode: Long, archiveCode: Long,
                      archiveVersion: String?, expectedId: String, archiveId: String,
                      installed: Set<String>, incoming: Set<String>) {
        require(archiveId == expectedId && archiveVersion == tag.removePrefix("v"))
        require(archiveCode == code(tag).toLong() && archiveCode > installedCode)
        require(installed.isNotEmpty() && incoming == installed)
    }
}
