Bereite das lokale Android-Projekt vocabScan vollständig für GitHub und die bereits eingerichteten GitHub Actions vor.

- Prüfe das gesamte Projekt und das bestehende Repository `https://github.com/KingMezzo/vocabScan`.
- Überarbeite die `.gitignore`. Schließe Build-Artefakte, Caches, lokale IDE-Konfigurationen, `local.properties`, Keystores, Zugangsdaten und andere sensible Dateien aus.
- Entferne überflüssige lokale Build- und Signing-Konfigurationen, die aufgrund der Cloud-Signierung nicht mehr benötigt werden. Lösche niemals den originalen Keystore oder wichtige Sicherungen.
- Stelle sicher, dass sämtliche benötigten Quelldateien, Ressourcen, Gradle-Dateien und der Gradle Wrapper eingecheckt werden.
- Passe Gradle an die bestehenden CI- und Release-Workflows an, insbesondere für `-PunsignedRelease=true`.
- Konfiguriere Debug-Builds mit `applicationIdSuffix = ".debug"`, `versionNameSuffix = "-dev"` und dem App-Namen „VocabScan DEV“, sodass beide Varianten parallel installierbar sind. Deaktiviere die Updateprüfung in Debug-Builds.
- Erhalte die bestehende Release-Application-ID und Update-Kompatibilität.
- Die Repository Secrets und GitHub Actions sind bereits eingerichtet. Nutze diese und ändere die Workflows nur, wenn technisch notwendig.
- Führe Unit-Tests, Lint, Debug-Build und unsignierten Release-Build lokal aus.
- Prüfe vor dem Commit sorgfältig, dass keine Secrets veröffentlicht werden.
- Erhalte bestehende Repository-Dateien und die Git-Historie. Committe und pushe anschließend alle notwendigen Änderungen auf den vom Nutzer beauftragten Branch. `main` nur auf ausdrücklichen Wunsch ändern. Kein Force-Push.

Halte das Projekt schlank. Keine unnötigen Abhängigkeiten, Automatisierungen oder strukturellen Änderungen.

Fasse abschließend kurz zusammen, welche Dateien hinzugefügt, geändert oder entfernt wurden und ob alle Builds erfolgreich waren.

## Changelog bei jeder Änderung

- Jeden Fehlerfix und jede neue Funktion in `app/src/main/assets/changelog.json` unter der aktuellen App-Version festhalten: pro Änderung ein verständlicher Stichpunkt bzw. Satz aus Sicht der Nutzer, ohne Entwicklerjargon. Diese Regel gilt auch für alle zukünftigen Änderungen.
- `versionCode` und `versionName` im Changelog mit `app/build.gradle.kts` synchron halten.
