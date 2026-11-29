package de.vocabscan.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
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
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import de.vocabscan.data.*
import de.vocabscan.ui.components.StudyLanguageField

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun JsonImportDialog(
    draft: JsonImportDraft, busy: Boolean, onDismiss: () -> Unit,
    onTextChange: (String) -> Unit, onReadFile: (Uri) -> Unit, onImport: () -> Unit,
    previewInput: Boolean = false,
) {
    var inputStep by rememberSaveable(draft.token) {
        mutableStateOf(previewInput || draft.fromShare || draft.text.isNotBlank())
    }
    var type by rememberSaveable(draft.token) { mutableStateOf(draft.target?.type ?: DeckType.SPRACHE) }
    var source by rememberSaveable(draft.token) {
        mutableStateOf(StudyLanguage.fromCode(draft.target?.language ?: "en"))
    }
    var target by rememberSaveable(draft.token) {
        mutableStateOf(StudyLanguage.fromCode(draft.target?.targetLanguage ?: "de"))
    }
    var showPrompt by rememberSaveable(draft.token) { mutableStateOf(false) }
    var notice by remember { mutableStateOf<String?>(null) }
    val context = LocalContext.current
    val clipboard = remember(context) { context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager }
    val prompt = remember(type, source, target) { AiImportPrompt.create(type, source, target) }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) { notice = null; onReadFile(uri) }
    }
    val locked = busy || draft.loading
    fun back() { if (inputStep) inputStep = false else onDismiss() }

    Dialog(onDismissRequest = { if (!busy) onDismiss() },
        properties = DialogProperties(usePlatformDefaultWidth = false, dismissOnBackPress = false)) {
        BackHandler { if (!busy) back() }
        Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
            Scaffold(
                modifier = Modifier.imePadding(),
                topBar = { TopAppBar(
                    title = { Text(if (inputStep) "JSON importieren" else "Mit KI importieren") },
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
                                if (!inputStep && notice == "Prompt kopiert.") Text(
                                    "Prompt kopiert.", style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.padding(bottom = 8.dp))
                                Button(
                                    onClick = {
                                        if (inputStep) onImport() else {
                                            clipboard.setPrimaryClip(ClipData.newPlainText("VocabScan KI-Prompt", prompt))
                                            notice = "Prompt kopiert."
                                        }
                                    },
                                    enabled = if (inputStep) !locked && draft.shared != null else !busy,
                                    modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
                                ) { Text(if (inputStep) "Importieren" else "Prompt kopieren") }
                                if (!inputStep) TextButton(onClick = { notice = null; inputStep = true }, enabled = !busy) {
                                    Text("JSON einfügen")
                                }
                            }
                        }
                    }
                },
            ) { padding ->
                Column(Modifier.padding(padding).consumeWindowInsets(padding).fillMaxSize()
                    .verticalScroll(rememberScrollState()).padding(16.dp),
                    horizontalAlignment = Alignment.CenterHorizontally) {
                    Column(Modifier.widthIn(max = 760.dp).fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(24.dp)) {
                        if (!inputStep) {
                            Text("Wähle Kartenart und Sprachen. Füge den Prompt zusammen mit deinem Lernmaterial in eine KI ein und importiere anschließend ihre JSON-Antwort.",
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
                            OutlinedCard(Modifier.fillMaxWidth()) {
                                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text("Dein fertiger KI-Prompt", style = MaterialTheme.typography.titleMedium)
                                    Text("Kopiere den Prompt und füge ihn zusammen mit deinen Materialien in ChatGPT, Claude oder eine andere KI ein.",
                                        style = MaterialTheme.typography.bodyMedium)
                                    TextButton(onClick = { showPrompt = !showPrompt }) {
                                        Text(if (showPrompt) "Prompt ausblenden" else "Prompt ansehen")
                                    }
                                    if (showPrompt) SelectionContainer {
                                        Text(prompt, style = MaterialTheme.typography.bodySmall,
                                            modifier = Modifier.heightIn(max = 200.dp).verticalScroll(rememberScrollState()))
                                    }
                                }
                            }
                        } else {
                            Text(if (draft.target == null) "Das JSON legt eine neue Liste an. Prüfe Kartenart, Sprachen und Inhalte vor dem Import."
                                else "Die Karten werden zu „" + draft.target.name + "“ hinzugefügt. Identische Paare werden übersprungen.",
                                style = MaterialTheme.typography.bodyLarge)
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    TextButton(onClick = {
                                        notice = null
                                        val clip = clipboard.primaryClip
                                        val text = if (clip != null && clip.itemCount > 0) clip.getItemAt(0).text?.toString() else null
                                        if (text.isNullOrBlank()) notice = "Die Zwischenablage enthält keinen Text."
                                        else onTextChange(text)
                                    }, enabled = !locked) { Text("Aus Zwischenablage") }
                                    TextButton(onClick = {
                                        picker.launch(arrayOf("application/json", "text/json", "text/plain"))
                                    }, enabled = !locked) { Text("Datei öffnen") }
                                }
                                OutlinedTextField(draft.text, { notice = null; onTextChange(it) },
                                    label = { Text("JSON-Antwort") }, placeholder = { Text("JSON aus der KI hier einfügen") },
                                    minLines = 5, maxLines = 8, enabled = !busy,
                                    isError = draft.error != null, modifier = Modifier.fillMaxWidth())
                                notice?.let { Text(it, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                            }
                            when {
                                locked -> {
                                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                        LinearProgressIndicator(Modifier.fillMaxWidth())
                                        Text(if (busy) "Karten werden importiert …" else "JSON wird geprüft …")
                                    }
                                }
                                draft.error != null -> Text(draft.error, color = MaterialTheme.colorScheme.error,
                                    style = MaterialTheme.typography.bodyMedium)
                                draft.shared != null -> JsonImportPreview(draft.shared)
                                else -> Text("Noch kein JSON eingefügt.", color = MaterialTheme.colorScheme.onSurfaceVariant)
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
