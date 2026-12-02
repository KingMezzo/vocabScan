package de.vocabscan.scan

import org.junit.Assert.*
import org.junit.Test

class ScanQualityTest {
    private fun pair(index: Int = 0) = ImportPair(id = "$index", term = "word $index", translation = "Wort $index")

    @Test fun reliableRowsAndDuplicatePairsDoNotTriggerAiSuggestion() {
        assertFalse(ScanQuality.suggestAiImport(List(10) { pair(it) }))
        assertFalse(ScanQuality.suggestAiImport(List(10) { pair() }))
    }

    @Test fun aThirdOfRowsMustBeUncertainWithAtLeastThreeAffectedRows() {
        val words = List(10) { pair(it) }
        assertFalse(ScanQuality.suggestAiImport(words.mapIndexed { i, p -> if (i < 3) p.copy(warning = "Prüfen") else p }))
        assertTrue(ScanQuality.suggestAiImport(words.take(9).mapIndexed { i, p -> if (i < 3) p.copy(warning = "Prüfen") else p }))
        assertFalse(ScanQuality.suggestAiImport(words.take(3).mapIndexed { i, p -> if (i < 2) p.copy(warning = "Prüfen") else p }))
    }

    @Test fun entirelyUncertainSmallScansAndEmptyRecognitionOfferAi() {
        assertTrue(ScanQuality.suggestAiImport(emptyList()))
        assertTrue(ScanQuality.suggestAiImport(listOf(pair().copy(translation = ""))))
        assertTrue(ScanQuality.suggestAiImport(List(2) { pair(it).copy(confidence = 0.6f) }))
    }

    @Test fun reviewingRowsRemovesTheSuggestionButEmptyFieldsStillNeedAttention() {
        val uncertain = List(6) { pair(it).copy(warning = "Prüfen", confidence = 0.7f) }
        assertTrue(ScanQuality.suggestAiImport(uncertain))
        assertFalse(ScanQuality.suggestAiImport(uncertain.map { it.copy(reviewed = true) }))
        assertTrue(ScanQuality.suggestAiImport(uncertain.map { it.copy(reviewed = true, translation = "") }))
    }

    @Test fun onlyValidLowConfidenceValuesCount() {
        for (confidence in listOf(null, Float.NaN, -1f, 0.8f, 1f))
            assertFalse(ScanQuality.suggestAiImport(List(5) { pair(it).copy(confidence = confidence) }))
        assertTrue(ScanQuality.suggestAiImport(List(5) { pair(it).copy(confidence = 0.79f) }))
    }
}
