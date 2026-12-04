# VocabScan Web – Codex-Anweisungen

- Dieser Branch enthält ausschließlich die Webapp. Arbeite nur auf `webapp`; `main` und andere Branches nicht ändern oder zusammenführen. Kein Force-Push, keine Umschreibung der Git-Historie.
- Anwendung, Abhängigkeiten, Tests und ausführliche Dokumentation liegen unter `web/`. Befehle in diesem Verzeichnis ausführen. Nur der Webworkflow `.github/workflows/webapp.yml` gehört zu diesem Branch.
- Keine Android-App, Gradle-Konfigurationen oder Android-Workflows wieder hinzufügen. Die Android-Version bleibt auf `main` und in der Git-Historie erhalten.
- Keine lokalen Keystores, Sicherungen, Zugangsdaten oder ignorierten Maschinenkonfigurationen löschen oder committen. Kein `git clean` für die Branchbereinigung.
- Halte die Webapp kostenlos, ohne Konto, Backend, Tracker, Werbung oder eigene KI-Anfragen. Programmressourcen lokal ausliefern und Offline-Lernen erhalten.
- FSRS, Antwortprüfung, Lernplanung und Austauschformate kompatibel zur dokumentierten Android-Referenz halten. Quellen bei Bedarf lesend über Git abrufen, nicht wieder in diesen Branch übernehmen.
- Migrationen und Wiederherstellungen müssen transaktional sein. Bei Fehlern niemals automatisch den Datenbestand löschen. iOS-Speichergrenzen und sichere ZIP-Sicherungen berücksichtigen.
- Jede Funktion und Fehlerkorrektur nutzerverständlich unter der aktuellen Webversion in `web/changelog.json` dokumentieren. `versionName` mit `web/package.json` synchron halten. Reine Repository-/Dokumentationsänderungen dokumentieren, ohne daraus eine neue Nutzerfunktion zu machen.
- Vor Commit geeignete Prüfungen ausführen: `npm run lint`, `npm test`, `npm run build`, bei geänderten Nutzerabläufen oder Build-/PWA-Konfigurationen zusätzlich `npm run test:e2e`. Secrets und unerwünschte Artefakte vor dem Commit prüfen.
- Autorisierte Änderungen auf `webapp` committen und pushen; abschließend Änderungen und Prüfergebnisse knapp zusammenfassen. Weitere Details: `web/AGENTS.md` und `web/README.md`.
