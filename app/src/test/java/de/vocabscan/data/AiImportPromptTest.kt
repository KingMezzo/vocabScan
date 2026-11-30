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
        assertTrue(prompt.contains("language und targetLanguage bei LERNKARTEN immer \"\" (leer), auch bei deutschem Inhalt"))
        assertTrue(prompt.contains("termAlternatives"))
        assertTrue(prompt.contains("translationAlternatives"))
        assertTrue(prompt.contains("Grenze von 300 Karten oder 1 MB"))
        assertTrue(prompt.contains("1 MB"))
        assertFalse(prompt.contains("Latein"))
        assertFalse(prompt.contains("Französisch"))
    }
    @Test fun flashcardOptionsAreGuidelinesAndAllPromptsStayCompact() {
        for (detail in FlashcardDetail.entries) for (count in listOf(4, 20, 60)) for (inChat in listOf(false, true)) {
            val prompt = AiImportPrompt.create(DeckType.LERNKARTEN, StudyLanguage.ENGLISH, StudyLanguage.GERMAN,
                inChat, FlashcardPromptOptions(count, detail))
            assertTrue(prompt.contains("Etwa $count Karten"))
            assertTrue(prompt.contains("NUR ein unverbindlicher Richtwert"))
            assertTrue(prompt.contains(detail.instruction))
            assertTrue(prompt.contains("200 Zeichen für term"))
            assertTrue(prompt.contains(detail.maxAnswerCharacters.toString() + " Zeichen für translation"))
            assertTrue("Prompt too long: " + prompt.length, prompt.length <= 2200)
        }
        for (source in StudyLanguage.entries) for (target in StudyLanguage.entries) {
            val first = AiImportPrompt.create(DeckType.SPRACHE, source, target, options = FlashcardPromptOptions(4, FlashcardDetail.BULLETS))
            val second = AiImportPrompt.create(DeckType.SPRACHE, source, target, options = FlashcardPromptOptions(60, FlashcardDetail.DETAILED_SENTENCES))
            assertEquals(first, second)
            assertTrue(first.length <= 2200)
        }
        assertTrue(runCatching { FlashcardPromptOptions(3) }.isFailure)
        assertTrue(runCatching { FlashcardPromptOptions(61) }.isFailure)
    }

    @Test fun everyPromptRequestsExactlyOneCopyableJsonCodeBlock() {
        val fence = "\u0060".repeat(3)
        for (type in DeckType.entries) for (inChat in listOf(false, true)) {
            val prompt = AiImportPrompt.create(type, StudyLanguage.ENGLISH, StudyLanguage.GERMAN, inChat)
            assertTrue(prompt.contains("genau einem kopierbaren JSON-Codeblock"))
            assertTrue(prompt.contains("Sprachkennung json"))
            assertEquals(1, prompt.lines().count { it == fence + "json" })
            assertEquals(1, prompt.lines().count { it == fence })
            assertFalse(prompt.contains("ohne Markdown"))
            assertTrue(prompt.length <= 2200)
        }
    }

}
