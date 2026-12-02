package de.vocabscan.scan

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import java.io.File
import java.util.UUID
import kotlin.math.roundToInt

/** Framework-only PDF rendering, with one bounded bitmap in memory at a time. */
class PdfImporter(private val context: Context) {
    suspend fun renderPages(uri: Uri): List<Uri> {
        val generated = mutableListOf<File>()
        try {
            return withContext(Dispatchers.IO) {
                val source = File.createTempFile("pdf-import-", ".pdf", context.cacheDir)
                try {
                    // Document providers need not expose seekable descriptors, but PdfRenderer requires one.
                    val input = context.contentResolver.openInputStream(uri) ?: error("PDF konnte nicht geöffnet werden")
                    input.use { stream -> source.outputStream().use { stream.copyTo(it) } }
                    ensureActive()
                    val descriptor = ParcelFileDescriptor.open(source, ParcelFileDescriptor.MODE_READ_ONLY)
                    val renderer = try { PdfRenderer(descriptor) } catch (error: Exception) {
                        descriptor.close()
                        throw error
                    }
                    renderer.use { document ->
                        require(document.pageCount > 0) { "Die PDF enthält keine Seiten" }
                        val group = UUID.randomUUID().toString()
                        repeat(document.pageCount) { index ->
                            ensureActive()
                            document.openPage(index).use { page ->
                                require(page.width > 0 && page.height > 0)
                                val scale = 2400.0 / maxOf(page.width, page.height)
                                val width = (page.width * scale).roundToInt().coerceIn(1, 2400)
                                val height = (page.height * scale).roundToInt().coerceIn(1, 2400)
                                val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
                                try {
                                    bitmap.eraseColor(Color.WHITE)
                                    page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                                    ensureActive()
                                    val file = File(context.cacheDir, "scan-pdf-$group-$index.jpg")
                                    generated += file
                                    file.outputStream().use { check(bitmap.compress(Bitmap.CompressFormat.JPEG, 95, it)) }
                                } finally { bitmap.recycle() }
                            }
                        }
                    }
                    generated.map { Uri.fromFile(it) }
                } finally { source.delete() }
            }
        } catch (error: Exception) {
            // Also covers cancellation while the result is being dispatched back to the caller.
            withContext(NonCancellable + Dispatchers.IO) { generated.forEach { it.delete() } }
            throw error
        }
    }
}
