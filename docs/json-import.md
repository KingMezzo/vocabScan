# JSON-Import (Version 1)

Alle neuen Importwege verwenden denselben Decoder: Zwischenablage, Texteingabe, Dateiauswahl und Android-Teilen (`ACTION_SEND`, `text/plain`, `text/json` oder `application/json`). Geteilte Dateien werden über eine lesbare `content://`-URI empfangen. Vor dem ausdrücklichen Bestätigen werden keine Karten gespeichert.

```json
{
  "format": "vocabscan",
  "version": 1,
  "name": "Französisch – Obst",
  "type": "SPRACHE",
  "language": "fr",
  "targetLanguage": "de",
  "words": [
    {
      "term": "la pomme",
      "translation": "der Apfel",
      "note": "Beispiel: Je mange une pomme.",
      "termAlternatives": "une pomme",
      "translationAlternatives": "Apfel",
      "chapter": "1",
      "tags": "Obst, Essen",
      "isFavorite": false
    }
  ]
}
```

Für allgemeine Lernkarten sind `type: "LERNKARTEN"`, `language: ""` und `targetLanguage: ""` erforderlich. `term` enthält den Begriff oder die Frage, `translation` die Erklärung oder Antwort. Zum Beispiel:

```json
{
  "format": "vocabscan",
  "version": 1,
  "name": "Biologie",
  "type": "LERNKARTEN",
  "language": "",
  "targetLanguage": "",
  "words": [
    {
      "term": "Was ist Fotosynthese?",
      "translation": "Pflanzen wandeln Lichtenergie in chemische Energie um.\nDabei entsteht unter anderem Sauerstoff."
    }
  ]
}
```

## Regeln

- Pflichtfelder: `format`, `version`, `name`, `type`, `language`, `targetLanguage`, `words`; pro Karte `term` und `translation`.
- Sprachcodes: `en`, `fr`, `de`, `la`. Beide Seiten sind unabhängig; dieselbe Sprache auf beiden Seiten ist erlaubt.
- `name` und beide Kartenseiten dürfen nach Entfernen äußerer Leerzeichen nicht leer sein.
- Optionale Kartentexte: `note`, `termAlternatives`, `translationAlternatives`, `chapter`, `tags`. Alle sind Strings, keine Arrays oder `null`. `isFavorite` ist optional und ein Boolean.
- Alternative Antworten mit Zeilenumbrüchen trennen, Tags mit Kommas. Mehrzeilige Texte und Markdown sind erlaubt; JSON-Escapes müssen gültig sein.
- Maximal 1.000.000 UTF-8-Bytes, 300 Karten und 32 Verschachtelungsebenen.
- Reines JSON sowie ein einzelner Markdown-Codeblock mit optionalem `json`-Sprachkennzeichen werden akzeptiert. Ein führendes UTF-8-BOM ist erlaubt. Zusätzlicher Begleittext, doppelte Feldnamen und ungültige Feldtypen werden abgelehnt.
- Unbekannte Felder werden für kompatible Erweiterungen ignoriert. Andere Formatversionen werden ausdrücklich abgelehnt; inkompatible Änderungen benötigen einen neuen Versionsdecoder.
- Bei einer bestehenden Zielliste müssen Typ und beide Sprachcodes exakt passen. Der JSON-Listenname benennt die Zielliste nicht um.
- Der gesamte Import wird vor dem Schreiben validiert und in einer Datenbanktransaktion gespeichert. Identische Begriff-Antwort-Paare werden innerhalb des Imports und gegenüber der Zielliste übersprungen. Bestehende Karten und Lernstände bleiben erhalten.
- IDs, Lernstände und Scanbilder werden aus diesem Format nicht übernommen. Für vollständige Sicherungen weiterhin ZIP verwenden.

Der KI-Prompt wird lokal aus Kartenart und Sprachpaar erzeugt. Die App sendet keine Lernmaterialien an einen KI-Dienst.

Vor dem Kopieren wird gefragt, ob die Materialien bereits im gewählten KI-Chat liegen. Die Anweisung verwendet entweder diesen Chat-Kontext oder die manuell derselben Nachricht beigefügten Materialien. Nach dem Kopieren öffnet sich automatisch die Antwort-Eingabe. Die Anweisung fordert bei mehr als 300 Karten oder 1 MB eine Aufteilung ohne stillschweigende Kürzung.

Bei Lernkarten kann vor dem Kopieren eine ungefähre Anzahl von 4 bis 60 und der Detailgrad gewählt werden. Die Anzahl ist für die KI nur ein Richtwert. Der kompakte Prompt begrenzt die Vorderseite auf 200 Zeichen und die Rückseite je nach Detailgrad auf 300 (Stichpunkte), 600 (kurze Sätze) oder 1000 Zeichen (detaillierte Sätze). Der JSON-Decoder akzeptiert bei Lernkarten höchstens 200 bzw. 1000 Zeichen pro Seite; das Format bleibt Version 1. Diese Grenzwerte betreffen nicht den Import von Sprachlisten.

Die Anweisung fordert genau einen kopierbaren Codeblock mit Sprachkennung json ohne Begleittext an. Sowohl der reine Code aus der Kopierfunktion des KI-Codefensters als auch der vollständig kopierte Codeblock inklusive Begrenzungszeilen werden importiert.

Bei LERNKARTEN gehören Inhaltssprache und Sprachmetadaten nicht zusammen: language und targetLanguage werden im Prompt ausdrücklich als leere Strings vorgegeben. Liefert eine KI dort dennoch bekannte Codes (de, en, fr, la), normalisiert der JSON-Import diese zu leeren Strings. Unbekannte Codes, fehlende Felder oder falsche Feldtypen werden weiterhin abgelehnt. Bei SPRACHE bleibt die Prüfung beider Sprachcodes streng.
