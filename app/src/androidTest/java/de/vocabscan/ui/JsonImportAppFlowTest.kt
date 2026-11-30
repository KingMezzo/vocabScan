package de.vocabscan.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.compose.ui.test.*
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.junit4.createEmptyComposeRule
import androidx.test.core.app.ActivityScenario
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import de.vocabscan.MainActivity
import de.vocabscan.VocabScanApplication
import de.vocabscan.data.*
import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class JsonImportAppFlowTest {
    @get:Rule val compose = createEmptyComposeRule()
    private val context get() = ApplicationProvider.getApplicationContext<Context>()
    private val repository get() = (context as VocabScanApplication).repository

    private fun prepare() {
        context.getSharedPreferences("onboarding", Context.MODE_PRIVATE).edit().putBoolean("completed", true).commit()
    }
    private fun data(name: String) = JSONObject().put("format", "vocabscan").put("version", 1)
        .put("name", name).put("type", "LERNKARTEN").put("language", "").put("targetLanguage", "")
        .put("words", JSONArray().apply {
            repeat(2) { put(JSONObject().put("term", "Fotosynthese").put("translation", "Licht wird genutzt.\nZweite Zeile.")) }
        }).toString()
    private fun intent(text: String) = Intent(context, MainActivity::class.java)
        .setAction(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)

    private fun awaitImport() {
        compose.waitUntil(15_000) {
            compose.onAllNodesWithText("KI-Antwort einfügen").fetchSemanticsNodes().isNotEmpty() &&
                compose.onAllNodes(hasText("Lernkarten importieren") and isEnabled() and hasClickAction()).fetchSemanticsNodes().isNotEmpty()
        }
    }
    private fun cleanup(name: String) = runBlocking {
        repository.fullSnapshot().decks.filter { it.name == name }.forEach { repository.deleteDeck(it) }
    }

    @Test fun coldSharePreviewsBeforeSavingAndSurvivesActivityRecreation() {
        prepare()
        ThemePreference.write(context, ThemeMode.DARK)
        val name = "JSON cold " + System.currentTimeMillis()
        val text = data(name)
        try {
            ActivityScenario.launch<MainActivity>(intent(text)).use { scenario ->
                awaitImport()
                assertFalse(runBlocking { repository.fullSnapshot().decks.any { it.name == name } })
                compose.onNodeWithText("KI-Antwort").assertTextContains(text)
                scenario.recreate()
                awaitImport()
                compose.onNodeWithText("KI-Antwort").assertTextContains(text)
                compose.onNode(hasText("Lernkarten importieren") and hasClickAction()).performClick()
                compose.waitUntil(15_000) {
                    compose.onAllNodesWithText("KI-Antwort einfügen").fetchSemanticsNodes().isEmpty()
                }
                val snapshot = runBlocking { repository.fullSnapshot() }
                val deck = snapshot.decks.single { it.name == name }
                assertEquals(DeckType.LERNKARTEN, deck.type)
                assertEquals(1, snapshot.words.count { it.deckId == deck.id })
                assertEquals("Licht wird genutzt.\nZweite Zeile.", snapshot.words.single { it.deckId == deck.id }.translation)
            }
        } finally { cleanup(name) }
    }

    @Test fun warmShareRejectsInvalidJsonAndCancelNeverWrites() {
        prepare()
        val name = "JSON cancel " + System.currentTimeMillis()
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            compose.waitForIdle()
            var originalIntent: Intent? = null
            scenario.onActivity { originalIntent = Intent(it.intent); it.startActivity(intent("{\"words\":[]}")) }
            compose.waitUntil(15_000) { compose.onAllNodesWithText("KI-Antwort einfügen").fetchSemanticsNodes().isNotEmpty() }
            compose.waitUntil(15_000) {
                compose.onAllNodesWithText("Antwort wird geprüft …").fetchSemanticsNodes().isEmpty()
            }
            compose.onNode(hasText("Lernkarten importieren") and hasClickAction()).assertDoesNotExist()
            scenario.onActivity { it.startActivity(intent(data(name))) }
            awaitImport()
            compose.onNodeWithContentDescription("Import schließen").performClick()
            assertFalse(runBlocking { repository.fullSnapshot().decks.any { it.name == name } })
            // ActivityScenario matches lifecycle events against the original launch intent.
            scenario.onActivity { it.intent = originalIntent }
        }
    }

    @Test fun existingChatChoiceSurvivesRecreationAndCopiesContextPrompt() {
        prepare()
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            compose.onNode(hasText("Bibliothek") and hasClickAction()).performClick()
            compose.onNodeWithContentDescription("Zur Bibliothek hinzufügen").performClick()
            compose.onNodeWithText("Liste importieren").performClick()
            compose.onNodeWithText("Lernmaterialien importieren").performClick()
            compose.onNodeWithText("1 · Lernmaterialien im KI-Chat").assertIsDisplayed()
            compose.onNodeWithText("2 · Hier Prompt kopieren").assertIsDisplayed()
            compose.onNodeWithText("3 · KI-Antwort hier einfügen").assertIsDisplayed()
            compose.onNodeWithText("Weiter").assertIsNotEnabled()
            compose.onNodeWithText("Ja, bereits im Chat").performClick()
            scenario.recreate()
            compose.onNodeWithText("Weiter").assertIsEnabled().performClick()
            compose.onNodeWithText("Prompt kopieren").performClick()
            compose.onNodeWithText("KI-Antwort einfügen").assertIsDisplayed()
            scenario.onActivity {
                val clipboard = it.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                assertTrue(clipboard.primaryClip!!.getItemAt(0).text.toString()
                    .startsWith("Erstelle aus den Lernmaterialien, die ich bereits in diesem Chat"))
            }
            compose.onNodeWithContentDescription("Zurück").performClick()
            compose.onNodeWithText("Vokabeln vorbereiten").assertIsDisplayed()
            compose.onNodeWithContentDescription("Import schließen").performClick()
        }
    }

    @Test fun libraryPromptCanBeCopiedAndClipboardJsonCreatesAList() {
        prepare()
        ThemePreference.write(context, ThemeMode.LIGHT)
        val name = "JSON clipboard " + System.currentTimeMillis()
        try {
            ActivityScenario.launch(MainActivity::class.java).use { scenario ->
                compose.waitForIdle()
                compose.onNode(hasText("Bibliothek") and hasClickAction()).performClick()
                compose.onNodeWithContentDescription("Zur Bibliothek hinzufügen").performClick()
                compose.onNodeWithText("Liste importieren").performClick()
                compose.onNodeWithText("Lernmaterialien importieren").performClick()
                compose.onNodeWithText("Weiter").assertIsNotEnabled()
                compose.onNodeWithText("Noch nicht").performClick()
                compose.onNodeWithText("Weiter").performClick()
                compose.onNodeWithText("Lernkarten", substring = false).performClick()
                compose.onNodeWithContentDescription("Ungefähre Anzahl der Lernkarten").performScrollTo()
                    .performSemanticsAction(SemanticsActions.SetProgress) { it(4f) }
                compose.onNodeWithText("Ungefähr 4 Lernkarten").assertExists()
                compose.onNodeWithContentDescription("Ungefähre Anzahl der Lernkarten")
                    .performSemanticsAction(SemanticsActions.SetProgress) { it(60f) }
                compose.onNodeWithText("Stichpunkte").performScrollTo().performClick()
                scenario.recreate()
                compose.onNodeWithText("Ungefähr 60 Lernkarten").assertExists()
                compose.onNodeWithText("Prompt kopieren").assertIsDisplayed().performClick()
                compose.onNodeWithText("KI-Antwort einfügen").assertIsDisplayed()
                compose.onNodeWithText("Prompt kopiert.").assertIsDisplayed()
                scenario.onActivity {
                    val clipboard = it.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    val prompt = clipboard.primaryClip!!.getItemAt(0).text.toString()
                    assertTrue(prompt.contains("\"type\": \"LERNKARTEN\""))
                    assertTrue(prompt.contains("Etwa 60 Karten"))
                    assertTrue(prompt.contains("300 Zeichen für translation"))
                    assertTrue(prompt.length <= 2200)
                    clipboard.setPrimaryClip(ClipData.newPlainText("JSON", data(name)))
                }
                compose.onNodeWithText("Antwort aus Zwischenablage einfügen").assertIsDisplayed().performClick()
                awaitImport()
                compose.onNodeWithText("KI-Antwort").performTextReplacement("{}")
                compose.waitUntil(15_000) {
                    compose.onAllNodesWithText("Antwort wird geprüft …").fetchSemanticsNodes().isEmpty()
                }
                compose.onNode(hasText("Lernkarten importieren") and hasClickAction()).assertDoesNotExist()
                compose.onNodeWithText("Antwort aus Zwischenablage einfügen").assertIsDisplayed().performClick()
                awaitImport()
                compose.onNode(hasText("Lernkarten importieren") and hasClickAction()).performClick()
                compose.waitUntil(15_000) { compose.onAllNodesWithText("KI-Antwort einfügen").fetchSemanticsNodes().isEmpty() }
                assertTrue(runBlocking { repository.fullSnapshot().decks.any { it.name == name } })
                // Flashcard lists group transfer methods under their existing actions sheet.
                compose.onNodeWithText("Weitere Listenaktionen").performClick()
                compose.onNodeWithText("Lernkarten Importieren").performClick()
                compose.onNodeWithText("Lernkarten aus Materialien").performClick()
                compose.onNodeWithText("KI-Antwort bereits vorhanden").performClick()
                compose.onNodeWithText("Zielliste: " + name).assertExists()
                compose.onNodeWithText("Antwort aus Zwischenablage einfügen").assertIsDisplayed().performClick()
                awaitImport()
                compose.onNode(hasText("Lernkarten importieren") and hasClickAction()).performClick()
                compose.waitUntil(15_000) { compose.onAllNodesWithText("KI-Antwort einfügen").fetchSemanticsNodes().isEmpty() }
                val snapshot = runBlocking { repository.fullSnapshot() }
                val id = snapshot.decks.single { it.name == name }.id
                assertEquals(1, snapshot.words.count { it.deckId == id })
            }
        } finally { cleanup(name) }
    }
}
