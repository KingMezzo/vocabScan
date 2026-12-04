# Tests und Geräteabnahme

## Automatisierte Prüfungen

`npm run lint`, `npm test`, `npm run build`, `npm run test:e2e` im Verzeichnis `web/`. Browserprüfungen verwenden den Produktionsbuild unter `/vocabScan/`, einschließlich echtem Service Worker und ZIP-Worker. Chromium, Firefox und WebKit werden getrennt ausgeführt. Gerätedarstellung von iPhone 13 in WebKit ist eine Emulation und keine physische iPhone-Abnahme.

Die Vitest-Suite prüft 140 FSRS-Fälle gegen den unveränderten Kotlin-Code sowie Antwortregeln, Lernplanung, Kalenderzählung, CSV-Generationen, JSON-Grenzen, QR-Übertragung, ZIP-Integrität und transaktionale Repository-Operationen. Ein erzwungener Schreibfehler prüft, dass beim Wiederherstellen der alte Bestand und Einstellungen erhalten bleiben. Parallele Bewertungen dürfen nur einmal gespeichert werden.

## FSRS-Referenz regenerieren

`tests/reference/Reference.kt` gemeinsam mit den **unveränderten** Dateien `app/src/main/java/de/vocabscan/learn/FsrsScheduler.kt` und `AnswerChecker.kt` mit Kotlin 2.2.21 kompilieren, zum Beispiel mit lokal installiertem `kotlinc`:

```sh
kotlinc ../app/src/main/java/de/vocabscan/learn/FsrsScheduler.kt ../app/src/main/java/de/vocabscan/learn/AnswerChecker.kt tests/reference/Reference.kt -include-runtime -d test-results/reference.jar
java -jar test-results/reference.jar > tests/reference/fsrs.json
```

`test-results/` bei Bedarf vorher erstellen. Alternativ kann `org.jetbrains.kotlin.cli.jvm.K2JVMCompiler` aus dem vorhandenen lokalen Gradle-Cache aufgerufen werden. Keine Android-Dateien dafür verändern. Den erzeugten JSON-Diff prüfen und anschließend Vitest ausführen. Die Referenz umfasst neue Karten, Grenzwerte, alle Bewertungen, negative Zeitdifferenz, dieselben Tage, exakt einen Tag, drei Tage und ein Jahr.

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

Android-Builds werden für diese isolierte Webänderung nicht verändert oder neu konfiguriert. Bestehende Android-Workflows bleiben bytegleich. Die vollständige Geräteabnahme und große iOS-Archive sind vor einer uneingeschränkten Produktionsfreigabe erforderlich.
