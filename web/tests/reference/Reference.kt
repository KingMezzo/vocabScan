// Run with the unmodified Android FsrsScheduler.kt and AnswerChecker.kt.
// Regeneration instructions are in docs/testing.md.
import de.vocabscan.learn.*
fun memory(m: MemoryState?) = if(m == null) "null" else """{"stability":${m.stability},"difficulty":${m.difficulty},"lastReviewedAt":${m.lastReviewedAt},"reviews":${m.reviews},"lapses":${m.lapses}}"""
fun main() {
    val now=1_700_000_000_000L
    val rows=mutableListOf<String>()
    val states=listOf<MemoryState?>(null,MemoryState(2.3065,5.28243442224875,now,1,0),MemoryState(0.001,-5.0,now,10,5),MemoryState(50000.0,15.0,now,99,10),MemoryState(7.0,7.0,now,5,0))
    for(state in states) for(delta in listOf(-1L,0L,60000L,86_399_999L,86_400_000L,3*86_400_000L,365*86_400_000L)) for(rating in ReviewRating.entries) {
        val result=FsrsScheduler.review(state,rating,now+delta)
        rows += """{"previous":${memory(state)},"rating":${rating.grade},"now":${now+delta},"expected":${memory(result.memory).dropLast(1)},"dueAt":${result.dueAt}}}"""
    }
    println("["+rows.joinToString(",")+"]")
}
