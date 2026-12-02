package de.vocabscan.ui

import android.net.Uri
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import de.vocabscan.data.*
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class TransferOptionsTest {
    @get:Rule val compose = createComposeRule()

    @Test fun listMenusKeepAllExistingImportAndExportCallbacks() {
        val data = mutableStateOf(DeckWithVocabulary(Deck("d", "Unit 1", "en"), emptyList()))
        val calls = mutableListOf<String>()
        compose.setContent { VocabTheme(ThemeMode.DARK) {
            DeckScreen(data.value, listOf(data.value.deck), emptyList(), busy = false,
                scanPages = emptyList(), scanFile = { Uri.EMPTY }, onEdit = {}, onFavorite = {},
                onShareQr = { calls += "qr" }, onShareCsv = { calls += "csv" },
                onScan = { calls += "scan" }, onPhoto = { calls += "photo" }, onPdf = { calls += "pdf" },
                onImportJson = { calls += "json" }, onImportText = { calls += "text" }, onStudy = {}, onPractice = {}, onPracticeAll = {},
                onStudyScan = {}, onTransfer = { _, _, _ -> })
        } }
        compose.onNodeWithText("Arbeitsblatt scannen").assertDoesNotExist()
        compose.onNodeWithText("Bild scannen").assertDoesNotExist()
        listOf("Arbeitsblatt scannen", "Bild scannen", "PDF scannen", "Aus Text oder CSV importieren", "Vokabeln aus Materialien").forEach { method ->
            compose.onNodeWithText("Vokabeln Importieren").performClick()
            compose.onNodeWithText(method).performClick()
            compose.onNodeWithText(method).assertDoesNotExist()
        }
        compose.onNodeWithText("Liste exportieren").performClick()
        compose.onNodeWithText("QR-Code").assertIsNotEnabled()
        compose.onNodeWithText("CSV").performClick()
        compose.runOnIdle {
            data.value = data.value.copy(words = listOf(Vocabulary("w", "d", "apple", "Apfel")))
        }
        compose.onNodeWithText("Liste exportieren").performClick()
        compose.onNodeWithText("QR-Code").assertIsEnabled().performClick()
        compose.runOnIdle { assertEquals(listOf("scan", "photo", "pdf", "text", "json", "csv", "qr"), calls) }
    }

    @Test fun libraryImportSelectionKeepsAllCallbacks() {
        val calls = mutableListOf<String>()
        compose.setContent { VocabTheme(ThemeMode.LIGHT) {
            LibraryAddSheet({}, {}, {}, { calls += "qr" }, { calls += "csv" }, { calls += "restore" }, onJson = { calls += "json" })
        } }
        compose.onNodeWithText("QR-Code").assertDoesNotExist()
        compose.onNodeWithText("Liste importieren").performClick()
        listOf("QR-Code", "CSV-Datei", "Sicherung wiederherstellen", "Lernmaterialien importieren").forEach { method ->
            compose.onNodeWithText(method).performClick()
        }
        compose.runOnIdle { assertEquals(listOf("qr", "csv", "restore", "json"), calls) }
        compose.onNodeWithText("Zurück").performClick()
        compose.onNodeWithText("Neue Liste").assertIsDisplayed()
    }

    @Test fun flashcardsOnlyOfferTextImportAndBusyMenusDisableEveryMethod() {
        val busy = mutableStateOf(false)
        compose.setContent { VocabTheme(ThemeMode.DARK) {
            DeckImportSheet(true, busy.value, {}, {}, {}, {})
        } }
        compose.onNodeWithText("Arbeitsblatt scannen").assertDoesNotExist()
        compose.onNodeWithText("Bild scannen").assertDoesNotExist()
        compose.onNodeWithText("PDF scannen").assertDoesNotExist()
        compose.onNodeWithText("Aus Text oder CSV importieren").assertIsEnabled()
        compose.onNodeWithText("Lernkarten aus Materialien").assertIsEnabled()
        compose.runOnIdle { busy.value = true }
        compose.onNodeWithText("Aus Text oder CSV importieren").assertIsNotEnabled()
        compose.onNodeWithText("Lernkarten aus Materialien").assertIsNotEnabled()
    }
    @Test fun emptyFlashcardListShowsTransfersDirectlyAndFilledListMovesThemIntoActions() {
        val deck = Deck("cards", "Biologie", "", type = DeckType.LERNKARTEN)
        val data = mutableStateOf(DeckWithVocabulary(deck, emptyList()))
        val calls = mutableListOf<String>()
        compose.setContent { VocabTheme(ThemeMode.DARK) {
            DeckScreen(data.value, listOf(deck), emptyList(), busy = false,
                scanPages = emptyList(), scanFile = { Uri.EMPTY }, onEdit = {}, onFavorite = {},
                onShareQr = {}, onShareCsv = { calls += "export" }, onScan = {}, onPhoto = {},
                onImportText = { calls += "import" }, onStudy = {}, onPractice = {}, onPracticeAll = {},
                onStudyScan = {}, onTransfer = { _, _, _ -> })
        } }
        compose.onNodeWithText("Weitere Listenaktionen").assertDoesNotExist()
        compose.onNodeWithText("Lernkarten Importieren").assertIsDisplayed().performClick()
        compose.onNodeWithText("Aus Text oder CSV importieren").performClick()
        compose.onNodeWithText("Liste exportieren").assertIsDisplayed().performClick()
        compose.onNodeWithText("CSV").performClick()
        compose.runOnIdle {
            assertEquals(listOf("import", "export"), calls)
            data.value = data.value.copy(words = listOf(Vocabulary("w", deck.id, "Zelle", "Baustein")))
        }
        compose.onNodeWithText("Lernkarten Importieren").assertDoesNotExist()
        compose.onNodeWithText("Liste exportieren").assertDoesNotExist()
        compose.onNodeWithText("Weitere Listenaktionen").performClick()
        compose.onNodeWithText("Lernkarten Importieren").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("Liste exportieren").performScrollTo().assertIsDisplayed()
    }

    @Test fun busyVocabularyImportDisablesPdfScanning() {
        compose.setContent { VocabTheme(ThemeMode.LIGHT) {
            DeckImportSheet(false, true, {}, {}, {}, {}, onPdf = { error("Opened PDF picker while busy") })
        } }
        compose.onNodeWithText("PDF scannen").assertExists().assertIsNotEnabled()
    }

}
