package de.vocabscan.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import androidx.compose.material3.Surface
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModelStore
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import de.vocabscan.data.*
import de.vocabscan.scan.*
import kotlinx.coroutines.runBlocking
import org.junit.*
import org.junit.Assert.*
import org.junit.runner.RunWith
import java.io.File

@RunWith(AndroidJUnit4::class)
class ScanAiImportTest {
    @get:Rule val compose = createComposeRule()
    private lateinit var database: VocabDatabase
    private lateinit var repository: VocabRepository
    private lateinit var model: VocabViewModel
    private lateinit var source: File
    private lateinit var deckId: String
    private val store = ViewModelStore()

    @Before fun setup() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        context.getSharedPreferences("onboarding", 0).edit().putBoolean("completed", true).commit()
        database = Room.inMemoryDatabaseBuilder(context, VocabDatabase::class.java).build()
        repository = VocabRepository(database)
        runBlocking {
            deckId = repository.createDeck("Meine Wörter", StudyLanguage.ENGLISH, targetLanguage = StudyLanguage.FRENCH)
            repository.saveWord(deckId, null, "saved", "enregistré", "")
        }
        source = File(context.cacheDir, "ai-fallback-${System.nanoTime()}.png")
        val bitmap = Bitmap.createBitmap(600, 400, Bitmap.Config.ARGB_8888)
        bitmap.eraseColor(Color.WHITE)
        source.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
        bitmap.recycle()
        compose.runOnUiThread {
            model = VocabViewModel(repository, OcrImporter(context), SavedStateHandle(), context)
            store.put("ai-fallback", model)
        }
    }

    @After fun cleanup() {
        compose.runOnUiThread { store.clear() }
        source.delete()
        database.close()
    }

    private fun screenshot(name: String) {
        compose.waitForIdle()
        android.os.SystemClock.sleep(500)
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val bitmap = instrumentation.uiAutomation.takeScreenshot()
        File(instrumentation.targetContext.cacheDir, "$name.png").outputStream().use {
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, it)
        }
        bitmap.recycle()
    }

    @Test fun uncertainScanRequiresConfirmationAndSwitchesToAiForTheSameList() {
        compose.setContent { VocabTheme(ThemeMode.LIGHT) { VocabApp(model, ThemeMode.LIGHT, {}) } }
        compose.waitUntil(10_000) { model.decks.value.size == 1 }
        compose.runOnIdle {
            model.selectDeck(deckId)
            model.startImport(deckId, listOf(Uri.fromFile(source)))
        }
        compose.waitUntil(20_000) { model.state.value.draft != null && !model.state.value.busy }
        compose.onNodeWithText("Keine Wortpaare erkannt").assertIsDisplayed()
        screenshot("uncertain-scan-light")
        compose.runOnIdle { model.addPair() }
        compose.onNodeWithText("Mit KI importieren").performClick()
        compose.onNodeWithText("Zum KI-Import wechseln?").assertIsDisplayed()
        assertNotNull(model.state.value.draft)
        assertNull(model.state.value.jsonImport)
        compose.onNodeWithText("Abbrechen").performClick()
        assertNotNull(model.state.value.draft)
        assertTrue(model.state.value.canUndoImport)
        compose.onNodeWithText("Mit KI importieren").performClick()
        compose.onNodeWithText("Zum KI-Import", substring = false).performClick()
        compose.waitUntil(10_000) { model.state.value.draft == null && model.state.value.jsonImport != null }
        compose.onNodeWithText("Zielliste: Meine Wörter").assertIsDisplayed()
        compose.onNodeWithText("Prompt kopieren").assertIsDisplayed().assertIsEnabled()
        compose.onNodeWithText("Vokabeln vorbereiten").assertDoesNotExist()
        compose.onNodeWithText("Materialien schon im KI-Chat?").assertDoesNotExist()
        screenshot("ai-import-simple-light")
        assertFalse(model.state.value.canUndoImport)
        assertEquals(deckId, model.state.value.jsonImport!!.target!!.id)
        assertEquals("fr", model.state.value.jsonImport!!.target!!.targetLanguage)
        assertTrue(source.isFile)
        val snapshot = runBlocking { repository.fullSnapshot() }
        assertEquals(listOf("saved"), snapshot.words.map { it.term })
        assertTrue(snapshot.pages.isEmpty())
    }

    @Test fun busyScanCannotStartTheSwitch() {
        val draft = ImportDraft(deckId, listOf(Uri.fromFile(source)),
            List(5) { ImportPair(term = "word $it", translation = "", warning = "Unsicher") })
        var switched = false
        compose.setContent { VocabTheme(ThemeMode.DARK) { Surface {
            ImportScreen(draft, emptyList(), "en", true, { _, _, _ -> }, {}, {}, {}, {}, {},
                { _, _, _ -> }, {}, false, {}, { _, _ -> }, { _, _ -> }, { _, _, _ -> },
                onAiImport = { switched = true })
        } } }
        compose.onNodeWithText("Viele unsichere Wortpaare").assertIsDisplayed()
        compose.onNodeWithText("Mit KI importieren").assertIsNotEnabled()
        assertFalse(switched)
    }
}
