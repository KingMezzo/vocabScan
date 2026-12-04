# VocabScan Web

Dieser Branch `webapp` enthält die eigenständige Progressive Web App von VocabScan: lokal, offline nutzbar und ohne Konto, Backend, Werbung oder Tracker. Die Android-App wird auf dem Branch [`main`](https://github.com/KingMezzo/vocabScan/tree/main) weitergeführt.

## Starten

Node.js 24 LTS und npm verwenden:

```sh
cd web
npm ci
npm run dev
```

Lokale Adresse: `http://127.0.0.1:5173/vocabScan/`.

## Inhalt dieses Branches

- [`web/`](web/): React-/TypeScript-Anwendung, Ressourcen, Tests und Projektkonfiguration.
- [Webapp-Dokumentation](web/README.md): Funktionen, Entwicklung, Datenschutz und GitHub Pages.
- [Architektur](web/docs/architecture.md), [Austauschformate](web/docs/compatibility.md), [Tests und Geräteabnahme](web/docs/testing.md).
- [Changelog](web/changelog.json): Änderungen der Webapp.
- [Web-CI und Pages](.github/workflows/webapp.yml): eigenständige Prüfungen und optionales Deployment.
- [Codex-Anweisungen](AGENTS.md): Regeln für Arbeiten ausschließlich in diesem Branch.

## Prüfen

Im Verzeichnis `web/`:

```sh
npm run lint
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

Die Android-Historie bleibt unverändert zugänglich. Die Webtests benötigen keine lokalen Android-Quelldateien. Nur zur optionalen Neuerzeugung der FSRS-Vergleichsdaten werden historische Quellen über Git gelesen.

Die Branchbereinigung entfernt Android-Quellen, Gradle, APK-Workflows, Android-Versionsdaten und Android-Dokumentation ausschließlich aus `webapp`. Webapp-Code und Datenformate bleiben erhalten; lokale private Schlüssel und Sicherungen werden nicht entfernt.

## Lokale Arbeitsordner

Android und Web verwenden getrennte lokale Git Worktrees: **vocabScan** für Android und **vocabScan-web** für die Webapp. Für Webaufgaben den Ordner **vocabScan-web** in Codex öffnen. Einrichtung und zukünftiger Branchablauf: [Worktree-Anleitung](web/docs/worktrees.md).
