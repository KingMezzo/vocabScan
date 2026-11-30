package de.vocabscan.ui

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.outlined.Style
import androidx.compose.material.icons.outlined.Translate
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.selection.selectable
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import de.vocabscan.data.DeckType
import de.vocabscan.data.StudyLanguage

@Composable
fun CreateDeckDialog(onDismiss: () -> Unit, onSave: (String, StudyLanguage, StudyLanguage, DeckType) -> Unit,
    previewType: DeckType? = null, busy: Boolean = false, errorMessage: String? = null) {
    var type by rememberSaveable { mutableStateOf(previewType) }
    var name by rememberSaveable { mutableStateOf("") }
    var selectedType by rememberSaveable { mutableStateOf(DeckType.SPRACHE) }
    if (type == DeckType.SPRACHE) {
        DeckDialog(initial = null, onDismiss = { type = null },
            busy = busy, errorMessage = errorMessage, dismissLabel = "Zurück", onSave = { title, language, target -> onSave(title, language, target, DeckType.SPRACHE) })
        return
    }
    AlertDialog(onDismissRequest = { if (!busy) onDismiss() },
        title = { Text(if (type == null) "Neue Liste" else if (type!!.isFlashcards) "Neue Lernkartenliste" else "Neue Sprachliste") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                if (type == null) {
                    Column(Modifier.selectableGroup(), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                        DeckType.entries.forEach { option ->
                            val selected = selectedType == option
                            OutlinedCard(
                                modifier = Modifier.fillMaxWidth().selectable(selected, role = Role.RadioButton,
                                    enabled = !busy, onClick = { selectedType = option }),
                                border = BorderStroke(1.dp, if (selected) MaterialTheme.colorScheme.primary
                                    else MaterialTheme.colorScheme.outlineVariant),
                                colors = CardDefaults.outlinedCardColors(containerColor = if (selected)
                                    MaterialTheme.colorScheme.surfaceContainerHigh else MaterialTheme.colorScheme.surfaceContainerLow),
                            ) {
                                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                                    Row(verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                                        Surface(shape = MaterialTheme.shapes.medium,
                                            color = MaterialTheme.colorScheme.primaryContainer,
                                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer) {
                                            Box(Modifier.size(48.dp), contentAlignment = Alignment.Center) {
                                                Icon(if (option.isFlashcards) Icons.Outlined.Style else Icons.Outlined.Translate,
                                                    contentDescription = null, modifier = Modifier.size(32.dp))
                                            }
                                        }
                                        Text(if (option.isFlashcards) "Lernkarten" else "Sprache lernen",
                                            style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                                        RadioButton(selected = selected, onClick = null, enabled = !busy)
                                    }
                                    Text(if (option.isFlashcards) "Fragen, Begriffe und Erklärungen zu jedem Thema."
                                        else "Vokabeln mit Übersetzung oder Synonym lernen.",
                                        style = MaterialTheme.typography.bodyMedium)
                                    Row(verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        Text(if (option.isFlashcards) "Frage" else "hello",
                                            style = MaterialTheme.typography.labelLarge)
                                        Icon(Icons.AutoMirrored.Outlined.ArrowForward, null,
                                            tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(16.dp))
                                        Text(if (option.isFlashcards) "Antwort" else "hallo",
                                            style = MaterialTheme.typography.labelLarge)
                                    }
                                }
                            }
                        }
                    }
                } else {
                    OutlinedTextField(name, { name = it }, label = { Text("Name der Liste") },
                        singleLine = true, enabled = !busy, modifier = Modifier.fillMaxWidth())
                }
                if (busy) LinearProgressIndicator(Modifier.fillMaxWidth())
                errorMessage?.let { Text(it, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.error) }
            }
        },
        confirmButton = { Button(onClick = {
            if (type == null) type = selectedType else onSave(name, StudyLanguage.ENGLISH, StudyLanguage.GERMAN, type!!)
        }, enabled = !busy && (type == null || name.isNotBlank())) { Text(if (type == null) "Weiter" else "Erstellen") } },
        dismissButton = { TextButton(enabled = !busy, onClick = { if (type != null) type = null else onDismiss() }) {
            Text(if (type != null) "Zurück" else "Abbrechen")
        } })
}

@Preview(name = "Listentyp · Hell", showBackground = true)
@Composable private fun DeckTypeLightPreview() = VocabTheme(ThemeMode.LIGHT) { CreateDeckDialog({}, { _, _, _, _ -> }) }
@Preview(name = "Listentyp · Dunkel", showBackground = true)
@Composable private fun DeckTypeDarkPreview() = VocabTheme(ThemeMode.DARK) { CreateDeckDialog({}, { _, _, _, _ -> }) }
@Preview(name = "Lernkartenliste · Leer", showBackground = true)
@Composable private fun FlashcardListEmptyPreview() = VocabTheme(ThemeMode.LIGHT) {
    CreateDeckDialog({}, { _, _, _, _ -> }, DeckType.LERNKARTEN)
}
