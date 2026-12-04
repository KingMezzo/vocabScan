# Lokale Arbeitsordner mit Git Worktrees

Es bleibt bei einem GitHub-Repository: `KingMezzo/vocabScan`. Zwei lokale Worktrees trennen Android- und Webentwicklung. Beide verwenden dieselbe Git-Historie und dieselben Remotes, haben aber eigene Dateien, lokale Änderungen, Abhängigkeiten und Buildverzeichnisse.

## Eingerichtete Struktur

```text
androidApps/
├── vocabScan/       Android-Worktree, zunächst main
│   ├── app/
│   ├── gradle/
│   └── lokale Android-Caches und private Signing-Dateien
└── vocabScan-web/   Web-Worktree, zunächst webapp
    ├── AGENTS.md
    ├── README.md
    └── web/
        ├── src/
        ├── tests/
        └── node_modules/   lokal, nicht versioniert
```

Die Android-Hauptarbeitskopie enthält `.git/`. Der verknüpfte Web-Worktree enthält stattdessen eine `.git`-Verweisdatei. Diese nicht bearbeiten oder löschen. Auch den Android-Hauptordner nicht manuell löschen oder verschieben: Er enthält die gemeinsam verwendeten Git-Daten. Zum späteren Verschieben oder Entfernen eines Worktrees die Git-Worktree-Befehle verwenden.

Das Einrichten hat den vorhandenen lokalen `main` ausschließlich auf den bereits veröffentlichten `origin/main` vorgespult. Es wurden weder neue Android-Commits erstellt noch Änderungen nach `main` gepusht. Private Schlüssel, Sicherungen und Android-Caches verbleiben im Android-Ordner. Die vorhandenen Web-Abhängigkeiten, Buildausgaben und Testberichte wurden in den Web-Worktree verschoben.

## In Codex oder einem Editor öffnen

- Android-Aufgaben: Projektordner **vocabScan** öffnen; dort gelten dessen Android-Anweisungen.
- Webaufgaben: Projektordner **vocabScan-web** öffnen; dort gelten die Web-Anweisungen. npm-Befehle im Unterordner **web** ausführen.
- Ein bereits im Android-Ordner geöffneter Codex-Workspace wechselt durch `git worktree add` nicht automatisch in den neuen Ordner. Für die nächste Webaufgabe den Webordner als Projekt öffnen, damit Kontext und Schreibberechtigungen dazu passen.

Statuskontrolle in einem der Worktrees:

```sh
git worktree list
git branch --show-current
git status --short
```

## Neue Webänderung beginnen

Im **Web-Worktree** bei sauberem Arbeitsverzeichnis:

```sh
git fetch origin webapp
git switch webapp
git merge --ff-only origin/webapp
git switch -c web-feature/beispiel
```

Für Fehlerkorrekturen beispielsweise `web-fix/importfehler` verwenden. Der Branch `webapp` kann wegen des bestehenden gleichnamigen Branches nicht als Präfix `webapp/...` für weitere Branches genutzt werden. Derselbe Branch kann normalerweise nur in einem Worktree gleichzeitig ausgecheckt sein.

Im Unterverzeichnis `web/` arbeiten und prüfen:

```sh
npm run dev
npm run lint
npm test
npm run build
npm run test:e2e
```

Danach den Arbeitsbranch committen und pushen; Pull Request mit Ziel `webapp` öffnen. Erst nach Nutzerfreigabe zusammenführen. `main` bleibt ausschließlich für Android.

## Lokal und auf GitHub

- Die Worktree-Einrichtung selbst ist lokal; andere Rechner müssen ihre Arbeitsordner separat einrichten.
- Commits und Branches werden erst durch Push auf GitHub veröffentlicht.
- `node_modules`, Buildausgaben, Caches und private Signing-Dateien bleiben ignoriert und werden nicht durch einen normalen Push übertragen.
- `git clean` oder pauschale Löschbefehle nicht zum Aufräumen benutzen. Unversionierte Schlüssel und Sicherungen müssen erhalten bleiben.

Worktrees organisieren die lokale Entwicklung. Sie richten keine Cloudflare-Vorschauen ein und aktivieren kein GitHub-Pages-Hosting. Der vorhandene Webworkflow prüft Pull Requests nach `webapp`; das optionale stabile Pages-Deployment ist in der [Web-README](../README.md#github-pages) beschrieben. Automatische PR-Vorschauen benötigen eine gesonderte Einrichtung.
