package de.vocabscan.data

import android.content.Context
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import kotlinx.coroutines.test.runTest
import org.json.JSONArray
import org.json.JSONObject
import org.junit.*
import org.junit.Assert.*
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class JsonImportRepositoryTest {
    private lateinit var database: VocabDatabase
    private lateinit var repository: VocabRepository

    @Before fun setup() {
        database = Room.inMemoryDatabaseBuilder(ApplicationProvider.getApplicationContext<Context>(), VocabDatabase::class.java).build()
        repository = VocabRepository(database)
    }
    @After fun close() = database.close()

    private fun json(type: DeckType = DeckType.SPRACHE, source: String = "fr", target: String = "la"): JSONObject =
        JSONObject().put("format", "vocabscan").put("version", 1).put("name", "Import")
            .put("type", type.name).put("language", source).put("targetLanguage", target)
            .put("words", JSONArray().put(JSONObject().put("term", "pomme").put("translation", "malum")
                .put("note", "Note\n**Markdown**").put("tags", "Obst").put("chapter", "1")))

    @Test fun createsListInFolderAndDeduplicatesWithinBatchAndAgainstExistingWords() = runTest {
        val folder = repository.createFolder("Prüfung")
        val data = json()
        data.getJSONArray("words").put(data.getJSONArray("words").getJSONObject(0))
        val result = repository.importJson(data.toString(), folderId = folder)
        assertEquals(1, result.imported)
        assertEquals(1, result.skipped)
        val deck = database.vocabDao().deckById(result.deckId)!!
        assertEquals(folder, deck.folderId)
        assertEquals("fr", deck.language)
        assertEquals("la", deck.targetLanguage)
        assertEquals("Note\n**Markdown**", database.vocabDao().wordsForDeck(deck.id).single().note)
        val word = database.vocabDao().wordsForDeck(deck.id).single()
        val again = repository.importJson(data.toString(), targetDeckId = deck.id)
        assertEquals(0, again.imported)
        assertEquals(2, again.skipped)
        assertEquals(word, database.vocabDao().wordsForDeck(deck.id).single())
        assertTrue(repository.fullSnapshot().progress.isEmpty())
    }

    @Test fun flashcardsKeepMultilineAnswersAndMatchingLanguagePairsCanBeEqual() = runTest {
        val cards = repository.importJson(json(DeckType.LERNKARTEN, "de", "").toString())
        val imported = database.vocabDao().deckById(cards.deckId)!!
        assertEquals(DeckType.LERNKARTEN, imported.type)
        assertEquals("", imported.language)
        assertEquals("", imported.targetLanguage)
        assertEquals(0, repository.importJson(json(DeckType.LERNKARTEN, "de", "").toString(), targetDeckId = cards.deckId).imported)
        val same = repository.importJson(json(source = "la", target = "la").toString())
        assertEquals("la", database.vocabDao().deckById(same.deckId)!!.targetLanguage)
    }

    @Test fun malformedBatchesAndMismatchedTargetsNeverWritePartially() = runTest {
        val id = repository.createDeck("English", StudyLanguage.ENGLISH)
        val malformed = json()
        malformed.getJSONArray("words").put(JSONObject().put("term", "bad"))
        try { repository.importJson(malformed.toString()); fail("Malformed batch accepted") }
        catch (_: IllegalArgumentException) { }
        try { repository.importJson(json().toString(), targetDeckId = id); fail("Mismatched target accepted") }
        catch (_: IllegalArgumentException) { }
        val cards = repository.createDeck("Cards", StudyLanguage.ENGLISH, type = DeckType.LERNKARTEN)
        try { repository.importJson(json().toString(), targetDeckId = cards); fail("Mismatched type accepted") }
        catch (_: IllegalArgumentException) { }
        try { repository.importJson(json().toString(), targetDeckId = "deleted"); fail("Deleted target accepted") }
        catch (_: IllegalStateException) { }
        assertEquals(2, database.vocabDao().allDecks().size)
        assertTrue(repository.fullSnapshot().words.isEmpty())
    }
}
