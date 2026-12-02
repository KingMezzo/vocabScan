package de.vocabscan.ui

import androidx.compose.animation.Crossfade
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.automirrored.outlined.Label
import androidx.compose.material.icons.automirrored.outlined.Subject
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import de.vocabscan.data.*
import de.vocabscan.learn.*
import de.vocabscan.ui.components.illustration

@Composable
fun ChoiceDropdown(label: String, value: String, choices: List<String>, onSelect: (Int) -> Unit) {
    var expanded by remember { mutableStateOf(false) }
    Column {
        Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Box {
            OutlinedButton(onClick = { expanded = true }, modifier = Modifier.fillMaxWidth()) {
                Text(value, modifier = Modifier.weight(1f))
                Icon(Icons.Outlined.ExpandMore, null)
            }
            DropdownMenu(expanded = expanded, onDismissRequest = { expanded = false },
                modifier = Modifier.heightIn(max = 320.dp)) {
                choices.forEachIndexed { index, text ->
                    DropdownMenuItem(text = { Text(text) }, onClick = { expanded = false; onSelect(index) })
                }
            }
        }
    }
}

private data class ScanChoice(val id: String?, val title: String, val count: Int)

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun StudySetupSheet(data: StudyData, initial: StudyOptions, onDismiss: () -> Unit,
    onStart: (StudyOptions, StudyMode) -> Unit) {
    var deckId by rememberSaveable { mutableStateOf(initial.deckId) }
    var direction by rememberSaveable { mutableStateOf(initial.direction) }
    var filter by rememberSaveable { mutableStateOf(initial.filter) }
    var chapter by rememberSaveable { mutableStateOf(initial.chapter) }
    var tag by rememberSaveable { mutableStateOf(initial.tag) }
    var limit by rememberSaveable { mutableIntStateOf(initial.limit) }
    var favoritesOnly by rememberSaveable { mutableStateOf(initial.favoritesOnly) }
    var selectedScans by rememberSaveable { mutableStateOf(initial.scanGroupIds?.toList()) }
    var mode by rememberSaveable { mutableStateOf(StudyMode.CARDS) }
    val scopedDecks = data.decks.filter { deckId == null || it.deck.id == deckId }
    val flashcardsOnly = scopedDecks.isNotEmpty() && scopedDecks.all { it.deck.isFlashcards }
    val containsFlashcards = scopedDecks.any { it.deck.isFlashcards }
    val vocabularyOnly = scopedDecks.isNotEmpty() && !containsFlashcards
    val noun = if (vocabularyOnly) "Vokabeln" else "Karten"
    val options = StudyOptions(deckId = deckId, direction = direction, filter = filter, chapter = chapter,
        tag = tag, limit = limit, favoritesOnly = favoritesOnly, scanGroupIds = selectedScans?.toSet())
    val scoped = scopedDecks.flatMap { it.words }
    val scanGroups = orderedScanGroupIds(scoped)
    val scans = scanGroups.mapIndexed { index, id -> ScanChoice(id, "Scan ${index + 1}", scoped.count { it.scanGroupId == id }) } +
        listOfNotNull(scoped.count { it.scanGroupId == null }.takeIf { it > 0 }?.let { ScanChoice(null, "Ohne Scan", it) })
    val hasScanChoices = deckId != null && scanGroups.isNotEmpty()
    val allScansSelected = selectedScans == null || scans.all { it.id in selectedScans.orEmpty() }
    val chapters = scoped.map { it.chapter }.filter { it.isNotBlank() }.distinct().sorted()
    val tags = scoped.flatMap { wordTags(it.tags) }.distinct().sorted()
    val candidates = StudyPlanner.candidates(data, options, System.currentTimeMillis())
    val matchingCount = candidates.map { it.word.id }.distinct().size
    val round = StudyPlanner.forRound(candidates, limit)
    val roundCount = round.map { it.word.id }.distinct().size
    val pairs = scopedDecks.map { it.deck }.distinctBy { Triple(it.type, it.language, it.targetLanguage) }
    val effectiveMode = if (flashcardsOnly) StudyMode.CARDS else mode
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)) {
        Column(Modifier.fillMaxWidth().verticalScroll(rememberScrollState())
            .padding(start = 24.dp, end = 24.dp, bottom = 32.dp), verticalArrangement = Arrangement.spacedBy(24.dp)) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text("Deine Lernrunde", style = MaterialTheme.typography.headlineSmall)
                Text("Stelle deine Runde so zusammen, wie du lernen möchtest.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            ChoiceDropdown("Liste", data.decks.firstOrNull { it.deck.id == deckId }?.deck?.name ?: "Alle Listen",
                listOf("Alle Listen") + data.decks.map { "${it.deck.name} · ${it.deck.subjectLabel}" }) { index ->
                deckId = if (index == 0) null else data.decks[index - 1].deck.id
                direction = if (deckId == null || data.decks[index - 1].deck.isFlashcards) DirectionChoice.MIXED else DirectionChoice.FOREIGN_TO_GERMAN
                if (deckId == null && limit == 0) limit = 20
                chapter = null; tag = null; selectedScans = null
            }
            StudyDirectionChoice(pairs.singleOrNull(), flashcardsOnly, direction, onChange = { direction = it })
            if (hasScanChoices) Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                FlowRow(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween,
                    verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("Import-Scans", style = MaterialTheme.typography.titleMedium, modifier = Modifier.align(Alignment.CenterVertically))
                    TextButton(onClick = {
                        selectedScans = if (allScansSelected) emptyList() else null
                    }) { Text(if (allScansSelected) "Auswahl leeren" else "Alle wählen") }
                }
                Text("Mehrere Scans kombinieren", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                BoxWithConstraints(Modifier.fillMaxWidth()) {
                    val fontScale = LocalDensity.current.fontScale
                    val columns = (maxWidth / (104.dp * fontScale.coerceAtLeast(1f))).toInt().coerceIn(1, 3)
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        scans.chunked(columns).forEach { row ->
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                row.forEach { scan ->
                                    StudyOptionTile(scan.title, scanCountLabel(scan.count, vocabularyOnly), Icons.Outlined.DocumentScanner,
                                        selected = selectedScans == null || scan.id in selectedScans.orEmpty(), multiple = true,
                                        modifier = Modifier.weight(1f), onClick = {
                                            val current = selectedScans ?: scans.map { it.id }
                                            selectedScans = if (scan.id in current) current - scan.id else current + scan.id
                                        })
                                }
                                repeat(columns - row.size) { Spacer(Modifier.weight(1f)) }
                            }
                        }
                    }
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Welche $noun?", style = MaterialTheme.typography.titleMedium)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    StudyFilter.entries.forEach { option ->
                        FilterChip(selected = filter == option, onClick = { filter = option }, label = { Text(option.label) })
                    }
                }
                FilterChip(selected = favoritesOnly, onClick = { favoritesOnly = !favoritesOnly },
                    label = { Text("Nur Favoriten") }, leadingIcon = { Icon(Icons.Outlined.StarOutline, null) })
                Text(when (filter) {
                    StudyFilter.DUE -> "Neue Karten und Karten, deren Wiederholung ansteht."
                    StudyFilter.WEAK -> "Bereits geübte Karten, die sich noch nicht gut gefestigt haben."
                    StudyFilter.NEW -> "Kartenseiten, die du noch nie geübt hast."
                    StudyFilter.ALL -> "Alle passenden Karten. Eine Bewertung aktualisiert ihren nächsten Termin."
                }, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                if (chapters.isNotEmpty()) ChoiceDropdown("Kapitel", chapter ?: "Alle Kapitel", listOf("Alle Kapitel") + chapters) {
                    chapter = if (it == 0) null else chapters[it - 1]
                }
                if (tags.isNotEmpty()) ChoiceDropdown("Tag", tag ?: "Alle Tags", listOf("Alle Tags") + tags) {
                    tag = if (it == 0) null else tags[it - 1]
                }
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Anzahl $noun", style = MaterialTheme.typography.titleMedium)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(10, 20, 40).forEach { amount ->
                        FilterChip(selected = limit == amount, onClick = { limit = amount }, label = { Text("$amount") })
                    }
                    if (deckId != null) FilterChip(selected = limit == 0, onClick = { limit = 0 }, label = { Text("Alle") })
                }
                Text("So viele verschiedene $noun möchtest du in dieser Runde üben.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Lernmodus", style = MaterialTheme.typography.titleMedium)
                Row(Modifier.selectableGroup(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    StudyOptionTile("Karteikarten", "Aufdecken und bewerten", Icons.Outlined.Style,
                        selected = effectiveMode == StudyMode.CARDS, modifier = Modifier.weight(1f), onClick = { mode = StudyMode.CARDS })
                    StudyOptionTile("Eingeben", if (flashcardsOnly) "Für Sprachlisten" else "Antwort selbst schreiben", Icons.Outlined.Keyboard,
                        selected = effectiveMode == StudyMode.INPUT, enabled = !flashcardsOnly,
                        modifier = Modifier.weight(1f), onClick = { mode = StudyMode.INPUT })
                }
                if (flashcardsOnly) Text("Lernkarten deckst du auf und bewertest sie mit „Gewusst“ oder „Nicht gewusst“.",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                else if (containsFlashcards && mode == StudyMode.INPUT) Text("Lernkarten werden aufgedeckt und selbst bewertet. Die Eingabe gilt für Sprachlisten.",
                    style = MaterialTheme.typography.bodySmall)
            }
            Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)) {
                Column(Modifier.fillMaxWidth().animateContentSize().padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(if (roundCount == 0) "Keine passenden $noun" else "$roundCount von ${scanCountLabel(matchingCount, vocabularyOnly)} in dieser Runde",
                        style = MaterialTheme.typography.titleMedium)
                    Text(if (roundCount == 0) { if (hasScanChoices) "Wähle einen Scan oder ändere deine Filter." else "Ändere deine Filter oder füge neue Karten hinzu." }
                        else if (direction == DirectionChoice.MIXED) "${round.size} Abfragen · jede Karte in den passenden Richtungen."
                        else "${round.size} Abfragen · eine Richtung pro Karte.", style = MaterialTheme.typography.bodySmall)
                    Button(onClick = { onStart(options, effectiveMode) }, enabled = roundCount > 0,
                        modifier = Modifier.fillMaxWidth()) { Text("Lernrunde starten") }
                }
            }
        }
    }
}

private fun scanCountLabel(count: Int, vocabulary: Boolean) = "$count " +
    if (vocabulary) { if (count == 1) "Vokabel" else "Vokabeln" } else { if (count == 1) "Karte" else "Karten" }

@Composable
private fun StudyDirectionChoice(deck: Deck?, flashcardsOnly: Boolean, direction: DirectionChoice, onChange: (DirectionChoice) -> Unit) {
    val reverse = direction == DirectionChoice.GERMAN_TO_FOREIGN
    val mixed = direction == DirectionChoice.MIXED
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("Lernrichtung", style = MaterialTheme.typography.titleMedium)
        OutlinedCard {
            Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Crossfade(targetState = reverse, modifier = Modifier.weight(1f), label = "Fragesprache") {
                    StudyDirectionSide(deck, flashcardsOnly, back = it, caption = "Frage")
                }
                FilledTonalIconButton(onClick = {
                    onChange(if (reverse) DirectionChoice.FOREIGN_TO_GERMAN else DirectionChoice.GERMAN_TO_FOREIGN)
                }, modifier = Modifier.size(48.dp).semantics {
                    stateDescription = if (mixed) "Beide Richtungen gemischt" else deck?.directionLabel(reverse)
                        ?: if (reverse) "Rückseite zu Vorderseite" else "Vorderseite zu Rückseite"
                }) { Icon(Icons.AutoMirrored.Outlined.ArrowForward, "Lernrichtung wechseln") }
                Crossfade(targetState = reverse, modifier = Modifier.weight(1f), label = "Antwortsprache") {
                    StudyDirectionSide(deck, flashcardsOnly, back = !it, caption = "Antwort")
                }
            }
        }
        FilterChip(selected = mixed, onClick = {
            onChange(if (mixed) DirectionChoice.FOREIGN_TO_GERMAN else DirectionChoice.MIXED)
        }, label = { Text("Beide Richtungen gemischt") }, leadingIcon = { Icon(Icons.Outlined.Shuffle, null) })
    }
}

@Composable
private fun StudyDirectionSide(deck: Deck?, flashcardsOnly: Boolean, back: Boolean, caption: String) {
    val language = deck?.takeUnless { it.isFlashcards }?.let { StudyLanguage.fromCode(if (back) it.targetLanguage else it.language) }
    val label = when {
        flashcardsOnly -> if (back) "Erklärung" else "Begriff"
        language != null && deck.language == deck.targetLanguage -> if (back) "Erklärung / Synonym" else "Begriff"
        language != null -> language.label
        else -> if (back) "Rückseite" else "Vorderseite"
    }
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        if (language != null) Image(painterResource(language.illustration), contentDescription = language.label,
            modifier = Modifier.size(48.dp, 32.dp))
        else Icon(if (back) Icons.AutoMirrored.Outlined.Subject else Icons.AutoMirrored.Outlined.Label, null, modifier = Modifier.size(32.dp),
            tint = MaterialTheme.colorScheme.primary)
        Text(label, style = MaterialTheme.typography.titleSmall, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
        Text(caption, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun StudyOptionTile(title: String, subtitle: String, icon: ImageVector, selected: Boolean,
    modifier: Modifier = Modifier, multiple: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) {
    val interaction = if (multiple) Modifier.toggleable(value = selected, enabled = enabled, role = Role.Checkbox, onValueChange = { onClick() })
        else Modifier.selectable(selected = selected, enabled = enabled, role = Role.RadioButton, onClick = onClick)
    Surface(modifier = modifier, shape = MaterialTheme.shapes.medium,
        color = if (selected) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceContainerLow,
        contentColor = if (enabled) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurface.copy(alpha = 0.38f),
        border = BorderStroke(1.dp, if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant)) {
        Column(interaction.heightIn(min = 112.dp).padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Icon(icon, null, Modifier.size(24.dp))
                Spacer(Modifier.weight(1f))
                if (multiple) Checkbox(selected, null, enabled = enabled, modifier = Modifier.size(24.dp))
                else RadioButton(selected, null, enabled = enabled, modifier = Modifier.size(24.dp))
            }
            Text(title, style = MaterialTheme.typography.titleSmall)
            Text(subtitle, style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable private fun StudySetupPreview(theme: ThemeMode, flashcards: Boolean = false) = VocabTheme(theme) {
    val deck = if (flashcards) Deck("d", "Recht", "", type = DeckType.LERNKARTEN) else Deck("d", "Englisch", "en")
    val words = (1..4).map { Vocabulary("w$it", "d", "Begriff $it", "Erklärung $it", createdAt = it.toLong(), scanGroupId = "scan-$it") }
    StudySetupSheet(StudyData(listOf(DeckWithVocabulary(deck, words)), emptyList()),
        StudyOptions(deckId = deck.id, direction = DirectionChoice.FOREIGN_TO_GERMAN), {}, { _, _ -> })
}
@Preview(name = "Lernrunde · Hell", showBackground = true)
@Composable private fun StudySetupLightPreview() = StudySetupPreview(ThemeMode.LIGHT)
@Preview(name = "Lernrunde · Dunkel", showBackground = true)
@Composable private fun StudySetupDarkPreview() = StudySetupPreview(ThemeMode.DARK)
@Preview(name = "Lernkartenrunde", showBackground = true)
@Composable private fun FlashcardSetupPreview() = StudySetupPreview(ThemeMode.LIGHT, true)
