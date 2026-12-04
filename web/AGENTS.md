# VocabScan Web

- Nur auf `webapp` arbeiten. Android, Gradle und vorhandene Workflows unverändert lassen.
- Die vom Nutzer genehmigte Web-Changelog-Ausnahme gilt: jede Funktion und Fehlerkorrektur nutzerverständlich in `web/changelog.json` dokumentieren, Version mit `web/package.json` synchron halten.
- Android-Referenz: main fcc4bc1a1ea78ff37bde0ed02cf719a1cdeb817f, 1.3.0 (22).
- Fachlogik und Austauschformate anhand der Android-Quellen prüfen. Keine eigenen KI-Anfragen, Konten, Telemetrie oder externen Laufzeitressourcen.
- Datenbankmigrationen und Wiederherstellungen müssen transaktional sein. Niemals bei einem Fehler automatisch Daten löschen.
- Vor Commit: `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`; unveränderte Android-Dateien und Secrets prüfen.
