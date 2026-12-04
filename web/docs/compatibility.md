# Austauschkompatibilität

Referenz: Android `main` fcc4bc1, 1.3.0 (22). Weboberfläche und IndexedDB verwenden unabhängige Versionsnummern.

| Format  | Lesen                                                    | Schreiben           | Lernstände/Bilder |
| ------- | -------------------------------------------------------- | ------------------- | ----------------- |
| CSV     | Android-Kopfzeilen mit 6, 10, 11, 12, 14, 15, 16 Spalten | aktuelle 16 Spalten | nein              |
| KI-JSON | `format: vocabscan`, Version 1                           | Version 1           | nein              |
| QR      | VS1 und VS2                                              | VS2                 | nein              |
| ZIP     | Version 1, 2 und 3                                       | Version 3           | ja                |

## JSON

Maximal 1.000.000 UTF-8-Bytes und 300 Karten. Doppelte Schlüssel, Kommentare, abschließende Kommas, Begleittext und falsche Feldtypen werden abgelehnt. Führendes BOM und ein einzelner JSON-Markdown-Codeblock sind erlaubt. Unbekannte Zusatzfelder werden ignoriert. Allgemeine Lernkarten: Frage maximal 200, Antwort maximal 1000 UTF-16-Codeeinheiten wie Kotlin-Stringlänge. Bekannte Sprachcodes bei Lernkarten werden zu leeren Sprachcodes normalisiert. Sprachlisten prüfen beide Sprachcodes strikt.

Identische Begriff-Antwort-Paare werden mit Trimmen und sprachunabhängiger Kleinschreibung erkannt. Der Import überschreibt keine bestehenden Karten oder Lernstände. Der Name einer Zielliste bleibt erhalten. Der lokale Prompt übernimmt den Android-Auftrag mit Detailgrad und ungefährem Umfang; Materialien werden manuell im externen KI-Chat bereitgestellt.

## QR

GZIP → Base64url ohne Padding → Teile von maximal 800 Zeichen. Format `VS2:<SHA256-Präfix mit 16 Hexzeichen>:<Teilnummer>:<Anzahl>:<Daten>`. Höchstens 80 Teile und 1.000.000 entpackte JSON-Bytes. VS1 ergänzt die frühere deutsche Zielsprache, allgemeine Lernkarten leere Codes. Bis 5000 Karten gemäß Android-Decoder. Geteilte Karten bekommen neue IDs. Unvollständige Übertragungen bleiben lokal gespeichert und können weitergeführt werden.

## ZIP

`manifest.json` plus `images/<pageId>`, ohne Dateiendung. Das Manifest enthält `settings`, `folders`, `decks`, `words`, `progress`, `logs` und `pages`. Bildmetadaten verwenden `size` und `sha256`. Archivgrenzen: Manifest 20 MiB, Bild 50 MiB, Bilder insgesamt 300 MiB. Andere Pfade und doppelte Archiveinträge werden zurückgewiesen. ZIP-Dateien sind unverschlüsselt.

Scan-Gruppen und die ursprünglichen `scanSource`-Koordinaten bleiben erhalten. Die Webapp zeigt vollständige Originalseiten, erzeugt oder bearbeitet aber keine OCR-/Dokumentenscans. Beim Duplizieren werden referenzierte Bild-IDs passend neu zugeordnet.

Epoch-Zeitstempel in Millisekunden und Lernrichtungen 0/1 bleiben erhalten. Numerische Integer-Felder außerhalb des exakt darstellbaren JavaScript-Bereichs werden abgelehnt, damit keine stillen Rundungsverluste entstehen. Dies betrifft insbesondere theoretisch sehr große Android-Long-IDs; normale Zeitstempel und Bewertungs-IDs liegen innerhalb des Bereichs.

Ein Android → Web → Android-Gerätetest mit einer anonymisierten realen ZIP-Datei steht zusätzlich zu den automatisierten Code-/Formattests noch aus. Es werden keine echten Nutzersicherungen im Repository gespeichert.
