<div align="center">

# VocabScan

**Vokabelliste fotografieren. Wörter prüfen. Loslernen.**

Arbeitsblätter in Lernkarten verwandeln und Vokabeln gezielt wiederholen – auf deinem Android-Gerät, ohne Konto.

[![APK herunterladen](https://img.shields.io/badge/APK_herunterladen-2563eb?style=for-the-badge&logo=android&logoColor=white)](https://github.com/KingMezzo/vocabScan/releases/latest/download/vocabscan.apk)

[![Aktuelle Version](https://img.shields.io/github/v/release/KingMezzo/vocabScan?label=Version&color=2563eb)](https://github.com/KingMezzo/vocabScan/releases/latest)
[![Downloads gesamt](https://img.shields.io/github/downloads/KingMezzo/vocabScan/total?label=Downloads%20gesamt&color=2563eb)](https://github.com/KingMezzo/vocabScan/releases)
[![Downloads der aktuellen Version](https://img.shields.io/github/downloads/KingMezzo/vocabScan/latest/total?label=Downloads%20aktuelle%20Version&color=2563eb)](https://github.com/KingMezzo/vocabScan/releases/latest)

Android 8.0+ · Deutsch, Englisch, Französisch & Latein · Hell- und Dunkelmodus

[Installation](#installation) · [Screenshots](#screenshots) · [Alle Funktionen](#funktionen)

</div>

## Das Wichtigste

- **Weniger abtippen:** Gedruckte Vokabellisten scannen oder als Bild importieren. Erkannte Wortpaare vor dem Speichern korrigieren.
- **Passend wiederholen:** Die App plant Wiederholungen nach deiner Bewertung – für jede Lernrichtung getrennt.
- **So lernen, wie es dir hilft:** Antworten eintippen oder Lernkarten umdrehen. Auch Begriffe und Erklärungen für andere Fächer sind möglich.
- **Listen weitergeben:** Per QR-Code oder CSV teilen; mit einer ZIP-Sicherung auch Lernstände und Scanbilder mitnehmen.
- **Ohne Konto lernen:** Deine Lerndaten bleiben auf dem Gerät. Texterkennung und Lernen funktionieren lokal.

## Screenshots

<table>
  <tr>
    <th width="25%">Liste anlegen</th>
    <th width="25%">Importieren</th>
    <th width="25%">Lernrunde starten</th>
    <th width="25%">Karten üben</th>
  </tr>
  <tr>
    <td align="center"><a href="docs/screenshots/sprachliste-dunkel.png"><img src="docs/screenshots/sprachliste-dunkel.png" alt="Sprachen für eine neue Liste auswählen, im Dunkelmodus" width="210"></a></td>
    <td align="center"><a href="docs/screenshots/importieren-hell.png"><img src="docs/screenshots/importieren-hell.png" alt="Auswahl der Importmöglichkeiten im Hellmodus" width="210"></a></td>
    <td align="center"><a href="docs/screenshots/lernen-hell.png"><img src="docs/screenshots/lernen-hell.png" alt="Startansicht für Lernrunden im Hellmodus" width="210"></a></td>
    <td align="center"><a href="docs/screenshots/lernkarte-dunkel.png"><img src="docs/screenshots/lernkarte-dunkel.png" alt="Lernkarte im Dunkelmodus" width="210"></a></td>
  </tr>
</table>

<p align="center"><sub>Zum Vergrößern anklicken. Alle Inhalte sind Beispieldaten.</sub></p>

## Installation

1. **[Aktuelle APK herunterladen](https://github.com/KingMezzo/vocabScan/releases/latest/download/vocabscan.apk)** – benötigt Android 8.0 oder neuer.
2. Die heruntergeladene Datei öffnen und Android bei Nachfrage die Installation aus dieser Quelle erlauben.
3. VocabScan installieren, eine Liste anlegen und Wörter scannen oder selbst eintragen.

**Updates:** In den Einstellungen kannst du nach neuen Versionen suchen und die automatische Updateprüfung ein- oder ausschalten. Alternativ die neueste APK über die vorhandene App installieren; deine Daten bleiben dabei erhalten.

<sub>Die Downloadzahlen oben werden von Shields.io aus den GitHub-Releases geladen. Sie zählen Downloads von Release-Dateien, keine installierten Apps. Die Anzeige kann durch Zwischenspeicherung verzögert sein.</sub>

## Funktionen

### Scannen & Erfassen

- Arbeitsblätter fotografieren oder vorhandene Bilder importieren.
- Zwei Spalten automatisch als Wortpaare erkennen lassen.
- Erkannte Wörter und Zuordnungen vor dem Speichern prüfen und korrigieren.
- Originalseiten in der Liste behalten und später nachsehen.
- Vokabeln und eigene Lernkarten auch von Hand anlegen und bearbeiten.

Am besten klappt die Erkennung mit **gedruckten Zwei-Spalten-Tabellen**. Handschrift braucht mehr Nacharbeit.

### Mit KI importieren

1. In der Bibliothek **Liste importieren → Lernmaterialien importieren** öffnen. Über **Vokabeln Importieren** bzw. **Lernkarten Importieren** heißt der Einstieg passend **Vokabeln aus Materialien** oder **Lernkarten aus Materialien**.
2. Die Grafik zeigt den Ablauf: Materialien im KI-Chat → Prompt hier kopieren → KI-Antwort hier einfügen. Kurz auswählen, ob die Materialien schon im Chat liegen.
3. Kartenart und Sprachen wählen. Für Lernkarten lassen sich die ungefähre Anzahl (4–60, nur ein Richtwert) und Stichpunkte, kurze oder detaillierte Sätze einstellen. **Prompt kopieren** antippen. Die App wechselt fließend zur Antwort-Eingabe.
4. Die Anweisung im KI-Chat einfügen. Falls die Materialien dort fehlen, Dateien oder Bilder manuell an dieselbe Nachricht anhängen oder den Lerntext darunter einfügen.
5. Im JSON-Codefenster der KI **Kopieren** wählen, zur App zurückkehren und **Antwort aus Zwischenablage einfügen** wählen.
6. Vorschau prüfen und **Vokabeln importieren** bzw. **Lernkarten importieren** antippen. Identische Paare werden übersprungen.

Bereits vorhandene Antworten lassen sich direkt einfügen, als JSON-Datei öffnen oder über Android mit VocabScan teilen. Pro Import sind bis zu 300 Karten und 1 MB möglich.

Die App ruft selbst keine KI auf und benötigt dafür keinen API-Schlüssel. [JSON-Format und Beispiele](docs/json-import.md).

### Lernen & Wiederholen

- Antworten eintippen oder Karten umdrehen und selbst bewerten.
- Vorwärts, rückwärts oder in gemischter Richtung üben.
- Wiederholungsabstände nach deiner Bewertung planen lassen; der Lernstand wird pro Richtung geführt.
- Runden mit fälligen Karten, neuen Wörtern oder Favoriten zusammenstellen.
- Nach Liste, Kapitel oder Tag auswählen, was du üben möchtest.
- Tagesziel setzen, Statistik und Lernkalender ansehen, tägliche Erinnerung einstellen.

### Sprachen & Eigene Inhalte

- Deutsch, Englisch, Französisch und Latein auf beiden Seiten einer Liste frei kombinieren.
- Dieselbe Sprache auf beiden Seiten nutzen, etwa für Synonyme oder Begriffserklärungen.
- Allgemeine Lernkarten für beliebige Themen anlegen.
- Notizen und zusätzliche erlaubte Antworten pro Vokabel hinterlegen.
- Kleine Tippfehler bei der Antwortprüfung tolerieren lassen.
- Wörter über die Android-Sprachausgabe anhören, sofern eine passende Stimme installiert ist.

### Listen organisieren

- Listen in Ordnern ablegen und mit Kapiteln und Tags gliedern.
- Wichtige Wörter als Favoriten markieren.
- Nicht mehr benötigte Listen archivieren.
- In der Bibliothek suchen.

### Teilen & Sichern

| Format | Wofür? | Enthalten |
| --- | --- | --- |
| **QR-Code** | Eine Liste direkt weitergeben; große Listen über mehrere Codes | Liste ohne Lernverlauf |
| **JSON-Import** | KI-Ergebnisse, Text oder JSON-Dateien importieren | Karten, Sprachen und optionale Notizen, ohne Lernstände und Bilder |
| **CSV** | Listen als Datei importieren, exportieren oder teilen | Karten und Notizen, ohne Lernstände und Bilder |
| **ZIP** | Vollständige Sicherung oder Umzug auf ein anderes Gerät | Listen, Lernstände, Bewertungen und Scanbilder |

**Vor dem Deinstallieren als ZIP sichern:** Beim Deinstallieren werden die lokalen Daten gelöscht. Eine Wiederherstellung ersetzt den aktuellen Datenbestand; ZIP-Sicherungen sind unverschlüsselt.

<details>
<summary>Datenschutz & technische Hinweise</summary>

- Kein Konto nötig; Lerndaten werden lokal gespeichert.
- Die Texterkennung läuft auf dem Gerät. Zum Lernen ist keine dauerhafte Internetverbindung nötig.
- Dokumenten- und QR-Scanner benötigen Google Play-Dienste. Für zusätzliche Scanner-Komponenten kann ein Download nötig sein.
- Verfügbare Sprachen und Stimmen der Aussprache hängen von der installierten Android-Sprachausgabe ab.
- Die Updateprüfung und der Download neuer Versionen benötigen Internet. Die automatische Prüfung lässt sich in den Einstellungen ausschalten.

</details>

<details>
<summary>Fehler melden & Wünsche vorschlagen</summary>

[Issue erstellen](https://github.com/KingMezzo/vocabScan/issues) und kurz beschreiben, was passiert ist oder welche Funktion fehlt. Bei Fehlern helfen die Android-Version und die Schritte zum Nachstellen. Bei Scanner-Problemen kannst du einen anonymisierten Ausschnitt des Arbeitsblatts anhängen.

</details>

<details>
<summary>Für Entwickler</summary>

Kotlin, Jetpack Compose und Material 3. Die bestehenden Workflows für [CI](.github/workflows/ci.yml) und [Release-Builds](.github/workflows/release.yml) liegen im Repository. Releases werden in GitHub Actions signiert; **VocabScan DEV** lässt sich parallel zur Release-App installieren.

</details>
