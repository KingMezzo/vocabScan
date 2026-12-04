# Tests und Geräteabnahme

## Automatisierte Prüfungen

`npm run lint`, `npm test`, `npm run build`, `npm run test:e2e` im Verzeichnis `web/`. Browserprüfungen verwenden den Produktionsbuild unter `/vocabScan/`, einschließlich echtem Service Worker und ZIP-Worker. Chromium, Firefox und WebKit werden getrennt ausgeführt. Gerätedarstellung von iPhone 13 in WebKit ist eine Emulation und keine physische iPhone-Abnahme.

Die Vitest-Suite prüft 140 FSRS-Fälle gegen den unveränderten Kotlin-Code sowie Antwortregeln, Lernplanung, Kalenderzählung, CSV-Generationen, JSON-Grenzen, QR-Übertragung, ZIP-Integrität und transaktionale Repository-Operationen. Ein erzwungener Schreibfehler prüft, dass beim Wiederherstellen der alte Bestand und Einstellungen erhalten bleiben. Parallele Bewertungen dürfen nur einmal gespeichert werden.

## FSRS-Referenz regenerieren

Die normalen Webtests verwenden die eingecheckte `tests/reference/fsrs.json` und benötigen weder Kotlin noch Android-Quellen. `tests/reference/Reference.kt` ist ausschließlich der optionale Generator dieser Web-Testdaten.

Zum Neuerzeugen die **unveränderten** Referenzquellen aus Commit `fcc4bc1a1ea78ff37bde0ed02cf719a1cdeb817f` in ein ignoriertes temporäres Verzeichnis exportieren und mit Kotlin 2.2.21 kompilieren. Folgende Befehle gelten für Bash im Verzeichnis `web/` (unter Windows z. B. Git Bash); Umleitungen speichern dabei UTF-8 unverändert:

```sh
mkdir -p test-results/android-reference
git show fcc4bc1a1ea78ff37bde0ed02cf719a1cdeb817f:app/src/main/java/de/vocabscan/learn/FsrsScheduler.kt > test-results/android-reference/FsrsScheduler.kt
git show fcc4bc1a1ea78ff37bde0ed02cf719a1cdeb817f:app/src/main/java/de/vocabscan/learn/AnswerChecker.kt > test-results/android-reference/AnswerChecker.kt
kotlinc test-results/android-reference/FsrsScheduler.kt test-results/android-reference/AnswerChecker.kt tests/reference/Reference.kt -include-runtime -d test-results/reference.jar
java -jar test-results/reference.jar > tests/reference/fsrs.json
```

Der historische Commit muss lokal verfügbar sein; in einem flachen CI-Checkout vor einer manuellen Neuerzeugung die benötigte Historie abrufen. Temporäre Quellen nicht committen. Den erzeugten JSON-Diff prüfen und anschließend Vitest ausführen. Die Referenz umfasst neue Karten, Grenzwerte, alle Bewertungen, negative Zeitdifferenz, dieselben Tage, exakt einen Tag, drei Tage und ein Jahr.

SHA-256 von Android `FsrsScheduler.kt` bei Erstellung der Referenz: `10a25b106ea7c5aff678e84b165c968d85dedc5b2e61d002684185054c5ee178`.

## Noch auf echten Geräten zu prüfen

- [ ] iPhone und iPad: Safari und installierte Home-Bildschirm-App, Erstinstallation und späteres Update.
- [ ] Nach „Offline bereit“ Flugmodus aktivieren, App vollständig schließen und erneut starten; erstmals QR und ZIP offline öffnen.
- [ ] Zwischen KI-Chat, Safari und installierter App wechseln; JSON-Entwurf und Lernrunde wiederfinden.
- [ ] Dateiimport aus iCloud Drive und lokalem Speicher; ZIP-Download in Dateien prüfen.
- [ ] Anonymisierte Android-ZIP mit beiden Lernrichtungen, Bewertungen, Archiv, verschachtelten Ordnern und Originalbildern in Web importieren; Web-ZIP zurück in Android importieren und vollständig vergleichen.
- [ ] Große Archive bis zu den unterstützten Grenzen mit knappem freien Speicher prüfen; Abbruch darf den alten Bestand nicht verändern.
- [ ] QR-Kamera, QR-Bilder, mehrere Teile, App-Wechsel während einer Übertragung.
- [ ] VoiceOver, große Schrift, reduzierte Bewegung, Hoch-/Querformat, Bildschirmtastatur und iPad-Split-View.
- [ ] Lokale Stimmen mit/ohne Internet; fehlende Sprache darf keine externe Sprachanfrage auslösen.
- [ ] Zwei Fenster mit Lernrunden, Datenbank-Versionswechsel und wartendem Service-Worker-Update.

Dieser Branch baut ausschließlich die Webapp. Android-Quellen und Android-Workflows verbleiben auf `main` bzw. in der Historie. Die vollständige Geräteabnahme und große iOS-Archive sind vor einer uneingeschränkten Produktionsfreigabe erforderlich.
