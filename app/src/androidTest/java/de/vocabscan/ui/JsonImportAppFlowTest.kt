package de.vocabscan.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.compose.ui.test.*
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
            compose.onAllNodesWithText("JSON importieren").fetchSemanticsNodes().isNotEmpty() &&
                compose.onAllNodes(hasText("Importieren") and isEnabled() and hasClickAction()).fetchSemanticsNodes().isNotEmpty()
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
                compose.onNodeWithText("JSON-Antwort").assertTextContains(text)
                scenario.recreate()
                awaitImport()
                compose.onNodeWithText("JSON-Antwort").assertTextContains(text)
                compose.onNode(hasText("Importieren") and hasClickAction()).performClick()
                compose.waitUntil(15_000) {
                    compose.onAllNodesWithText("JSON importieren").fetchSemanticsNodes().isEmpty()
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
            compose.waitUntil(15_000) { compose.onAllNodesWithText("JSON importieren").fetchSemanticsNodes().isNotEmpty() }
            compose.waitUntil(15_000) {
                compose.onAllNodesWithText("JSON wird geprüft …").fetchSemanticsNodes().isEmpty()
            }
            compose.onNode(hasText("Importieren") and hasClickAction()).assertIsNotEnabled()
            scenario.onActivity { it.startActivity(intent(data(name))) }
            awaitImport()
            compose.onNodeWithContentDescription("Import schließen").performClick()
            assertFalse(runBlocking { repository.fullSnapshot().decks.any { it.name == name } })
            // ActivityScenario matches lifecycle events against the original launch intent.
            scenario.onActivity { it.intent = originalIntent }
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
                compose.onNodeWithText("Importieren").performClick()
                compose.onNodeWithText("KI-Prompt / JSON").performClick()
                compose.onNodeWithText("Lernkarten", substring = false).performClick()
                compose.onNodeWithText("Prompt kopieren").assertIsDisplayed().performClick()
                scenario.onActivity {
                    val clipboard = it.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    val prompt = clipboard.primaryClip!!.getItemAt(0).text.toString()
                    assertTrue(prompt.contains("\"type\": \"LERNKARTEN\""))
                    clipboard.setPrimaryClip(ClipData.newPlainText("JSON", data(name)))
                }
                compose.onNodeWithText("JSON einfügen").performClick()
                compose.onNodeWithText("Aus Zwischenablage").performScrollTo().assertIsDisplayed().performClick()
                awaitImport()
                compose.onNodeWithText("JSON-Antwort").performTextReplacement("{}")
                compose.waitUntil(15_000) {
                    compose.onAllNodesWithText("JSON wird geprüft …").fetchSemanticsNodes().isEmpty()
                }
                compose.onNode(hasText("Importieren") and hasClickAction()).assertIsNotEnabled()
                compose.onNodeWithText("Aus Zwischenablage").performScrollTo().assertIsDisplayed().performClick()
                awaitImport()
                compose.onNode(hasText("Importieren") and hasClickAction()).performClick()
                compose.waitUntil(15_000) { compose.onAllNodesWithText("JSON importieren").fetchSemanticsNodes().isEmpty() }
                assertTrue(runBlocking { repository.fullSnapshot().decks.any { it.name == name } })
                // Flashcard lists group transfer methods under their existing actions sheet.
                compose.onNodeWithText("Weitere Listenaktionen").performClick()
                compose.onNodeWithText("Importieren").performClick()
                compose.onNodeWithText("KI-Prompt / JSON").performClick()
                compose.onNodeWithText("Zielliste: " + name).assertExists()
                compose.onNodeWithText("JSON einfügen").performClick()
                compose.onNodeWithText("Aus Zwischenablage").performScrollTo().assertIsDisplayed().performClick()
                awaitImport()
                compose.onNode(hasText("Importieren") and hasClickAction()).performClick()
                compose.waitUntil(15_000) { compose.onAllNodesWithText("JSON importieren").fetchSemanticsNodes().isEmpty() }
                val snapshot = runBlocking { repository.fullSnapshot() }
                val id = snapshot.decks.single { it.name == name }.id
                assertEquals(1, snapshot.words.count { it.deckId == id })
            }
        } finally { cleanup(name) }
    }
}
