package de.vocabscan.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.net.Uri
import kotlin.math.roundToInt
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.tween
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import de.vocabscan.data.*
import de.vocabscan.ui.components.StudyLanguageField
import de.vocabscan.ui.components.ImportFlowOverview
import de.vocabscan.ui.components.AppScreenTitle

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun JsonImportDialog(
    draft: JsonImportDraft, busy: Boolean, onDismiss: () -> Unit,
    onTextChange: (String) -> Unit, onReadFile: (Uri) -> Unit, onImport: () -> Unit,
    previewInput: Boolean = false, previewStep: Int? = null,
) {
    var step by rememberSaveable(draft.token) {
        mutableIntStateOf(previewStep ?: if (previewInput || draft.fromShare || draft.text.isNotBlank()) 2 else 0)
    }
    var materialsInChat by rememberSaveable(draft.token) { mutableStateOf<Boolean?>(null) }
    var copied by rememberSaveable(draft.token) { mutableStateOf(false) }
    var type by rememberSaveable(draft.token) { mutableStateOf(draft.target?.type ?: DeckType.SPRACHE) }
    var source by rememberSaveable(draft.token) {
        mutableStateOf(StudyLanguage.fromCode(draft.target?.language ?: "en"))
    }
    var target by rememberSaveable(draft.token) {
        mutableStateOf(StudyLanguage.fromCode(draft.target?.targetLanguage ?: "de"))
    }
    var approximateCount by rememberSaveable(draft.token) { mutableIntStateOf(20) }
    var detail by rememberSaveable(draft.token) { mutableStateOf(FlashcardDetail.SHORT_SENTENCES) }
    var showPrompt by rememberSaveable(draft.token) { mutableStateOf(false) }
    var notice by remember { mutableStateOf<String?>(null) }
    val context = LocalContext.current
    val clipboard = remember(context) { context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager }
    val prompt = remember(type, source, target, materialsInChat, approximateCount, detail) {
        AiImportPrompt.create(type, source, target, materialsInChat == true, FlashcardPromptOptions(approximateCount, detail))
    }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) { notice = null; onReadFile(uri) }
    }
    val locked = busy || draft.loading
    fun back() { if (step > 0) step-- else onDismiss() }
    fun pasteAnswer() {
        val clip = clipboard.primaryClip
        val text = if (clip != null && clip.itemCount > 0) clip.getItemAt(0).text?.toString() else null
        if (text.isNullOrBlank()) notice = "Die Zwischenablage enthält keinen Text."
        else { notice = null; onTextChange(text) }
    }

    Dialog(onDismissRequest = { if (!busy) onDismiss() },
        properties = DialogProperties(usePlatformDefaultWidth = false, dismissOnBackPress = false)) {
        BackHandler { if (!busy) back() }
        Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            Scaffold(
                modifier = Modifier.imePadding(),
                topBar = { TopAppBar(
                    title = { AppScreenTitle(when (step) { 0 -> if (draft.target == null) "Lernmaterialien importieren"
                        else if (type.isFlashcards) "Lernkarten aus Materialien" else "Vokabeln aus Materialien"
                        1 -> if (type.isFlashcards) "Lernkarten vorbereiten" else "Vokabeln vorbereiten"; else -> "KI-Antwort einfügen" }) },
                    navigationIcon = { IconButton(onClick = { back() }, enabled = !busy) {
                        Icon(Icons.AutoMirrored.Outlined.ArrowBack, "Zurück")
                    } },
                    actions = { IconButton(onClick = onDismiss, enabled = !busy) {
                        Icon(Icons.Outlined.Close, "Import schließen")
                    } },
                ) },
                bottomBar = {
                    Surface(shadowElevation = 2.dp) {
                        Box(Modifier.fillMaxWidth().navigationBarsPadding().padding(16.dp),
                            contentAlignment = Alignment.Center) {
                            Column(Modifier.widthIn(max = 760.dp).fillMaxWidth(),
                                horizontalAlignment = Alignment.CenterHorizontally) {
                                Button(
                                    onClick = {
                                        when (step) {
                                            0 -> step = 1
                                            1 -> {
                                                clipboard.setPrimaryClip(ClipData.newPlainText("VocabScan Anweisung", prompt))
                                                copied = true
                                                notice = null
                                                step = 2
                                            }
                                            else -> if (draft.shared != null) onImport() else pasteAnswer()
                                        }
                                    },
                                    enabled = !locked && (step != 0 || materialsInChat != null),
                                    modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
                                ) { Text(when (step) {
                                    0 -> "Weiter"
                                    1 -> "Prompt kopieren"
                                    else -> if (draft.shared == null) "Antwort aus Zwischenablage einfügen"
                                        else if (draft.shared.type.isFlashcards) "Lernkarten importieren" else "Vokabeln importieren"
                                }) }
                                if (step < 2) TextButton(onClick = { step = 2; copied = false }, enabled = !busy) {
                                    Text("KI-Antwort bereits vorhanden")
                                }
                            }
                        }
                    }
                },
            ) { padding ->
                AnimatedContent(targetState = step, label = "Import-Schritt",
                    modifier = Modifier.padding(padding).consumeWindowInsets(padding).fillMaxSize(),
                    transitionSpec = {
                        val direction = if (targetState > initialState) 1 else -1
                        (fadeIn(tween(220)) + slideInHorizontally(tween(220)) { it / 12 * direction })
                            .togetherWith(fadeOut(tween(160)) + slideOutHorizontally(tween(220)) { -it / 12 * direction })
                    }) { page ->
                    Column(Modifier.fillMaxSize()
                        .verticalScroll(rememberScrollState()).padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally) {
                        Column(Modifier.widthIn(max = 760.dp).fillMaxWidth(),
                            verticalArrangement = Arrangement.spacedBy(24.dp)) {
                            if (page == 0) {
                                ImportFlowOverview(draft.target?.type)
                                Column(Modifier.selectableGroup(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text("Materialien schon im KI-Chat?",
                                        style = MaterialTheme.typography.titleMedium)
                                    listOf(true to "Ja, bereits im Chat",
                                        false to "Noch nicht").forEach { (value, label) ->
                                        OutlinedCard(Modifier.fillMaxWidth().selectable(
                                            selected = materialsInChat == value, enabled = !busy, role = Role.RadioButton,
                                            onClick = { materialsInChat = value })) {
                                            Row(Modifier.heightIn(min = 48.dp).padding(horizontal = 16.dp, vertical = 8.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                                RadioButton(selected = materialsInChat == value, onClick = null, enabled = !busy)
                                                Text(label)
                                            }
                                        }
                                    }
                                }
                            } else if (page == 1) {
                                Text(if (materialsInChat == true) "Vorhandene Materialien im KI-Chat verwenden."
                                    else "Materialien an deine KI-Nachricht anhängen.",
                                    style = MaterialTheme.typography.bodyLarge)
                                OutlinedCard(Modifier.fillMaxWidth()) {
                                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                                        if (draft.target != null) {
                                            Text("Zielliste: " + draft.target.name, style = MaterialTheme.typography.titleMedium)
                                            Text(draft.target.subjectLabel, style = MaterialTheme.typography.bodyMedium)
                                        } else {
                                            Column(Modifier.selectableGroup()) {
                                                DeckType.entries.forEach { option ->
                                                    Row(Modifier.fillMaxWidth().heightIn(min = 48.dp)
                                                        .selectable(type == option, enabled = !busy, role = Role.RadioButton,
                                                            onClick = { type = option; notice = null }),
                                                        verticalAlignment = Alignment.CenterVertically) {
                                                        RadioButton(selected = type == option, onClick = null, enabled = !busy)
                                                        Spacer(Modifier.width(8.dp))
                                                        Text(if (option.isFlashcards) "Lernkarten" else "Sprache")
                                                    }
                                                }
                                            }
                                            if (!type.isFlashcards) {
                                                StudyLanguageField("Vorderseite", source, !busy) { source = it; notice = null }
                                                StudyLanguageField(if (source == target) "Erklärung / Synonym" else "Rückseite", target, !busy) {
                                                    target = it; notice = null
                                                }
                                            }
                                        }
                                    }
                                }
                                if (type.isFlashcards) FlashcardPromptSettings(
                                    approximateCount, detail, !busy,
                                    onCountChange = { approximateCount = it }, onDetailChange = { detail = it })
                                TextButton(onClick = { showPrompt = !showPrompt }) {
                                    Text(if (showPrompt) "Prompt ausblenden" else "Prompt ansehen")
                                }
                                if (showPrompt) SelectionContainer {
                                    Text(prompt, style = MaterialTheme.typography.bodySmall,
                                        modifier = Modifier.heightIn(max = 200.dp).verticalScroll(rememberScrollState()))
                                }
                            } else {
                                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    if (copied) Text("Prompt kopiert.", style = MaterialTheme.typography.titleMedium,
                                        color = MaterialTheme.colorScheme.primary)
                                    Text(when {
                                        copied && materialsInChat == true -> "Im KI-Chat einfügen → KI-Antwort kopieren."
                                        copied -> "Im KI-Chat einfügen + Materialien anhängen."
                                        else -> "KI-Antwort einfügen und prüfen."
                                    }, style = MaterialTheme.typography.bodyLarge)
                                    Text(if (draft.target == null) "Neue Liste"
                                        else "Zielliste: " + draft.target.name, style = MaterialTheme.typography.bodyMedium)
                                }
                                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        if (draft.shared != null) TextButton(onClick = { pasteAnswer() }, enabled = !locked) {
                                            Text("Andere Antwort einfügen")
                                        }
                                        TextButton(onClick = {
                                            picker.launch(arrayOf("application/json", "text/json", "text/plain"))
                                        }, enabled = !locked) { Text("Datei öffnen") }
                                    }
                                    OutlinedTextField(draft.text, { notice = null; onTextChange(it) },
                                        label = { Text("KI-Antwort") }, placeholder = { Text("Antwort hier einfügen") },
                                        minLines = 5, maxLines = 8, enabled = !busy,
                                        isError = draft.error != null, modifier = Modifier.fillMaxWidth())
                                    notice?.let { Text(it, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                                }
                                when {
                                    locked -> {
                                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                            LinearProgressIndicator(Modifier.fillMaxWidth())
                                            Text(if (busy) "Karten werden importiert …" else "Antwort wird geprüft …")
                                        }
                                    }
                                    draft.error != null -> Text(draft.error, color = MaterialTheme.colorScheme.error,
                                        style = MaterialTheme.typography.bodyMedium)
                                    draft.shared != null -> JsonImportPreview(draft.shared)
                                    else -> Text("Noch keine Antwort eingefügt.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun JsonImportPreview(shared: SharedDeck) {
    val deck = Deck("", shared.name, shared.language, type = shared.type, targetLanguage = shared.targetLanguage)
    OutlinedCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(shared.name, style = MaterialTheme.typography.titleMedium)
            Text(deck.subjectLabel + " · " + deck.countLabel(shared.words.size) + " erkannt",
                style = MaterialTheme.typography.bodyMedium)
            shared.words.take(3).forEach { word ->
                HorizontalDivider()
                Text(word.term, style = MaterialTheme.typography.titleSmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text(word.translation, style = MaterialTheme.typography.bodyMedium, maxLines = 3, overflow = TextOverflow.Ellipsis)
            }
            if (shared.words.size > 3) Text("Weitere " + deck.countLabel(shared.words.size - 3),
                color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text("Identische Paare werden übersprungen.", style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Preview(name = "KI-Import · Hell", showBackground = true)
@Composable private fun AiImportLightPreview() = VocabTheme(ThemeMode.LIGHT) {
    JsonImportDialog(JsonImportDraft(), false, {}, {}, {}, {})
}
@Preview(name = "KI-Import · Dunkel", showBackground = true)
@Composable private fun AiImportDarkPreview() = VocabTheme(ThemeMode.DARK) {
    JsonImportDialog(JsonImportDraft(), false, {}, {}, {}, {})
}
@Preview(name = "JSON-Import · Leer", showBackground = true)
@Composable private fun JsonImportEmptyPreview() = VocabTheme(ThemeMode.LIGHT) {
    JsonImportDialog(JsonImportDraft(), false, {}, {}, {}, {}, previewInput = true)
}
@Preview(name = "JSON-Import · Vorschau", showBackground = true)
@Composable private fun JsonImportReadyPreview() = VocabTheme(ThemeMode.DARK) {
    JsonImportDialog(JsonImportDraft(shared = SharedDeck("Unit 1", "en",
        listOf(Vocabulary("w", "", "apple", "Apfel")))), false, {}, {}, {}, {}, previewInput = true)
}
@Preview(name = "JSON-Import · Fehler", showBackground = true)
@Composable private fun JsonImportErrorPreview() = VocabTheme(ThemeMode.LIGHT) {
    JsonImportDialog(JsonImportDraft(error = "Ungültiges JSON. Bitte Syntax und Pflichtfelder prüfen."),
        false, {}, {}, {}, {}, previewInput = true)
}
@Preview(name = "JSON-Import · Lädt", showBackground = true)
@Composable private fun JsonImportLoadingPreview() = VocabTheme(ThemeMode.DARK) {
    JsonImportDialog(JsonImportDraft(loading = true), false, {}, {}, {}, {}, previewInput = true)
}


@Preview(name = "Vorbereitung · Hell", showBackground = true)
@Composable private fun ImportPreparationLightPreview() = VocabTheme(ThemeMode.LIGHT) {
    JsonImportDialog(JsonImportDraft(), false, {}, {}, {}, {}, previewStep = 1)
}
@Preview(name = "Vorbereitung · Dunkel", showBackground = true)
@Composable private fun ImportPreparationDarkPreview() = VocabTheme(ThemeMode.DARK) {
    JsonImportDialog(JsonImportDraft(), false, {}, {}, {}, {}, previewStep = 1)
}

@Composable
private fun FlashcardPromptSettings(
    count: Int, detail: FlashcardDetail, enabled: Boolean,
    onCountChange: (Int) -> Unit, onDetailChange: (FlashcardDetail) -> Unit,
) {
    OutlinedCard(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Text("Ungefähr $count Lernkarten", style = MaterialTheme.typography.titleMedium)
            Slider(value = count.toFloat(), onValueChange = { onCountChange(it.roundToInt().coerceIn(4, 60)) },
                valueRange = 4f..60f, steps = 55, enabled = enabled, modifier = Modifier.fillMaxWidth()
                    .semantics { contentDescription = "Ungefähre Anzahl der Lernkarten" })
            Text("Richtwert", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Column(Modifier.selectableGroup()) {
                Text("Detailgrad", style = MaterialTheme.typography.titleMedium)
                FlashcardDetail.entries.forEach { option ->
                    Row(Modifier.fillMaxWidth().heightIn(min = 48.dp)
                        .selectable(detail == option, enabled = enabled, role = Role.RadioButton,
                            onClick = { onDetailChange(option) }),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        RadioButton(selected = detail == option, onClick = null, enabled = enabled)
                        Text(option.label)
                    }
                }
            }
        }
    }
}

@Preview(name = "Lernkarten-Prompt · Hell", showBackground = true)
@Composable private fun CardPromptSettingsLightPreview() = VocabTheme(ThemeMode.LIGHT) {
    FlashcardPromptSettings(20, FlashcardDetail.SHORT_SENTENCES, true, {}, {})
}
@Preview(name = "Lernkarten-Prompt · Dunkel", showBackground = true)
@Composable private fun CardPromptSettingsDarkPreview() = VocabTheme(ThemeMode.DARK) {
    FlashcardPromptSettings(60, FlashcardDetail.DETAILED_SENTENCES, true, {}, {})
}
