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

    @Test fun flashcardsUseEmptyLanguageCodesAndExplainOptionalFields() {
        val prompt = AiImportPrompt.create(DeckType.LERNKARTEN, StudyLanguage.LATIN, StudyLanguage.FRENCH)
        assertTrue(prompt.contains("\"type\": \"LERNKARTEN\""))
        assertTrue(prompt.contains("\"language\": \"\""))
        assertTrue(prompt.contains("\"targetLanguage\": \"\""))
        assertTrue(prompt.contains("termAlternatives"))
        assertTrue(prompt.contains("translationAlternatives"))
        assertTrue(prompt.contains("1 bis 5000"))
        assertTrue(prompt.contains("1 MB"))
        assertFalse(prompt.contains("Latein"))
        assertFalse(prompt.contains("Französisch"))
    }
}
