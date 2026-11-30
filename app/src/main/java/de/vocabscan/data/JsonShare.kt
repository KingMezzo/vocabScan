package de.vocabscan.data

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.IntentCompat

object JsonShare {
    fun read(context: Context, intent: Intent): String {
        require(intent.action == Intent.ACTION_SEND && intent.type in setOf("text/plain", "text/json", "application/json")) {
            "Bitte JSON als Text oder JSON-Datei teilen."
        }
        intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.let {
            return it.toString().also(JsonDeckCodec::checkSize)
        }
        val uri = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java)
            ?: throw IllegalArgumentException("Die Freigabe enthält keinen JSON-Text und keine JSON-Datei.")
        require(uri.scheme == "content") { "Bitte eine JSON-Datei über einen Dateianbieter teilen." }
        return context.contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use(JsonDeckCodec::readText)
            ?: throw IllegalArgumentException("Die geteilte Datei konnte nicht geöffnet werden.")
    }
}
