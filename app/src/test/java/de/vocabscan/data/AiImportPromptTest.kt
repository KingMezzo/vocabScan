package de.vocabscan.data

import org.junit.Assert.*
import org.junit.Test

class AiImportPromptTest {
    @Test fun everyLanguagePairIsExplicitIncludingSameLanguage() {
        StudyLanguage.entries.forEach { source ->
            StudyLanguage.entries.forEach { target ->
                val prompt = AiImportPrompt.create(DeckType.SPRACHE, source, target)
                assertTrue(prompt.contains("\"language\": \"" + source.code + "\""))
                assertTrue(prompt.contains("\"targetLanguage\": \"" + target.code + "\""))
                assertTrue(prompt.contains(source.label))
                assertTrue(prompt.contains(target.label))
                if (source == target) assertTrue(prompt.contains("Synonym"))
            }
        }
    }

    @Test fun contextVariantsAndSplitInstructionAreExplicit() {
        for (inChat in listOf(true, false)) {
            val prompt = AiImportPrompt.create(DeckType.SPRACHE, StudyLanguage.ENGLISH, StudyLanguage.GERMAN, inChat)
            assertTrue(prompt.startsWith(if (inChat) "Erstelle aus den Lernmaterialien, die ich bereits in diesem Chat"
                else "Erstelle aus den Lernmaterialien, die ich dieser Nachricht anhänge"))
            assertTrue(prompt.endsWith("Falls die vollständige Ausgabe die Grenze von 300 Karten oder 1 MB überschreiten würde, bitte mich, die Materialien aufzuteilen. Kürze die Liste nicht stillschweigend."))
            assertTrue(prompt.contains("gib ausnahmsweise kein JSON aus"))
        }
    }

    @Test fun flashcardsUseEmptyLanguageCodesAndExplainOptionalFields() {
        val prompt = AiImportPrompt.create(DeckType.LERNKARTEN, StudyLanguage.LATIN, StudyLanguage.FRENCH)
        assertTrue(prompt.contains("\"type\": \"LERNKARTEN\""))
        assertTrue(prompt.contains("\"language\": \"\""))
        assertTrue(prompt.contains("\"targetLanguage\": \"\""))
        assertTrue(prompt.contains("termAlternatives"))
        assertTrue(prompt.contains("translationAlternatives"))
        assertTrue(prompt.contains("Grenze von 300 Karten oder 1 MB"))
        assertTrue(prompt.contains("1 MB"))
        assertFalse(prompt.contains("Latein"))
        assertFalse(prompt.contains("Französisch"))
    }
}
