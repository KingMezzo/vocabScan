package de.vocabscan.learn

import de.vocabscan.data.Deck
import de.vocabscan.data.DeckWithVocabulary
import de.vocabscan.data.ReviewLog
import de.vocabscan.data.StudyProgress
import de.vocabscan.data.Vocabulary
import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.LocalDate
import java.time.ZoneId

class LearningStatsTest {
    private val zone = ZoneId.of("Europe/Berlin")
    private val day = LocalDate.of(2026, 11, 2)
    private val now = day.atTime(12, 0).atZone(zone).toInstant().toEpochMilli()

    @Test fun countsWordsDueDatesAndRatings() {
        val decks = listOf(DeckWithVocabulary(
            Deck("deck", "Unit 1", "en"),
            listOf(Vocabulary("a", "deck", "apple", "Apfel"), Vocabulary("b", "deck", "book", "Buch")),
        ))
        val progress = listOf(StudyProgress("a", 0, 2.0, 5.0, now, now + 86_400_000, 1, 0))
        val logs = listOf(
            ReviewLog(wordId = "a", direction = 0, rating = 3, reviewedAt = now),
            ReviewLog(wordId = "a", direction = 0, rating = 1, reviewedAt = now - 86_400_000),
        )
        val result = LearningStatsCalculator.calculate(decks, progress, logs, now, zone)
        assertEquals(1, result.today)
        assertEquals(2, result.due)
        assertEquals(2, result.streak)
        assertEquals(2, result.totalReviews)
        assertEquals(1, result.studiedWords)
        assertEquals(2, result.totalWords)
        assertEquals(50, result.goodOrEasyPercent)
        assertEquals(listOf(1, 1), result.week.takeLast(2).map { it.count })
        assertEquals(2, result.decks.single().due)
    }

    @Test fun emptyLearningHistoryHasNoSuccessPercentage() {
        val result = LearningStatsCalculator.calculate(emptyList(), emptyList(), emptyList(), now, zone)
        assertEquals(0, result.today)
        assertEquals(0, result.streak)
        assertEquals(null, result.goodOrEasyPercent)
    }
    @Test fun archivedReviewsOnlyContributeToWeeklyHistory() {
        val active = DeckWithVocabulary(Deck("active", "Aktiv", "en"),
            listOf(Vocabulary("a", "active", "apple", "Apfel")))
        val archived = DeckWithVocabulary(Deck("archive", "Archiv", "en", isArchived = true),
            listOf(Vocabulary("b", "archive", "book", "Buch")))
        val progress = listOf(
            StudyProgress("a", 0, 2.0, 5.0, now, now + 86_400_000, 1, 0),
            StudyProgress("b", 0, 2.0, 5.0, now, now, 1, 0),
        )
        val logs = listOf(
            ReviewLog(wordId = "a", direction = 0, rating = 1, reviewedAt = now),
            ReviewLog(wordId = "b", direction = 0, rating = 4, reviewedAt = now),
            ReviewLog(wordId = "b", direction = 1, rating = 4, reviewedAt = now - 86_400_000),
        )
        val result = LearningStatsCalculator.calculate(listOf(active, archived), progress, logs, now, zone)
        assertEquals(listOf("active"), result.decks.map { it.id })
        assertEquals(1, result.today)
        assertEquals(1, result.due)
        assertEquals(1, result.streak)
        assertEquals(1, result.totalReviews)
        assertEquals(1, result.studiedWords)
        assertEquals(1, result.totalWords)
        assertEquals(0, result.goodOrEasyPercent)
        assertEquals(listOf(1, 2), result.week.takeLast(2).map { it.count })

        val onlyArchived = LearningStatsCalculator.calculate(listOf(archived), progress, logs.drop(1), now, zone)
        assertEquals(emptyList<DeckLearningStats>(), onlyArchived.decks)
        assertEquals(0, onlyArchived.today)
        assertEquals(0, onlyArchived.due)
        assertEquals(0, onlyArchived.streak)
        assertEquals(0, onlyArchived.totalReviews)
        assertEquals(0, onlyArchived.studiedWords)
        assertEquals(0, onlyArchived.totalWords)
        assertEquals(null, onlyArchived.goodOrEasyPercent)
        assertEquals(listOf(1, 1), onlyArchived.week.takeLast(2).map { it.count })
    }

    @Test fun eitherDirectionCountsAsLearnedAndBothDirectionsCountOnce() {
        val deck = DeckWithVocabulary(Deck("deck", "Wörter", "en"),
            listOf(Vocabulary("a", "deck", "apple", "Apfel"), Vocabulary("b", "deck", "book", "Buch")))
        val progress = listOf(
            StudyProgress("a", 0, 2.0, 5.0, now, now + 86_400_000, 1, 0),
            StudyProgress("a", 1, 2.0, 5.0, now, now + 86_400_000, 1, 0),
            StudyProgress("b", 1, 2.0, 5.0, now, now + 86_400_000, 1, 0),
        )
        val logs = listOf(
            ReviewLog(wordId = "a", direction = 0, rating = 1, reviewedAt = now),
            ReviewLog(wordId = "a", direction = 1, rating = 3, reviewedAt = now + 1000),
            ReviewLog(wordId = "a", direction = 0, rating = 3, reviewedAt = now + 2000),
            ReviewLog(wordId = "b", direction = 1, rating = 3, reviewedAt = now),
            ReviewLog(wordId = "a", direction = 1, rating = 3, reviewedAt = now - 86_400_000),
        )
        val result = LearningStatsCalculator.calculate(listOf(deck), progress, logs, now, zone)
        assertEquals(2, result.studiedWords)
        assertEquals(2, result.totalWords)
        assertEquals(2, result.decks.single().studied)
        assertEquals(1, result.due) // b still has a new forward direction.
        assertEquals(2, result.today)
        assertEquals(listOf(1, 2), result.week.takeLast(2).map { it.count })
        assertEquals(5, result.totalReviews) // Ratings remain a full history of actual answers.
        assertEquals(80, result.goodOrEasyPercent)
    }

    @Test fun dailyCountsUseLocalMidnightAndIncludeEachWordAgainOnTheNextDay() {
        val midnight = day.atStartOfDay(zone).toInstant().toEpochMilli()
        val logs = listOf(
            ReviewLog(wordId = "a", direction = 0, rating = 3, reviewedAt = midnight - 1),
            ReviewLog(wordId = "a", direction = 1, rating = 3, reviewedAt = midnight),
            ReviewLog(wordId = "a", direction = 0, rating = 3, reviewedAt = midnight + 1000),
        )
        assertEquals(mapOf(day.minusDays(1) to 1, day to 1), LearningStatsCalculator.dailyWordCounts(logs, zone))
    }

    @Test fun learnedCountUsesSavedProgressEvenWithoutLogs() {
        val deck = DeckWithVocabulary(Deck("deck", "Wörter", "en"), listOf(Vocabulary("a", "deck", "apple", "Apfel")))
        for (direction in 0..1) {
            val progress = listOf(StudyProgress("a", direction, 2.0, 5.0, now, now + 86_400_000, 1, 0))
            val result = LearningStatsCalculator.calculate(listOf(deck), progress, emptyList(), now, zone)
            assertEquals(1, result.studiedWords)
            assertEquals(1, result.totalWords)
        }
    }

}
