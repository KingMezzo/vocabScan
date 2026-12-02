package de.vocabscan.learn

import de.vocabscan.data.DeckType
import de.vocabscan.data.DeckWithVocabulary
import de.vocabscan.data.ReviewLog
import de.vocabscan.data.StudyProgress
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

data class DailyReviews(val date: LocalDate, val count: Int)
data class DeckLearningStats(
    val id: String,
    val name: String,
    val language: String,
    val due: Int,
    val studied: Int,
    val total: Int,
    val archived: Boolean = false,
    val type: DeckType = DeckType.SPRACHE,
)
data class LearningStats(
    val today: Int,
    val due: Int,
    val streak: Int,
    val totalReviews: Int,
    val studiedWords: Int,
    val totalWords: Int,
    val goodOrEasyPercent: Int?,
    val week: List<DailyReviews>,
    val decks: List<DeckLearningStats>,
)

object LearningStatsCalculator {
    /** Each word contributes once per local calendar day, regardless of direction or retries. */
    fun dailyWordCounts(logs: List<ReviewLog>, zone: ZoneId): Map<LocalDate, Int> = logs
        .map { it.wordId to Instant.ofEpochMilli(it.reviewedAt).atZone(zone).toLocalDate() }
        .distinct().groupingBy { it.second }.eachCount()

    fun calculate(
        decks: List<DeckWithVocabulary>, progress: List<StudyProgress>, logs: List<ReviewLog>,
        now: Long, zone: ZoneId,
    ): LearningStats {
        val today = Instant.ofEpochMilli(now).atZone(zone).toLocalDate()
        val progressByKey = progress.associateBy { it.wordId to it.direction }
        val activeDecks = decks.filterNot { it.deck.isArchived }
        val activeWordIds = activeDecks.flatMap { it.words }.map { it.id }.toSet()
        val activeLogs = logs.filter { it.wordId in activeWordIds }
        val studiedWordIds = progress.filter { it.reviews > 0 }.map { it.wordId }.toSet() + activeLogs.map { it.wordId }
        val deckStats = activeDecks.map { item ->
            DeckLearningStats(
                item.deck.id, item.deck.name, item.deck.language,
                due = item.words.count { word -> StudyDirection.entries.any { direction ->
                    FsrsScheduler.isDue(progressByKey[word.id to direction.ordinal]?.dueAt, now)
                } },
                studied = item.words.count { it.id in studiedWordIds },
                total = item.words.size,
                archived = item.deck.isArchived,
                type = item.deck.type,
            )
        }
        val counts = dailyWordCounts(logs, zone)
        val activeDated = activeLogs.map { it to Instant.ofEpochMilli(it.reviewedAt).atZone(zone).toLocalDate() }
        val activeCounts = dailyWordCounts(activeLogs, zone)
        val week = (6L downTo 0L).map { offset ->
            val date = today.minusDays(offset)
            DailyReviews(date, counts[date] ?: 0)
        }
        val activeDays = activeCounts.keys
        var cursor = if (today in activeDays) today else today.minusDays(1)
        var streak = 0
        while (cursor in activeDays) { streak++; cursor = cursor.minusDays(1) }
        val recent = activeDated.filter { it.second >= today.minusDays(29) }
        val goodPercent = if (recent.isEmpty()) null else
            (100.0 * recent.count { it.first.rating >= ReviewRating.GOOD.grade } / recent.size).toInt()
        return LearningStats(
            today = activeCounts[today] ?: 0,
            due = deckStats.sumOf { it.due },
            streak = streak,
            totalReviews = activeLogs.size,
            studiedWords = deckStats.sumOf { it.studied },
            totalWords = deckStats.sumOf { it.total },
            goodOrEasyPercent = goodPercent,
            week = week,
            decks = deckStats,
        )
    }
}
