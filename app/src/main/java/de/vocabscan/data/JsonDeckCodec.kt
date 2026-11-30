package de.vocabscan.data

import android.util.JsonReader
import android.util.JsonToken
import org.json.JSONArray
import org.json.JSONObject
import java.io.Reader
import java.io.StringReader
import java.util.UUID

/** Versioned interchange format. Unknown fields are reserved for compatible extensions. */
object JsonDeckCodec {
    const val MAX_BYTES = 1_000_000
    const val MAX_WORDS = 300
    const val MAX_FLASHCARD_TERM_CHARS = 200
    const val MAX_FLASHCARD_ANSWER_CHARS = 1000

    fun readText(reader: Reader): String {
        val result = StringBuilder()
        val buffer = CharArray(8192)
        while (true) {
            val count = reader.read(buffer)
            if (count < 0) break
            require(result.length + count <= MAX_BYTES) { "Das JSON ist zu groß (maximal 1 MB)." }
            result.append(buffer, 0, count)
        }
        return result.toString().also { checkSize(it) }
    }

    fun checkSize(text: String) {
        require(text.length <= MAX_BYTES && text.toByteArray(Charsets.UTF_8).size <= MAX_BYTES) {
            "Das JSON ist zu groß (maximal 1 MB)."
        }
    }

    fun decode(text: String): SharedDeck {
        checkSize(text)
        var json = text.trim().removePrefix("\uFEFF").trim()
        val fence = "\u0060".repeat(3)
        if (json.startsWith(fence)) {
            val lines = json.lines()
            require(lines.size >= 3 && lines.first().lowercase() in listOf(fence, fence + "json") && lines.last() == fence) {
                "Bitte nur das JSON oder einen einzelnen JSON-Codeblock einfügen."
            }
            json = lines.drop(1).dropLast(1).joinToString("\n").trim()
        }
        require(json.startsWith("{")) { "Bitte ein VocabScan-JSON-Objekt einfügen." }
        try {
            JsonReader(StringReader(json)).use { reader ->
                validateValue(reader, 0)
                require(reader.peek() == JsonToken.END_DOCUMENT) { "Nach dem JSON steht weiterer Text." }
            }
            val obj = JSONObject(json)
            require(obj.string("format") == "vocabscan") { "Dieses JSON ist kein VocabScan-Import." }
            require(obj.get("version") is Int && obj.getInt("version") == 1) {
                "Diese JSON-Version wird nicht unterstützt. Verwende Version 1."
            }
            val name = obj.string("name").trim()
            require(name.isNotEmpty()) { "Der Listenname fehlt." }
            val type = DeckType.entries.firstOrNull { it.name == obj.string("type") }
                ?: throw IllegalArgumentException("Als Typ SPRACHE oder LERNKARTEN verwenden.")
            val suppliedLanguage = obj.string("language")
            val suppliedTarget = obj.string("targetLanguage")
            // AI tools sometimes put the material's language in these unused flashcard fields.
            // Normalize only known language codes; the stored flashcard model keeps both empty.
            if (type.isFlashcards) {
                val accepted = StudyLanguage.entries.map { it.code }.toSet() + ""
                require(suppliedLanguage in accepted && suppliedTarget in accepted) {
                    "Unbekannter Sprachcode. Bei Lernkarten language und targetLanguage als leere Strings angeben."
                }
            }
            val language = if (type.isFlashcards) "" else suppliedLanguage
            val target = if (type.isFlashcards) "" else suppliedTarget
            require(type.acceptsLanguages(language, target)) { "Als Sprachcodes sind en, fr, de und la erlaubt." }
            val array = obj.get("words") as? JSONArray
                ?: throw IllegalArgumentException("Das Feld words muss ein Array sein.")
            require(array.length() in 1..MAX_WORDS) { "Der Import muss 1 bis $MAX_WORDS Karten enthalten." }
            val words = (0 until array.length()).map { index ->
                val row = array.get(index) as? JSONObject
                    ?: throw IllegalArgumentException("Karte " + (index + 1) + " muss ein Objekt sein.")
                try {
                    val term = row.string("term").trim()
                    val translation = row.string("translation").trim()
                    require(term.isNotEmpty() && translation.isNotEmpty()) { "Beide Kartenseiten müssen ausgefüllt sein." }
                    if (type.isFlashcards) require(term.length <= MAX_FLASHCARD_TERM_CHARS &&
                        translation.length <= MAX_FLASHCARD_ANSWER_CHARS) {
                        "Frage oder Antwort ist zu lang. Bitte die KI um kürzere Lernkarten bitten."
                    }
                    Vocabulary(UUID.randomUUID().toString(), "", term, translation,
                        note = row.optionalString("note"),
                        termAlternatives = row.optionalString("termAlternatives"),
                        translationAlternatives = row.optionalString("translationAlternatives"),
                        chapter = row.optionalString("chapter"), tags = row.optionalString("tags"),
                        isFavorite = if (row.has("isFavorite")) {
                            row.get("isFavorite") as? Boolean
                                ?: throw IllegalArgumentException("isFavorite muss true oder false sein.")
                        } else false)
                } catch (error: IllegalArgumentException) {
                    throw IllegalArgumentException("Karte " + (index + 1) + ": " + error.message)
                }
            }
            return SharedDeck(name, language, words, type, target)
        } catch (error: IllegalArgumentException) {
            throw error
        } catch (_: Exception) {
            throw IllegalArgumentException("Ungültiges JSON. Bitte Syntax und Pflichtfelder prüfen.")
        }
    }

    fun requireCompatible(shared: SharedDeck, deck: Deck) {
        require(shared.type == deck.type && shared.language == deck.language && shared.targetLanguage == deck.targetLanguage) {
            "Kartenart oder Sprachen passen nicht zur Zielliste. Importiere das JSON als neue Liste in der Bibliothek."
        }
    }

    private fun JSONObject.string(key: String): String {
        require(has(key) && get(key) is String) { "Das Feld $key muss ein Text sein." }
        return getString(key)
    }
    private fun JSONObject.optionalString(key: String) = if (has(key)) string(key) else ""

    // Android's JSONObject also accepts non-JSON syntax; validate strictly before decoding.
    private fun validateValue(reader: JsonReader, depth: Int) {
        require(depth <= 32) { "Das JSON ist zu tief verschachtelt." }
        when (reader.peek()) {
            JsonToken.BEGIN_OBJECT -> {
                reader.beginObject()
                val names = mutableSetOf<String>()
                while (reader.hasNext()) {
                    require(names.add(reader.nextName())) { "Ein JSON-Feld kommt mehrfach vor." }
                    validateValue(reader, depth + 1)
                }
                reader.endObject()
            }
            JsonToken.BEGIN_ARRAY -> {
                reader.beginArray()
                while (reader.hasNext()) validateValue(reader, depth + 1)
                reader.endArray()
            }
            JsonToken.STRING, JsonToken.NUMBER -> reader.nextString()
            JsonToken.BOOLEAN -> reader.nextBoolean()
            JsonToken.NULL -> reader.nextNull()
            else -> throw IllegalArgumentException("Ungültiges JSON.")
        }
    }
}

data class JsonImportResult(val deckId: String, val imported: Int, val skipped: Int)
