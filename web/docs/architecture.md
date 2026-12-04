# Architektur und Portierungsentscheidungen

## Schichten

- `domain/models.ts`: Android-Feldnamen und persistierte Richtungen 0/1; Sprach- und allgemeine Lernkarten.
- `domain/learning.ts`: direkter Port von FSRS, Antwortprüfung, Kandidatenwahl, Rundengröße, Statistik und Wissensstand. Die Auswahl wird vor dem Mischen festgelegt. Zufall ist für Tests injizierbar.
- `data/db.ts`: Dexie-Repository und transaktionale Schreiboperationen; Schema 1. Fortschritt besitzt den zusammengesetzten Schlüssel `[wordId+direction]`. Löschabhängigkeiten werden explizit behandelt, da IndexedDB keine SQL-Fremdschlüssel besitzt.
- `formats/`: strenge und versionierte Austauschadapter; weder Dexie-Interna noch Web-Sitzungen werden als Android-Backupdaten ausgegeben.
- `features/`: React-Oberfläche mit Material UI. Fachlogik bleibt außerhalb der Komponenten.
- `platform/`: Worker-Anbindung für ZIP-Verarbeitung. Dateidownload und lokale Sprache sind Browseradapter.

## Persistenz und Transaktionen

Bewertung, Fortschritt, Bewertungsprotokoll und Lernrundenstatus werden gemeinsam gespeichert. Sitzungs-ID und Versuchszähler verhindern doppelte oder veraltete Bewertungen. IndexedDB serialisiert überlappende Schreibtransaktionen auch über mehrere Fenster.

JSON-Import validiert vor dem Schreiben und dedupliziert innerhalb einer Transaktion. Beim Löschen wird die letzte betroffene Teilmenge mit Lernständen gesichert. Rückgängig fügt diese wieder ein und verändert zwischenzeitlich bearbeitete andere Karten nicht.

ZIP-Verarbeitung läuft im Worker. Größen werden anhand tatsächlich entpackter Bytes begrenzt, danach werden Referenzen und SHA-256-Prüfsummen geprüft. Das Repository ersetzt alle Tabellen einschließlich Bildern in einer atomaren Transaktion. Ein Fehler rollt das Ersetzen vollständig zurück. Das Archiv und der bisherige Bestand brauchen vorübergehend zusätzlichen Speicher. Metadaten, Archiv und Ergebnis bleiben bei der Verarbeitung im Speicher; sehr große zulässige Archive benötigen deshalb eine echte iOS-Geräteprüfung. Es wird keine Unterstützung beliebig großer Archive behauptet.

Eine zukünftige Datenbankänderung ergänzt eine neue Dexie-`version(...).stores(...).upgrade(...)`-Stufe mit Tests anhand alter Daten. Veröffentlichte Stufen nicht nachträglich verändern. Niemals nach einem Öffnungs-/Migrationsfehler `delete()` als Reparatur ausführen. Beim Versionswechsel schließen alte Fenster ihre Verbindung; vor weiterer Nutzung neu laden. Backups bleiben portabel und unabhängig von der IndexedDB-Schemaversion.

## Android-Semantik

Listen zusammenführen erhält Karten-IDs und Lernstände. Duplizieren erzeugt neue Karten-, Bild- und Gruppen-IDs und übernimmt Lernstände nur auf Wunsch. Einzelne Karten verschieben setzt deren Lernstand wie in der Android-Referenz zurück; kopierte Karten beginnen ebenfalls neu. Duplikate im Ziel bleiben unverändert.

Richtungen 0/1 beschreiben Kartenseiten, unabhängig von deren Sprachen. Allgemeine Lernkarten verwenden leere Sprachcodes. Die Antwortprüfung akzeptiert Artikelvarianten, zeigt Akzent-/Tippfehler als Abweichungen und erlaubt manuelles Anerkennen. Lernkarten verwenden „Gewusst“/„Nicht gewusst“, Vokabeln vier Bewertungen.

## PWA und Sicherheit

Alle Programmchunks einschließlich Worker, QR und Markdown werden vorgehalten. Der Service-Worker-Cache enthält Programmdateien, IndexedDB die Nutzerdaten. Cachebereinigung löscht keine Nutzerdaten. Updates verlangen Bestätigung; während einer Aktion oder aktiven Lernrunde bleibt die Aktualisierung gesperrt.

Keine Laufzeit-CDNs, Drittanbieter-Analyse oder Serverdatenbank. CSP beschränkt Ressourcen auf die eigene Herkunft und benötigte Blob-/Datenbilder. Importiertes HTML wird nicht ausgeführt. Kamera wird nur für QR nach Benutzeraktion geöffnet und beim Schließen beendet.

Das PWA-Plugin verwendet Workbox. Dessen Build-Abhängigkeit `glob` wird gezielt auf Version 15 begrenzt, weil die von Workbox angeforderte ältere Hauptversion bekannte Schwachstellen enthält. Diese Abweichung betrifft nur das Bauen und ist durch Produktionsbuild und Offline-Browsertests abgesichert.
