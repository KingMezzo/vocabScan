# VocabScan Web

- Die Root-Anweisungen in `../AGENTS.md` beachten. Dieser Branch enthält ausschließlich die Webapp; Code und Dokumentation bleiben unter `web/`.
- Die vom Nutzer genehmigte Web-Changelog-Ausnahme gilt: jede Funktion und Fehlerkorrektur nutzerverständlich in `web/changelog.json` dokumentieren, Version mit `web/package.json` synchron halten.
- Android-Referenz: main fcc4bc1a1ea78ff37bde0ed02cf719a1cdeb817f, 1.3.0 (22).
- Fachlogik und Austauschformate anhand der dokumentierten Android-Referenz prüfen. Historische Quellen bei Bedarf mit `git show` lesend abrufen; keine Android-Dateien in diesem Branch voraussetzen oder hinzufügen. Keine eigenen KI-Anfragen, Konten, Telemetrie oder externen Laufzeitressourcen.
- Datenbankmigrationen und Wiederherstellungen müssen transaktional sein. Niemals bei einem Fehler automatisch Daten löschen.
- Prüfungen und Commit-Regeln gemäß Root-Anweisungen; Webversion, Datenkompatibilität und Secrets prüfen. Keine Änderungen anderer Branches und kein Force-Push.
