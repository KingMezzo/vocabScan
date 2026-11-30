package de.vocabscan.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import de.vocabscan.BuildConfig
import de.vocabscan.ui.ThemeMode
import de.vocabscan.ui.VocabTheme

@Composable
internal fun AppScreenTitle(title: String) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(title, modifier = Modifier.weight(1f, fill = false), maxLines = 1, overflow = TextOverflow.Ellipsis)
        if (BuildConfig.DEBUG) Surface(
            color = MaterialTheme.colorScheme.tertiaryContainer,
            contentColor = MaterialTheme.colorScheme.onTertiaryContainer,
            shape = MaterialTheme.shapes.small,
            modifier = Modifier.semantics { contentDescription = "Entwicklerversion" },
        ) {
            Text("DEV", style = MaterialTheme.typography.labelLarge,
                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp))
        }
    }
}

@Preview(name = "DEV-Kopfzeile · Hell", showBackground = true)
@Composable private fun DevTitleLightPreview() = VocabTheme(ThemeMode.LIGHT) { AppScreenTitle("VocabScan") }

@Preview(name = "DEV-Kopfzeile · Dunkel", showBackground = true)
@Composable private fun DevTitleDarkPreview() = VocabTheme(ThemeMode.DARK) { AppScreenTitle("Lernen") }
