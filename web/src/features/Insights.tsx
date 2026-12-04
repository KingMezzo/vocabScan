import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  FormControlLabel,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import SettingsBrightnessOutlined from "@mui/icons-material/SettingsBrightnessOutlined";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import InstallMobileOutlined from "@mui/icons-material/InstallMobileOutlined";
import NotificationsNoneOutlined from "@mui/icons-material/NotificationsNoneOutlined";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import { ChoiceGroup, ChoiceTile, MoreOptions } from "./Visuals";
import ShieldOutlined from "@mui/icons-material/ShieldOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import { useApp } from "../app/context";
import { db } from "../data/db";
import { localDay, statistics } from "../domain/learning";
import type { BackupResult } from "../formats/backup";
import { importBackup, exportBackup } from "../platform/backup";
import { Confirm, download, PageTitle } from "./Common";
import changelog from "../../changelog.json";
export function Insights() {
  const { data, settings, navigate } = useApp(),
    [month, setMonth] = useState(
      () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    ),
    [selected, setSelected] = useState(localDay(Date.now()));
  const stats = statistics(data, Date.now()),
    days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(),
    offset = (month.getDay() + 6) % 7;
  return (
    <>
      <PageTitle title="Fortschritt" />
      <Box className="three-grid">
        {[
          [stats.today + "/" + settings.dailyGoal, "Heute gelernt"],
          [stats.streak, "Tage in Folge"],
          [stats.studiedWords + "/" + stats.totalWords, "Karten gelernt"],
        ].map(([n, l]) => (
          <Card key={l} className="stat" variant="outlined">
            <Typography className="stat-number">{n}</Typography>
            <Typography variant="body2" color="text.secondary">
              {l}
            </Typography>
          </Card>
        ))}
      </Box>
      <Stack direction="row" gap={1} sx={{ my: 2 }}>
        <Chip label={`${stats.totalReviews} Bewertungen`} />
        <Chip
          label={
            stats.goodOrEasyPercent === null
              ? "Noch keine Erfolgsquote"
              : `${stats.goodOrEasyPercent} % Gut oder Leicht`
          }
        />
      </Stack>
      <Typography variant="body2" color="text.secondary">
        Für dein Tagesziel zählt jede Karte pro Kalendertag einmal, unabhängig
        von Richtung und Wiederholungen. Die Erfolgsquote berücksichtigt die
        letzten 30 Kalendertage aktiver Listen.
      </Typography>
      <Card variant="outlined" sx={{ p: 3, my: 3 }}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ mb: 2 }}
        >
          <Button
            aria-label="Vorheriger Monat"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
            }
          >
            Zurück
          </Button>
          <Typography variant="h6">
            {month.toLocaleDateString("de", { month: "long", year: "numeric" })}
          </Typography>
          <Button
            aria-label="Nächster Monat"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
            }
          >
            Weiter
          </Button>
        </Stack>
        <Box className="calendar">
          {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => (
            <Typography key={d} variant="caption" textAlign="center">
              {d}
            </Typography>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <span key={"blank" + i} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const day = localDay(
                +new Date(month.getFullYear(), month.getMonth(), i + 1),
              ),
              count = stats.counts.get(day) ?? 0;
            return (
              <Box
                component="button"
                className={"calendar-day" + (count ? " active" : "")}
                key={day}
                onClick={() => setSelected(day)}
                sx={{
                  color: "text.primary",
                  bgcolor: "background.paper",
                  font: "inherit",
                  cursor: "pointer",
                  outline: selected === day ? "2px solid #414fbd" : undefined,
                }}
                aria-label={`${i + 1}. ${month.toLocaleDateString("de", { month: "long" })}: ${count} Karten`}
              >
                <div>{i + 1}</div>
                {count ? (
                  <Typography variant="caption">{count}</Typography>
                ) : null}
              </Box>
            );
          })}
        </Box>
        <Typography sx={{ mt: 2 }}>
          {selected}: {stats.counts.get(selected) ?? 0} verschiedene Karten
          gelernt.
        </Typography>
      </Card>
      <Typography variant="h6" sx={{ mb: 2 }}>
        Aktive Listen
      </Typography>
      <Stack gap={1}>
        {data.decks
          .filter((d) => !d.isArchived)
          .map((d) => {
            const words = data.words.filter((w) => w.deckId === d.id),
              studied = new Set(
                data.progress
                  .filter((p) => p.reviews > 0)
                  .map((p) => p.wordId)
                  .concat(data.logs.map((l) => l.wordId)),
              );
            return (
              <Card variant="outlined" key={d.id} sx={{ p: 2 }}>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Box>
                    <Typography fontWeight={650}>{d.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {words.filter((w) => studied.has(w.id)).length} von{" "}
                      {words.length} Karten gelernt
                    </Typography>
                  </Box>
                  <Button onClick={() => navigate("learn/" + d.id)}>
                    Lernen
                  </Button>
                </Stack>
              </Card>
            );
          })}
      </Stack>
    </>
  );
}
export function Settings() {
  const { data, settings, run, notify, session, busy } = useApp();
  const [storage, setStorage] = useState<StorageEstimate>(),
    [persistent, setPersistent] = useState<boolean>(),
    [backup, setBackup] = useState<BackupResult>(),
    [backupName, setBackupName] = useState(""),
    [lastBackup, setLastBackup] = useState<number>();
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    void navigator.storage?.estimate().then(setStorage);
    void navigator.storage?.persisted?.().then(setPersistent);
    void db
      .setting<number | undefined>("lastBackup", undefined)
      .then(setLastBackup);
  }, []);
  const save = async () => {
    const blob = await exportBackup(await db.snapshot(), await db.settings());
    download(blob, `vocabscan-${new Date().toISOString().slice(0, 10)}.zip`);
    await db.meta.put({ key: "lastBackup", value: Date.now() });
    setLastBackup(Date.now());
    notify(
      "ZIP-Datei erstellt. Prüfe, dass sie in deinen Dateien gespeichert wurde.",
    );
  };
  return (
    <>
      <PageTitle title="Einstellungen" />
      <Card variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6">Darstellung & Lernen</Typography>
        <Stack gap={3} sx={{ my: 2 }}>
          <ChoiceGroup label="Erscheinungsbild">
            {(
              [
                ["SYSTEM", "System", <SettingsBrightnessOutlined />],
                ["LIGHT", "Hell", <LightModeOutlined />],
                ["DARK", "Dunkel", <DarkModeOutlined />],
              ] as const
            ).map(([theme, label, icon]) => (
              <ChoiceTile
                key={theme}
                label={label}
                icon={icon}
                selected={settings.theme === theme}
                onClick={() =>
                  void run(() => db.setSettings({ ...settings, theme }))
                }
              />
            ))}
          </ChoiceGroup>
          <ChoiceGroup label="Tagesziel · Karten" compact>
            {[...new Set([5, 10, 15, 20, 30, 50, 100, settings.dailyGoal])]
              .sort((a, b) => a - b)
              .map((dailyGoal) => (
                <Button
                  key={dailyGoal}
                  variant={
                    settings.dailyGoal === dailyGoal ? "contained" : "outlined"
                  }
                  aria-pressed={settings.dailyGoal === dailyGoal}
                  onClick={() =>
                    void run(() => db.setSettings({ ...settings, dailyGoal }))
                  }
                >
                  {dailyGoal}
                </Button>
              ))}
          </ChoiceGroup>
        </Stack>
        <FormControlLabel
          control={
            <Switch
              checked={settings.reminders}
              onChange={(e) =>
                void run(() =>
                  db.setSettings({ ...settings, reminders: e.target.checked }),
                )
              }
            />
          }
          label={
            <span className="list-option">
              <NotificationsNoneOutlined />
              Lernhinweis beim Öffnen
            </span>
          }
        />
        <Typography variant="body2" color="text.secondary">
          Hinweise erscheinen nur bei geöffneter App. Für eine tägliche
          Erinnerung nutze den Kalender.
        </Typography>
        <Button
          startIcon={<CalendarMonthOutlined />}
          onClick={() => {
            const lines = [
              "BEGIN:VCALENDAR",
              "VERSION:2.0",
              "PRODID:-//VocabScan//Lernen//DE",
              "BEGIN:VEVENT",
              "UID:" + crypto.randomUUID() + "@vocabscan",
              "DTSTAMP:" +
                new Date().toISOString().replace(/[-:]|\.\d{3}/g, ""),
              "DTSTART:" +
                new Date().toISOString().slice(0, 10).replaceAll("-", "") +
                "T180000",
              "DURATION:PT10M",
              "RRULE:FREQ=DAILY",
              "SUMMARY:Zeit für VocabScan",
              "DESCRIPTION:Öffne VocabScan und wiederhole deine Karten.",
              "END:VEVENT",
              "END:VCALENDAR",
            ];
            download(
              new Blob([lines.join("\r\n") + "\r\n"], {
                type: "text/calendar",
              }),
              "vocabscan-erinnerung.ics",
            );
          }}
        >
          Kalender-Erinnerung speichern
        </Button>
      </Card>
      <Card variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Sicherungen
        </Typography>
        <Alert severity={!lastBackup ? "warning" : "info"}>
          Deine Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig als
          ZIP-Datei, besonders vor dem Löschen von Browserdaten oder einem
          Gerätewechsel.
        </Alert>
        <Typography color="text.secondary" sx={{ my: 2 }}>
          {lastBackup
            ? "Letzte ZIP erstellt: " +
              new Date(lastBackup).toLocaleString("de")
            : "Noch keine ZIP-Sicherung erstellt."}
        </Typography>
        <Stack direction="row" flexWrap="wrap" gap={1}>
          <Button
            variant="contained"
            startIcon={<DownloadOutlined />}
            disabled={busy}
            onClick={() => void run(save)}
          >
            ZIP-Sicherung erstellen
          </Button>
          <Button
            startIcon={<UploadFileOutlined />}
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            ZIP wiederherstellen
          </Button>
          <input
            ref={fileRef}
            hidden
            type="file"
            accept=".zip,application/zip"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file)
                void run(async () => {
                  if (file.size > 350 * 1024 * 1024)
                    throw new Error("Sicherung ist zu groß.");
                  const result = await importBackup(file);
                  const estimate = await navigator.storage?.estimate();
                  const bytes =
                    result.data.pages.reduce((n, p) => n + p.image.size, 0) +
                    20 * 1024 * 1024;
                  if (
                    estimate?.quota &&
                    estimate?.usage &&
                    estimate.quota - estimate.usage < bytes
                  )
                    throw new Error(
                      "Zu wenig freier Speicher. Dein bisheriger Bestand bleibt erhalten.",
                    );
                  setBackup(result);
                  setBackupName(file.name);
                });
              e.target.value = "";
            }}
          />
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          ZIP enthält Listen, beide Lernrichtungen, Bewertungen und
          Originalbilder. Die Datei ist unverschlüsselt. Eine Wiederherstellung
          ersetzt den gesamten aktuellen Bestand.
        </Typography>
        <Button
          onClick={() =>
            void run(async () =>
              download(
                new Blob([await db.exportCsv()], {
                  type: "text/csv;charset=utf-8",
                }),
                "vocabscan.csv",
              ),
            )
          }
        >
          Alle Listen als CSV exportieren
        </Button>
        <Button
          onClick={() =>
            void run(
              () => db.undoDelete(),
              "Letzte Löschung rückgängig gemacht.",
            )
          }
        >
          Letzte Löschung rückgängig
        </Button>
      </Card>
      <Card variant="outlined" sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Offline & Speicher
        </Typography>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Chip label={`${data.words.length} Karten`} />
          <Chip label={`${data.pages.length} Originalbilder`} />
          <Chip
            label={
              persistent
                ? "Dauerhafter Speicher gewährt"
                : "Speicherung nach Browserregeln"
            }
          />
        </Stack>
        {storage ? (
          <Typography color="text.secondary" sx={{ my: 2 }}>
            {Math.round((storage.usage ?? 0) / 1024 / 1024)} MB belegt
            {storage.quota
              ? " · ca. " +
                Math.round(storage.quota / 1024 / 1024) +
                " MB Browserlimit"
              : ""}
          </Typography>
        ) : null}
        <Button
          onClick={() =>
            void run(async () => {
              const granted = await navigator.storage?.persist?.();
              setPersistent(granted);
              notify(
                granted
                  ? "Dauerhafter Speicher wurde gewährt."
                  : "Der Browser entscheidet über dauerhaften Speicher. ZIP-Sicherungen bleiben wichtig.",
              );
            })
          }
        >
          Dauerhaften Speicher anfragen
        </Button>
        <MoreOptions
          label="App installieren & offline nutzen"
          icon={<InstallMobileOutlined />}
        >
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Auf iPhone und iPad: Öffne das Teilen-Menü in Safari und wähle „Zum
            Home-Bildschirm“. Warte vor dem ersten Offline-Start auf „Offline
            bereit“. Ein Domain- oder Browserwechsel übernimmt den Datenbestand
            nicht automatisch.
          </Typography>
        </MoreOptions>
      </Card>
      <Card variant="outlined" sx={{ p: 3 }}>
        <Stack direction="row" gap={1} alignItems="center">
          <ShieldOutlined color="primary" />
          <Typography variant="h6">Datenschutz</Typography>
        </Stack>
        <Typography color="text.secondary" sx={{ my: 2 }}>
          Kein Konto, keine Werbung, keine Tracker und keine eigenen
          KI-Anfragen. Programmdateien werden von GitHub Pages geladen;
          Lerninhalte und Fortschritt bleiben in deinem Browser. Die Aussprache
          verwendet ausschließlich lokal verfügbare Stimmen.
        </Typography>
        <Divider sx={{ my: 2 }} />
        <Typography variant="subtitle2">
          VocabScan Web {changelog.versionName}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Android-Referenz: 1.3.0 (22) · main fcc4bc1
        </Typography>
        <MoreOptions label="Änderungen dieser Version" icon={<InfoOutlined />}>
          <Box component="ul" sx={{ pl: 2.5 }}>
            {changelog.changelog.map((s) => (
              <li key={s}>
                <Typography variant="body2" sx={{ my: 1 }}>
                  {s}
                </Typography>
              </li>
            ))}
          </Box>
        </MoreOptions>
      </Card>
      <Confirm
        open={!!backup}
        title="Gesamten Bestand ersetzen?"
        onClose={() => setBackup(undefined)}
        onConfirm={() =>
          void run(async () => {
            await db.restore(backup!.data, backup!.settings);
            setBackup(undefined);
          }, "Sicherung vollständig wiederhergestellt.")
        }
      >
        {backup ? (
          <>
            <Typography>{backupName}</Typography>
            <Typography sx={{ my: 2 }}>
              {backup.data.decks.length} Listen, {backup.data.words.length}{" "}
              Karten, {backup.data.logs.length} Bewertungen und{" "}
              {backup.data.pages.length} Bilder.
            </Typography>
            <Alert severity="warning">
              Dein aktueller Bestand wird ersetzt. Erstelle vorher eine
              ZIP-Sicherung.
            </Alert>
            <Button disabled={busy} onClick={() => void run(save)}>
              Aktuellen Bestand zuerst sichern
            </Button>
            {session && !session.endedAt ? (
              <Typography>Die laufende Lernrunde wird geschlossen.</Typography>
            ) : null}
          </>
        ) : null}
      </Confirm>
    </>
  );
}
