package de.vocabscan.scan

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import android.net.Uri
import androidx.activity.compose.LocalActivityResultRegistryOwner
import androidx.activity.result.ActivityResultRegistry
import androidx.activity.result.ActivityResultRegistryOwner
import androidx.activity.result.contract.ActivityResultContract
import androidx.core.app.ActivityOptionsCompat
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModelStore
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import de.vocabscan.data.*
import de.vocabscan.ui.*
import kotlinx.coroutines.runBlocking
import org.junit.*
import org.junit.Assert.*
import org.junit.runner.RunWith
import java.io.File

@RunWith(AndroidJUnit4::class)
class PdfImportTest {
    @get:Rule val compose = createComposeRule()
    private val context get() = ApplicationProvider.getApplicationContext<Context>()
    private lateinit var database: VocabDatabase
    private lateinit var repository: VocabRepository
    private lateinit var model: VocabViewModel
    private lateinit var pdf: File
    private lateinit var invalid: File
    private lateinit var deckId: String
    private val store = ViewModelStore()
    private var pdfPickerOpened = false
    private val pickerOwner = object : ActivityResultRegistryOwner {
        override val activityResultRegistry = object : ActivityResultRegistry() {
            override fun <I, O> onLaunch(requestCode: Int, contract: ActivityResultContract<I, O>, input: I,
                options: ActivityOptionsCompat?) {
                val intent = contract.createIntent(context, input)
                assertEquals(Intent.ACTION_OPEN_DOCUMENT, intent.action)
                assertArrayEquals(arrayOf("application/pdf"), intent.getStringArrayExtra(Intent.EXTRA_MIME_TYPES))
                pdfPickerOpened = true
                dispatchResult(requestCode, Activity.RESULT_OK, Intent().setData(Uri.fromFile(pdf)))
            }
        }
    }
    private val expectedTerms = setOf("apple", "house", "garden", "book", "school", "flower")

    @Before fun setup() {
        context.getSharedPreferences("onboarding", 0).edit().putBoolean("completed", true).commit()
        database = Room.inMemoryDatabaseBuilder(context, VocabDatabase::class.java).build()
        repository = VocabRepository(database)
        runBlocking {
            deckId = repository.createDeck("PDF Wörter", StudyLanguage.ENGLISH)
            repository.saveWord(deckId, null, "saved", "Gespeichert", "")
        }
        pdf = File.createTempFile("pdf-fixture-", ".pdf", context.cacheDir)
        invalid = File.createTempFile("pdf-invalid-", ".pdf", context.cacheDir).apply { writeText("not a PDF") }
        createPdf(pdf)
        compose.runOnUiThread {
            model = VocabViewModel(repository, OcrImporter(context), SavedStateHandle(), context)
            store.put("pdf", model)
        }
        compose.setContent { CompositionLocalProvider(LocalActivityResultRegistryOwner provides pickerOwner) {
            VocabTheme(ThemeMode.LIGHT) { VocabApp(model, ThemeMode.LIGHT, {}) }
        } }
        compose.waitUntil(10_000) { model.decks.value.size == 1 }
        compose.runOnIdle { model.selectDeck(deckId) }
    }

    @After fun cleanup() {
        val pages = runBlocking { repository.fullSnapshot().pages }
        compose.runOnUiThread { store.clear() }
        pages.forEach { File(File(context.filesDir, "scans"), it.fileName).delete() }
        database.close()
        pdf.delete()
        invalid.delete()
    }

    private fun createPdf(file: File) {
        val document = PdfDocument()
        try {
            val first = document.startPage(PdfDocument.PageInfo.Builder(600, 800, 1).create())
            drawWords(first.canvas, listOf("apple" to "Apfel", "house" to "Haus", "garden" to "Garten"))
            document.finishPage(first)
            val second = document.startPage(PdfDocument.PageInfo.Builder(800, 600, 2).create())
            val image = Bitmap.createBitmap(800, 600, Bitmap.Config.ARGB_8888)
            try {
                image.eraseColor(Color.WHITE)
                drawWords(Canvas(image), listOf("book" to "Buch", "school" to "Schule", "flower" to "Blume"))
                second.canvas.drawBitmap(image, 0f, 0f, null)
                document.finishPage(second)
                file.outputStream().use { document.writeTo(it) }
            } finally { image.recycle() }
        } finally { document.close() }
    }

    private fun drawWords(canvas: Canvas, words: List<Pair<String, String>>) {
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.BLACK; textSize = 28f }
        words.forEachIndexed { index, pair ->
            canvas.drawText(pair.first, 50f, 120f + index * 100f, paint)
            canvas.drawText(pair.second, 350f, 120f + index * 100f, paint)
        }
    }

    private fun startPdf() {
        compose.runOnIdle { model.startPdfImport(deckId, Uri.fromFile(pdf)) }
        compose.waitUntil(30_000) { !model.state.value.busy }
        assertNotNull("PDF import failed: ${model.state.value.message}", model.state.value.draft)
    }

    private fun importCacheFiles() = context.cacheDir.listFiles().orEmpty()
        .filter { it.name.startsWith("pdf-import-") || it.name.startsWith("scan-pdf-") }.map { it.name }.toSet()

    @Test fun rendererKeepsPageOrderAspectRatioAndWhiteBackgroundWithoutChangingThePdf() {
        val original = pdf.readBytes()
        val pages = runBlocking { PdfImporter(context).renderPages(Uri.fromFile(pdf)) }
        try {
            assertEquals(2, pages.size)
            pages.forEachIndexed { index, uri ->
                val bitmap = BitmapFactory.decodeFile(uri.path)
                try {
                    assertEquals(2400, maxOf(bitmap.width, bitmap.height))
                    assertTrue(if (index == 0) bitmap.height > bitmap.width else bitmap.width > bitmap.height)
                    assertEquals(Color.WHITE, bitmap.getPixel(5, 5))
                } finally { bitmap.recycle() }
            }
            assertArrayEquals(original, pdf.readBytes())
        } finally { pages.forEach { File(it.path!!).delete() } }
    }

    @Test fun textAndImagePagesUseTheExistingPreviewAndOnlySaveAfterConfirmation() {
        compose.onNodeWithText("Vokabeln Importieren").performScrollTo().performClick()
        compose.onNodeWithText("PDF scannen").performClick()
        compose.waitUntil(30_000) { !model.state.value.busy && model.state.value.draft != null }
        assertTrue(pdfPickerOpened)
        val draft = model.state.value.draft!!
        assertEquals(2, draft.pages.size)
        assertEquals(expectedTerms, draft.pairs.map { it.term }.toSet())
        assertEquals(setOf(0, 1), draft.pairs.map { it.page }.toSet())
        assertEquals(setOf("apple", "house", "garden"), draft.pairs.filter { it.page == 0 }.map { it.term }.toSet())
        assertEquals(2, draft.dimensions.size)
        val temporaryPages = draft.pages.map { File(it.path!!) }
        assertTrue(temporaryPages.all { it.isFile })
        assertEquals(listOf("saved"), runBlocking { repository.fullSnapshot().words.map { it.term } })
        compose.onNodeWithText("Ziel & Spalten prüfen").assertDoesNotExist()
        compose.onNodeWithText("Text direkt in der Tabelle ändern.", substring = true).assertDoesNotExist()
        compose.onNodeWithContentDescription("Mit dem Original verglichen").performClick()
        compose.onNodeWithText("6 Wortpaare übernehmen").assertIsEnabled().performClick()
        compose.waitUntil(15_000) { !model.state.value.busy && model.state.value.draft == null }
        val snapshot = runBlocking { repository.fullSnapshot() }
        assertEquals(7, snapshot.words.size)
        assertEquals(2, snapshot.pages.size)
        assertEquals(1, snapshot.words.filter { it.term in expectedTerms }.map { it.scanGroupId }.distinct().size)
        val pageIds = snapshot.pages.map { it.id }.toSet()
        assertTrue(snapshot.words.filter { it.term in expectedTerms }.all { ScanSource.decode(it.scanSource)?.pageId in pageIds })
        assertTrue(snapshot.pages.all { File(File(context.filesDir, "scans"), it.fileName).isFile })
        assertTrue(temporaryPages.none { it.exists() })
        assertTrue(pdf.isFile)
    }

    @Test fun discardingPdfImportRemovesOnlyTemporaryPages() {
        val before = importCacheFiles()
        startPdf()
        val pages = model.state.value.draft!!.pages.map { File(it.path!!) }
        compose.runOnIdle { model.discardImport() }
        assertNull(model.state.value.draft)
        assertTrue(pages.none { it.exists() })
        assertEquals(before, importCacheFiles())
        assertTrue(pdf.isFile)
        assertEquals(listOf("saved"), runBlocking { repository.fullSnapshot().words.map { it.term } })
    }

    @Test fun invalidPdfLeavesCurrentDraftAndOriginalFilesIntact() {
        startPdf()
        val previous = model.state.value.draft!!
        val before = importCacheFiles()
        compose.runOnIdle { model.startPdfImport(deckId, Uri.fromFile(invalid)) }
        compose.waitUntil(10_000) { !model.state.value.busy }
        assertEquals(previous, model.state.value.draft)
        assertTrue(model.state.value.message!!.contains("PDF konnte nicht gelesen"))
        assertEquals(before, importCacheFiles())
        assertTrue(previous.pages.all { File(it.path!!).isFile })
        assertTrue(pdf.isFile)
        assertTrue(invalid.isFile)
    }
}
