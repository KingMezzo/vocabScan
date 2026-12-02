package de.vocabscan.ui

import android.graphics.Bitmap
import android.os.ParcelFileDescriptor
import android.provider.Settings
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.StateRestorationTester
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import de.vocabscan.data.*
import de.vocabscan.learn.*
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

@RunWith(AndroidJUnit4::class)
class StudySetupTest {
    @get:Rule val compose = createComposeRule()
    private val deck = Deck("d", "Wörter", "en", targetLanguage = "la")
    private val words = listOf(
        Vocabulary("a", "d", "apple", "mālum", createdAt = 1, scanGroupId = "one"),
        Vocabulary("b", "d", "book", "liber", createdAt = 2, scanGroupId = "two"),
        Vocabulary("c", "d", "house", "domus", createdAt = 3, scanGroupId = "three"),
        Vocabulary("d", "d", "school", "schola", createdAt = 4, scanGroupId = "four"),
        Vocabulary("e", "d", "pear", "pirum", createdAt = 5, scanGroupId = null),
    )
    private val data = StudyData(listOf(DeckWithVocabulary(deck, words)), emptyList())
    private val initial = StudyOptions(deckId = deck.id, filter = StudyFilter.ALL,
        direction = DirectionChoice.FOREIGN_TO_GERMAN, limit = 0)

    private fun screenshot(name: String) {
        compose.waitForIdle()
        // Android window animations after a font-scale change run outside Compose's clock.
        android.os.SystemClock.sleep(500)
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val bitmap = instrumentation.uiAutomation.takeScreenshot()
        File(instrumentation.targetContext.cacheDir, "$name.png").outputStream().use {
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)
        }
        bitmap.recycle()
    }

    @Test fun flagsSwapQuestionAndAnswerAndInputModeReachesTheRound() {
        var started: Pair<StudyOptions, StudyMode>? = null
        compose.setContent { VocabTheme(ThemeMode.LIGHT) {
            StudySetupSheet(data, initial, {}, { options, mode -> started = options to mode })
        } }
        compose.onNodeWithContentDescription("Englisch").assertExists()
        compose.onNodeWithContentDescription("Latein").assertExists()
        screenshot("study-setup-direction-light")
        compose.onNodeWithContentDescription("Lernrichtung wechseln").performClick()
        compose.onNodeWithContentDescription("Lernrichtung wechseln")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "Latein → Englisch"))
        compose.onNodeWithText("Eingeben").performScrollTo().performClick()
        compose.onNodeWithText("Eingeben").assertIsSelected()
        screenshot("study-setup-mode-light")
        compose.onNodeWithText("Lernrunde starten").performScrollTo().performClick()
        assertEquals(DirectionChoice.GERMAN_TO_FOREIGN, started!!.first.direction)
        assertEquals(StudyMode.INPUT, started!!.second)
    }

    @Test fun multipleScansAndManualWordsSurviveRestorationAndEmptySelectionDisablesStart() {
        var started: StudyOptions? = null
        val restoration = StateRestorationTester(compose)
        restoration.setContent { VocabTheme(ThemeMode.DARK) {
            StudySetupSheet(data, initial, {}, { options, _ -> started = options })
        } }
        compose.onNodeWithText("Scan 1").performScrollTo().assertIsOn()
        val first = compose.onNodeWithText("Scan 1").fetchSemanticsNode().boundsInRoot
        val second = compose.onNodeWithText("Scan 2").fetchSemanticsNode().boundsInRoot
        val third = compose.onNodeWithText("Scan 3").fetchSemanticsNode().boundsInRoot
        val fourth = compose.onNodeWithText("Scan 4").fetchSemanticsNode().boundsInRoot
        assertEquals(first.top, second.top, 1f)
        assertEquals(first.top, third.top, 1f)
        assertTrue(fourth.top > first.top)
        screenshot("study-setup-scans-dark")
        compose.onNodeWithText("Auswahl leeren").performScrollTo().performClick()
        compose.onNodeWithText("Lernrunde starten").performScrollTo().assertIsNotEnabled()
        compose.onNodeWithText("Scan 1").performScrollTo().performClick()
        compose.onNodeWithText("Scan 3").performScrollTo().performClick()
        compose.onNodeWithText("Ohne Scan").performScrollTo().performClick()
        restoration.emulateSavedInstanceStateRestore()
        compose.onNodeWithText("Scan 1").performScrollTo().assertIsOn()
        compose.onNodeWithText("Scan 2").assertIsOff()
        compose.onNodeWithText("Scan 3").assertIsOn()
        compose.onNodeWithText("Lernrunde starten").performScrollTo().performClick()
        assertEquals(setOf("one", "three", null), started!!.scanGroupIds)
        assertEquals(setOf("a", "c", "e"), StudyPlanner.build(data, started!!, System.currentTimeMillis()).map { it.word.id }.toSet())
    }

    @Test fun selectingAllScansAndChangingListResetsTheScope() {
        val otherDeck = Deck("other", "Andere Liste", "de", targetLanguage = "fr")
        val both = data.copy(decks = data.decks + DeckWithVocabulary(otherDeck,
            listOf(Vocabulary("other-word", "other", "Haus", "maison"))))
        var started: StudyOptions? = null
        compose.setContent { VocabTheme(ThemeMode.LIGHT) {
            StudySetupSheet(both, initial.copy(scanGroupIds = setOf("two")), {}, { options, _ -> started = options })
        } }
        compose.onNodeWithText("Scan 2").performScrollTo().assertIsOn()
        compose.onNodeWithText("Scan 1").assertIsOff()
        compose.onNodeWithText("Alle wählen").performScrollTo().performClick()
        compose.onNodeWithText("Scan 1").assertIsOn()
        compose.onNodeWithText("Scan 4").performScrollTo().assertIsOn()
        compose.onNodeWithText("Wörter").performScrollTo().performClick()
        compose.onNodeWithText("Andere Liste · Deutsch → Französisch").performClick()
        compose.onNodeWithText("Scan 1").assertDoesNotExist()
        compose.onNodeWithContentDescription("Deutsch").assertExists()
        compose.onNodeWithContentDescription("Französisch").assertExists()
        compose.onNodeWithText("Lernrunde starten").performScrollTo().performClick()
        assertEquals("other", started!!.deckId)
        assertNull(started!!.scanGroupIds)
    }

    @Test fun flashcardDirectionUsesTermAndExplanationAndKeepsSelfAssessment() {
        val flashcards = data.copy(decks = listOf(DeckWithVocabulary(deck.copy(language = "", targetLanguage = "", type = DeckType.LERNKARTEN), words)))
        var started: Pair<StudyOptions, StudyMode>? = null
        compose.setContent { VocabTheme(ThemeMode.DARK) {
            StudySetupSheet(flashcards, initial, {}, { options, mode -> started = options to mode })
        } }
        compose.onNodeWithText("Begriff").assertExists()
        compose.onNodeWithText("Erklärung").assertExists()
        compose.onNodeWithContentDescription("Englisch").assertDoesNotExist()
        screenshot("study-setup-flashcards-dark")
        compose.onNodeWithContentDescription("Lernrichtung wechseln").performClick()
        compose.onNodeWithContentDescription("Lernrichtung wechseln")
            .assert(SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "Erklärung → Begriff"))
        compose.onNodeWithText("Eingeben").performScrollTo().assertIsNotEnabled()
        compose.onNodeWithText("Karteikarten").assertIsSelected()
        compose.onNodeWithText("Lernrunde starten").performScrollTo().performClick()
        assertEquals(DirectionChoice.GERMAN_TO_FOREIGN, started!!.first.direction)
        assertEquals(StudyMode.CARDS, started!!.second)
    }

    @Test fun largeTextStacksScanChoicesAndKeepsStartReachable() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        val originalScale = Settings.System.getFloat(context.contentResolver, Settings.System.FONT_SCALE, 1f)
        fun setFontScale(scale: Float) {
            ParcelFileDescriptor.AutoCloseInputStream(instrumentation.uiAutomation.executeShellCommand(
                "settings put system font_scale $scale")).use { it.readBytes() }
            compose.waitUntil(5_000) { kotlin.math.abs(context.resources.configuration.fontScale - scale) < 0.01f }
        }
        try {
            // Dialog windows use the device font scale, so exercise the actual Android setting.
            setFontScale(2f)
            compose.setContent { VocabTheme(ThemeMode.DARK) { StudySetupSheet(data, initial, {}, { _, _ -> }) } }
            compose.onNodeWithText("Scan 1").performScrollTo().assertIsDisplayed()
            screenshot("study-setup-scans-large")
            val first = compose.onNodeWithText("Scan 1").fetchSemanticsNode().positionInRoot
            val second = compose.onNodeWithText("Scan 2").fetchSemanticsNode().positionInRoot
            assertTrue("Scans should stack with large text: $first, $second", second.y > first.y)
            compose.onNodeWithText("Lernrunde starten").performScrollTo().assertIsDisplayed().assertIsEnabled()
        } finally {
            setFontScale(originalScale)
        }
    }

    @Test fun mixedDirectionPreviewCountsWordsAndShowsActualNumberOfQuestions() {
        val many = data.copy(decks = listOf(DeckWithVocabulary(deck,
            (1..15).map { Vocabulary("w$it", "d", "word $it", "Wort $it") })))
        var started: StudyOptions? = null
        compose.setContent { VocabTheme(ThemeMode.LIGHT) {
            StudySetupSheet(many, initial.copy(direction = DirectionChoice.MIXED, limit = 10), {}, { options, _ -> started = options })
        } }
        compose.onNodeWithText("Anzahl Vokabeln").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Mehrere Scans kombinieren").assertDoesNotExist()
        compose.onNodeWithText("So viele verschiedene", substring = true).assertDoesNotExist()
        compose.onNodeWithText("Alle passenden Karten. Eine Bewertung aktualisiert ihren nächsten Termin.").assertExists()
        compose.onNodeWithText("10 von 15 Vokabeln in dieser Runde").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("20 Abfragen", substring = true).assertExists()
        compose.onNodeWithText("Lernrunde starten").performScrollTo().performClick()
        val round = StudyPlanner.build(many, started!!, System.currentTimeMillis())
        assertEquals(10, round.map { it.word.id }.distinct().size)
        assertEquals(20, round.size)
    }
}
