package de.vocabscan.ui.components

import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.ContentPaste
import androidx.compose.material.icons.outlined.Forum
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import de.vocabscan.ui.ThemeMode
import de.vocabscan.ui.VocabTheme

/** The same short route before copying the prompt and after returning from the AI chat. */
@Composable
internal fun ImportFlowOverview(promptCopied: Boolean = false) {
    OutlinedCard(Modifier.fillMaxWidth()) {
        Row(Modifier.fillMaxWidth().padding(12.dp), verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            ImportFlowStation(Icons.Outlined.ContentCopy, "1 · Prompt kopieren", !promptCopied, Modifier.weight(1f))
            Icon(Icons.AutoMirrored.Outlined.ArrowForward, null, Modifier.size(16.dp))
            ImportFlowStation(Icons.Outlined.Forum, "2 · KI-Chat", promptCopied, Modifier.weight(1f))
            Icon(Icons.AutoMirrored.Outlined.ArrowForward, null, Modifier.size(16.dp))
            ImportFlowStation(Icons.Outlined.ContentPaste, "3 · Antwort einfügen", false, Modifier.weight(1f))
        }
    }
}

@Composable
private fun ImportFlowStation(icon: ImageVector, title: String, active: Boolean, modifier: Modifier) {
    Column(modifier.semantics(mergeDescendants = true) {}, horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Surface(shape = MaterialTheme.shapes.medium,
            color = if (active) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceContainerHigh) {
            Box(Modifier.size(40.dp), contentAlignment = Alignment.Center) { Icon(icon, null, Modifier.size(24.dp)) }
        }
        Text(title, style = MaterialTheme.typography.labelMedium, textAlign = TextAlign.Center)
    }
}

@Preview(name = "Importablauf · Hell", showBackground = true, widthDp = 360)
@Preview(name = "Importablauf · Große Schrift", showBackground = true, widthDp = 320, fontScale = 1.5f)
@Composable private fun FlowLightPreview() = VocabTheme(ThemeMode.LIGHT) { ImportFlowOverview() }
@Preview(name = "Importablauf · Dunkel", showBackground = true, widthDp = 360)
@Composable private fun FlowDarkPreview() = VocabTheme(ThemeMode.DARK) { ImportFlowOverview(promptCopied = true) }
