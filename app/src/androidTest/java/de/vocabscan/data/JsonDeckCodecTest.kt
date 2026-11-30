package de.vocabscan.data

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.io.StringReader

@RunWith(AndroidJUnit4::class)
class JsonDeckCodecTest {
    private fun sample() = JSONObject().put("format", "vocabscan").put("version", 1)
        .put("name", " Unit 1 ").put("type", "SPRACHE").put("language", "en").put("targetLanguage", "fr")
        .put("words", JSONArray().put(JSONObject().put("term", " apple ").put("translation", " pomme ")
            .put("note", "Notiz\nZeile 2").put("chapter", "1").put("tags", "Obst, Essen")
            .put("termAlternatives", "fruit").put("translationAlternatives", "une pomme").put("isFavorite", true)))

    @Test fun importsMetadataAndAcceptsBomFencesAndCompatibleExtensions() {
        val json = sample().put("futureOptionalField", JSONObject().put("enabled", true)).toString()
        val fence = "\u0060".repeat(3)
        val deck = JsonDeckCodec.decode("\uFEFF" + fence + "json\n" + json + "\n" + fence)
        assertEquals("Unit 1", deck.name)
        assertEquals("fr", deck.targetLanguage)
        val word = deck.words.single()
        assertEquals("apple", word.term)
        assertEquals("pomme", word.translation)
        assertEquals("Notiz\nZeile 2", word.note)
        assertEquals("1", word.chapter)
        assertEquals("Obst, Essen", word.tags)
        assertEquals("fruit", word.termAlternatives)
        assertEquals("une pomme", word.translationAlternatives)
        assertTrue(word.isFavorite)
        assertNull(word.scanSource)
        assertEquals("", word.deckId)
    }

    @Test fun allPromptExamplesAreAcceptedByTheRealDecoder() {
        DeckType.entries.forEach { type ->
            StudyLanguage.entries.forEach { source ->
                StudyLanguage.entries.forEach { target ->
                    for (inChat in listOf(true, false)) for (detail in FlashcardDetail.entries) {
                        val prompt = AiImportPrompt.create(type, source, target, inChat, FlashcardPromptOptions(60, detail))
                        val fence = "\u0060".repeat(3)
                        val start = prompt.indexOf(fence + "json")
                        val end = prompt.indexOf(fence, start + fence.length) + fence.length
                        val copiedBlock = prompt.substring(start, end)
                        val decoded = JsonDeckCodec.decode(copiedBlock)
                        val copiedCodeOnly = copiedBlock.lines().drop(1).dropLast(1).joinToString("\n")
                        assertEquals(decoded.words.single().term, JsonDeckCodec.decode(copiedCodeOnly).words.single().term)
                        assertEquals(type, decoded.type)
                        assertEquals(if (type.isFlashcards) "" else source.code, decoded.language)
                        assertEquals(if (type.isFlashcards) "" else target.code, decoded.targetLanguage)
                    }
                }
            }
        }
    }

    @Test fun flashcardTextLimitsAcceptBoundariesAndRejectOversizeAnswersWithoutChangingVocabularyImports() {
        fun card(front: Int, back: Int) = sample().put("type", "LERNKARTEN").put("language", "").put("targetLanguage", "")
            .put("words", JSONArray().put(JSONObject().put("term", "F".repeat(front)).put("translation", "A".repeat(back))))
        val accepted = JsonDeckCodec.decode(card(200, 1000).toString())
        assertEquals(1000, accepted.words.single().translation.length)
        assertTrue(runCatching { JsonDeckCodec.decode(card(201, 1000).toString()) }.isFailure)
        assertTrue(runCatching { JsonDeckCodec.decode(card(200, 1001).toString()) }.isFailure)
        val vocabulary = sample().put("words", JSONArray().put(
            JSONObject().put("term", "word").put("translation", "A".repeat(1001))))
        assertEquals(1001, JsonDeckCodec.decode(vocabulary.toString()).words.single().translation.length)
    }

    @Test fun flashcardsNormalizeKnownContentLanguagesButLanguageDecksKeepTheirPair() {
        val codes = listOf("", "de", "en", "fr", "la")
        for (source in codes) for (target in codes) {
            val obj = sample().put("type", "LERNKARTEN").put("language", source).put("targetLanguage", target)
            val decoded = JsonDeckCodec.decode(obj.toString())
            assertEquals("", decoded.language)
            assertEquals("", decoded.targetLanguage)
            assertEquals("apple", decoded.words.single().term)
            assertEquals("pomme", decoded.words.single().translation)
        }
        assertEquals("en", JsonDeckCodec.decode(sample().toString()).language)
        assertEquals("fr", JsonDeckCodec.decode(sample().toString()).targetLanguage)
        for (field in listOf("language", "targetLanguage")) {
            assertTrue(runCatching { JsonDeckCodec.decode(sample().put("type", "LERNKARTEN").put(field, "xx").toString()) }.isFailure)
            assertTrue(runCatching { JsonDeckCodec.decode(sample().put("type", "LERNKARTEN").put(field, JSONObject.NULL).toString()) }.isFailure)
        }
    }

    @Test fun rejectsWrongTypesMissingFieldsFutureVersionsAndInvalidCards() {
        val cases = listOf(
            sample().put("format", "other"), sample().put("version", 2), sample().put("version", "1"),
            sample().put("name", " "), sample().put("language", "xx"), sample().put("targetLanguage", "xx"),
            sample().put("type", "OTHER"), sample().put("type", "LERNKARTEN").put("language", "xx"),
            sample().put("words", JSONArray()), sample().put("words", JSONObject()),
            sample().apply { remove("targetLanguage") },
            sample().apply { getJSONArray("words").getJSONObject(0).put("term", 123) },
            sample().apply { getJSONArray("words").getJSONObject(0).put("translation", " ") },
            sample().apply { getJSONArray("words").getJSONObject(0).put("note", JSONObject.NULL) },
            sample().apply { getJSONArray("words").getJSONObject(0).put("tags", JSONArray()) },
            sample().apply { getJSONArray("words").getJSONObject(0).put("isFavorite", "true") },
        )
        cases.forEach { assertTrue(it.toString(), runCatching { JsonDeckCodec.decode(it.toString()) }.isFailure) }
    }

    @Test fun rejectsNonJsonSyntaxTrailingContentAndDuplicateFields() {
        val json = sample().toString()
        listOf(json + " trailing", json + json, json.replace("\"format\"", "format"),
            json.replace("\"version\":1", "\"version\":1,\"version\":1"),
            json.replace("\"format\"", "'format'"), json.dropLast(1) + ",}",
            "Here is your JSON:\n" + json, "[1,2]", "{}").forEach {
            assertTrue(it, runCatching { JsonDeckCodec.decode(it) }.isFailure)
        }
    }

    @Test fun enforcesCardByteAndNestingLimits() {
        val boundary = sample().put("words", JSONArray().apply {
            repeat(300) { put(JSONObject().put("term", "a").put("translation", "b")) }
        })
        assertEquals(300, JsonDeckCodec.decode(boundary.toString()).words.size)
        val many = sample().put("words", JSONArray().apply {
            repeat(JsonDeckCodec.MAX_WORDS + 1) { put(JSONObject().put("term", "a").put("translation", "b")) }
        })
        assertTrue(runCatching { JsonDeckCodec.decode(many.toString()) }.isFailure)
        val unicode = "ä".repeat(JsonDeckCodec.MAX_BYTES / 2 + 1)
        assertTrue(runCatching { JsonDeckCodec.readText(StringReader(unicode)) }.isFailure)
        assertTrue(runCatching { JsonDeckCodec.readText(StringReader("x".repeat(JsonDeckCodec.MAX_BYTES + 1))) }.isFailure)
        val nested = "{\"extra\":" + "[".repeat(34) + "0" + "]".repeat(34) + "}"
        assertTrue(runCatching { JsonDeckCodec.decode(nested) }.isFailure)
    }

    @Test fun acceptsSharedTextAndContentUriButRejectsOtherPayloads() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val json = sample().toString()
        val textIntent = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, json)
        assertEquals(json, JsonShare.read(context, textIntent))
        val file = File(context.cacheDir, "shared/shared-json-test.json").apply { parentFile!!.mkdirs(); writeText(json) }
        try {
            val uri = FileProvider.getUriForFile(context, context.packageName + ".fileprovider", file)
            val intent = Intent(Intent.ACTION_SEND).setType("application/json").putExtra(Intent.EXTRA_STREAM, uri)
            assertEquals(json, JsonShare.read(context, intent))
            intent.putExtra(Intent.EXTRA_STREAM, Uri.fromFile(file))
            assertTrue(runCatching { JsonShare.read(context, intent) }.isFailure)
        } finally { file.delete() }
        assertTrue(runCatching { JsonShare.read(context, Intent(Intent.ACTION_SEND).setType("text/plain")) }.isFailure)
        assertTrue(runCatching { JsonShare.read(context, textIntent.setType("image/png")) }.isFailure)
    }
}
