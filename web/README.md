# VocabScan Web

Installierbare, lokale PWA mit React, TypeScript, Material UI, Dexie/IndexedDB und Vite. Ohne Konto, Backend, Werbung oder Tracker. Android-Referenz: `main` bei `fcc4bc1a1ea78ff37bde0ed02cf719a1cdeb817f`, Version 1.3.0 (22).

## Entwicklung

Node.js 24 LTS und npm verwenden. Alle folgenden Befehle in `web/`:

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

Entwicklung: `http://127.0.0.1:5173/vocabScan/`. Produktionsvorschau: `npm run preview` und `http://127.0.0.1:4173/vocabScan/`. Service Worker werden im Produktionsbuild geprüft. Der Entwicklungsserver ist kein Nachweis für Offlinefähigkeit.

## Funktionen

- Sprachlisten mit en/fr/de/la und allgemeinen Lernkarten; beide Lernrichtungen, Karteikarten und Antwortprüfung.
- Direkte FSRS-6-Portierung, Fällig-/Schwach-/Neu-/Alle-Filter, Kapitel, Tags, Favoriten, Importgruppen und Rundengrößen nach verschiedenen Karten.
- KI-Prompt-Generator ohne KI-Anfragen; Zwischenablage, Text, Dateiauswahl, strenge JSON-Prüfung, Vorschau und Duplikaterkennung.
- Ordner und Unterordner, globale Suche, Archiv, Listen duplizieren/zusammenführen, Karten kopieren/verschieben, Bearbeitung und letzte Löschung rückgängig machen.
- CSV, JSON, QR VS1/VS2 und ZIP Version 1–3. ZIP-Export als Version 3 erhält Lernfortschritte und Originalbilder.
- Lernrunde und JSON-Entwurf bleiben lokal gespeichert. Statistiken, Tagesziel und Lernkalender zählen Karten pro lokalem Kalendertag.
- Hell-/Dunkel-/Systemmodus, responsive Navigation, reduzierte Bewegung und tastaturbedienbare Oberfläche.

OCR, Dokumenten-, Foto- und PDF-Scanner entfallen. Bereits vorhandene Originalbilder und deren Zuordnungen bleiben in ZIP-Sicherungen erhalten. QR-Kamera und QR-Bildimport dienen dem Datenaustausch.

## Datenschutz und Datenverlust

Alle Lerndaten liegen im IndexedDB-Speicher des Browsers. GitHub Pages liefert nur Programmdateien. Es gibt keine externen Schrift-, Analyse- oder KI-Aufrufe. Markdown lädt keine externen Bilder und führt kein HTML aus. Aussprache nutzt ausschließlich lokale Gerätestimmen.

Browser können lokale Daten löschen; die Persistenzanfrage ist keine Sicherungsgarantie. ZIP regelmäßig in der Dateien-App sichern. ZIP ist unverschlüsselt. Wiederherstellen ersetzt den vollständigen Bestand erst nach Validierung und in einer Transaktion. Bei Fehlern findet kein automatisches Zurücksetzen der Datenbank statt.

Eine andere Domain, ein anderer Browser oder ein anderer Browser-/PWA-Speicherkontext kann einen eigenen Bestand haben. Für den Umzug ZIP verwenden. Es gibt keine automatische Synchronisierung zwischen Geräten.

## iPhone und iPad

Als Ausgangsbasis Safari/iOS/iPadOS 17 oder neuer verwenden; die endgültige Gerätefreigabe erfordert die [Gerätecheckliste](docs/testing.md). Über Safari → Teilen → „Zum Home-Bildschirm“ installieren. Den ersten vollständigen Ladevorgang abwarten, bis „Offline bereit“ erscheint.

Bei geschlossener PWA gibt es ohne Backend keine zuverlässige tägliche Benachrichtigung. Ein täglicher Kalendereintrag kann lokal exportiert werden. Lokale Stimmen sind geräteabhängig. Zwischenablage und Dateiteilen können eine Benutzeraktion verlangen; normales Einfügen und Dateiauswahl bleiben verfügbar.

## GitHub Pages

Es wird nur der Branch `webapp` verwendet. Kein Merge in `main` nötig. Der separate Workflow `.github/workflows/webapp.yml` führt Lint, Tests, Build und Browserprüfungen aus. Dieser Branch enthält keine Android-Workflows; diese gehören zum Android-Branch `main`.

Veröffentlichung nach Einrichtung:

1. Repository → Settings → Pages → Source **GitHub Actions** wählen.
2. Falls das Environment `github-pages` Branchbeschränkungen besitzt, `webapp` erlauben.
3. Repository-Variable `WEBAPP_PAGES_ENABLED` auf `true` setzen. Der nächste Push von Webänderungen nach `webapp` veröffentlicht nach erfolgreichen Prüfungen.
4. Falls GitHub den manuellen Workflow für diesen Branch anbietet, alternativ mit `publish: true` starten. Ein neuer Workflow ausschließlich außerhalb des Default-Branches wird in der manuellen Oberfläche möglicherweise noch nicht angeboten.

Erwartete URL: `https://kingmezzo.github.io/vocabScan/`. Vite-Base, Manifest und Service-Worker-Scope sind auf `/vocabScan/` festgelegt. Navigation verwendet Hash-Routen. Der Workflow ist bis zur expliziten Aktivierung ein Prüf-/Buildworkflow und erzeugt das herunterladbare Artefakt `webapp-dist`.

Webversion und nutzerverständliche Änderungen stehen in `package.json` bzw. `changelog.json`. Android-Versionsdateien gehören nicht zu diesem Branch.

Weitere Dokumentation: [Architektur](docs/architecture.md), [Formate](docs/compatibility.md), [Tests und offene Geräteabnahme](docs/testing.md).

## Getrennte lokale Entwicklung

Die Webapp wird im Worktree **vocabScan-web** bearbeitet, Android im benachbarten **vocabScan**. Für neue Entwicklungsaufgaben Web-Arbeitsbranches vom aktuellen **webapp** erstellen. [Arbeitsordner und Branchablauf](docs/worktrees.md).
