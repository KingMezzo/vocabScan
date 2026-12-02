package de.vocabscan.scan

/** Suggest AI for at least a third of uncertain rows, normally starting at three rows. */
object ScanQuality {
    fun suggestAiImport(pairs: List<ImportPair>): Boolean {
        if (pairs.isEmpty()) return true
        val uncertain = pairs.count { pair ->
            pair.term.isBlank() || pair.translation.isBlank() ||
                (!pair.reviewed && (pair.warning != null || pair.confidence?.let { it in 0f..<0.8f } == true))
        }
        return uncertain >= minOf(3, pairs.size) && uncertain * 3 >= pairs.size
    }
}
