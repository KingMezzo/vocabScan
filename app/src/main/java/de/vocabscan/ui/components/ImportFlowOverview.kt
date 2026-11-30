package de.vocabscan.ui.components

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ArrowDownward
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.ContentPaste
import androidx.compose.material.icons.outlined.Forum
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import de.vocabscan.data.DeckType
import de.vocabscan.ui.ThemeMode
import de.vocabscan.ui.VocabTheme

/** Short visual route between the user's AI chat and VocabScan. */
@Composable
internal fun ImportFlowOverview(type: DeckType? = null) {
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
        ImportFlowStation(1, Icons.Outlined.Forum, "Lernmaterialien im KI-Chat", "ChatGPT, Claude, …")
        FlowArrow()
        ImportFlowStation(2, Icons.Outlined.ContentCopy, "Hier Prompt kopieren", "Im KI-Chat einfügen")
        FlowArrow()
        ImportFlowStation(3, Icons.Outlined.ContentPaste, "KI-Antwort hier einfügen", if (type == null) "Vokabeln oder Lernkarten übernehmen" else if (type.isFlashcards) "Lernkarten übernehmen" else "Vokabeln übernehmen")
    }
}

@Composable
private fun ImportFlowStation(number: Int, icon: ImageVector, title: String, subtitle: String) {
    OutlinedCard(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}) {
        Row(Modifier.padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            Surface(shape = MaterialTheme.shapes.medium, color = MaterialTheme.colorScheme.primaryContainer,
                contentColor = MaterialTheme.colorScheme.onPrimaryContainer) {
                Box(Modifier.size(48.dp), contentAlignment = Alignment.Center) {
                    Icon(icon, contentDescription = null, modifier = Modifier.size(32.dp))
                }
            }
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("$number · $title", style = MaterialTheme.typography.titleSmall)
                Text(subtitle, style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun FlowArrow() {
    Icon(Icons.Outlined.ArrowDownward, contentDescription = null,
        tint = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(vertical = 8.dp).size(24.dp))
}

@Preview(name = "Importablauf · Hell", showBackground = true, widthDp = 360)
@Preview(name = "Importablauf · Große Schrift", showBackground = true, widthDp = 320, fontScale = 1.5f)
@Composable private fun FlowLightPreview() = VocabTheme(ThemeMode.LIGHT) { ImportFlowOverview() }

@Preview(name = "Importablauf · Dunkel", showBackground = true, widthDp = 360)
@Composable private fun FlowDarkPreview() = VocabTheme(ThemeMode.DARK) { ImportFlowOverview() }
