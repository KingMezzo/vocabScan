import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Divider,
  MenuItem,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from "@mui/material";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import { useApp } from "../app/context";
import { db } from "../data/db";
import { decodeJson, aiPrompt } from "../formats/json";
import { decodeCardText } from "../formats/csv";
import {
  compatible,
  pairKey,
  type DeckType,
  type SharedDeck,
} from "../domain/models";
import { LanguageSelect } from "./Library";
import { Markdown, PageTitle } from "./Common";
import { QrDialog } from "./Qr";
export function Import() {
  const { data, route, run, navigate, notify, busy } = useApp(),
    initialTarget = data.decks.find((d) => d.id === route.split("/")[1]);
  const [targetId, setTargetId] = useState(initialTarget?.id ?? ""),
    [type, setType] = useState<DeckType>(initialTarget?.type ?? "SPRACHE"),
    [source, setSource] = useState(initialTarget?.language || "en"),
    [target, setTarget] = useState(initialTarget?.targetLanguage || "de"),
    [count, setCount] = useState(20),
    [detail, setDetail] = useState<
      "BULLETS" | "SHORT_SENTENCES" | "DETAILED_SENTENCES"
    >("SHORT_SENTENCES"),
    [step, setStep] = useState(0),
    [text, setText] = useState(""),
    [draftLoaded, setDraftLoaded] = useState(false),
    [promptVisible, setPromptVisible] = useState(false),
    [qr, setQr] = useState(false),
    [qrDeck, setQrDeck] = useState<SharedDeck>(),
    [folderId, setFolderId] = useState(""),
    [delimiter, setDelimiter] = useState(";"),
    [cardText, setCardText] = useState(""),
    [csvText, setCsvText] = useState("");
  const targetDeck = data.decks.find((d) => d.id === targetId);
  useEffect(() => {
    let live = true;
    void db.setting("importDraft", "").then((saved) => {
      if (live) {
        setText(saved);
        setDraftLoaded(true);
      }
    });
    return () => {
      live = false;
    };
  }, []);
  const prompt = useMemo(
    () =>
      aiPrompt(type, source, target, Math.max(4, Math.min(60, count)), detail),
    [type, source, target, count, detail],
  );
  const parsed = useMemo(() => {
    if (qrDeck) return { shared: qrDeck };
    if (!text.trim()) return {};
    try {
      return { shared: decodeJson(text) };
    } catch (e) {
      return { error: (e as Error).message };
    }
  }, [text, qrDeck]);
  const preview = parsed.shared;
  const duplicateInfo = useMemo(() => {
    if (!preview) return { unique: 0, skipped: 0 };
    const seen = new Set(
      data.words
        .filter((w) => w.deckId === targetId)
        .map((w) => pairKey(w.term, w.translation)),
    );
    let unique = 0;
    for (const w of preview.words) {
      const key = pairKey(w.term, w.translation);
      if (!seen.has(key)) {
        unique++;
        seen.add(key);
      }
    }
    return { unique, skipped: preview.words.length - unique };
  }, [preview, data.words, targetId]);
  const updateText = (value: string) => {
    setText(value);
    setQrDeck(undefined);
    void db.meta
      .put({ key: "importDraft", value })
      .catch(() =>
        notify(
          "Dein Entwurf konnte nicht gespeichert werden. Kopiere ihn vor dem Schließen zur Sicherheit.",
        ),
      );
  };
  return (
    <>
      <PageTitle
        eyebrow="Aus Materialien wird Wissen"
        title="Dein KI-Import"
        subtitle="Du wählst deinen KI-Chat. VocabScan übernimmt das Sortieren und Lernen."
      />
      <Stepper activeStep={step} alternativeLabel sx={{ mb: 4 }}>
        {["Prompt kopieren", "Antwort einfügen", "Karten prüfen"].map(
          (s, i) => (
            <Step key={s}>
              <StepLabel onClick={() => setStep(i)} sx={{ cursor: "pointer" }}>
                {s}
              </StepLabel>
            </Step>
          ),
        )}
      </Stepper>
      <Card
        variant="outlined"
        sx={{ p: { xs: 2.5, sm: 4 }, borderRadius: "24px" }}
      >
        <TextField
          select
          label="Importziel"
          value={targetId}
          onChange={(e) => {
            setTargetId(e.target.value);
            const d = data.decks.find((d) => d.id === e.target.value);
            if (d) {
              setType(d.type);
              setSource(d.language || "en");
              setTarget(d.targetLanguage || "de");
            }
          }}
          sx={{ mb: 3 }}
        >
          <MenuItem value="">Neue Liste anlegen</MenuItem>
          {data.decks
            .filter((d) => !d.isArchived)
            .map((d) => (
              <MenuItem key={d.id} value={d.id}>
                {d.name}
              </MenuItem>
            ))}
        </TextField>
        {step === 0 ? (
          <>
            <Box className="deck-icon">
              <AutoAwesomeOutlined />
            </Box>
            <Typography variant="h5">
              Gib deinem KI-Chat die passende Anleitung.
            </Typography>
            <Typography color="text.secondary" sx={{ my: 2 }}>
              Öffne deinen KI-Chat und füge dort deine Lernmaterialien hinzu.
              Kopiere anschließend diesen Prompt in denselben Chat. VocabScan
              versendet selbst keine Materialien oder KI-Anfragen.
            </Typography>
            <TextField
              select
              label="Kartenart"
              value={type}
              disabled={!!targetDeck}
              onChange={(e) => setType(e.target.value as DeckType)}
            >
              <MenuItem value="SPRACHE">Vokabeln</MenuItem>
              <MenuItem value="LERNKARTEN">Lernkarten</MenuItem>
            </TextField>
            {type === "SPRACHE" ? (
              <Stack direction="row" gap={2} sx={{ mt: 2 }}>
                <LanguageSelect
                  label="Vorderseite"
                  value={source}
                  onChange={setSource}
                />
                <LanguageSelect
                  label="Rückseite"
                  value={target}
                  onChange={setTarget}
                />
              </Stack>
            ) : (
              <Stack gap={2} sx={{ mt: 2 }}>
                <TextField
                  label="Ungefähre Kartenanzahl"
                  type="number"
                  value={count}
                  slotProps={{ htmlInput: { min: 4, max: 60 } }}
                  onChange={(e) => setCount(Number(e.target.value))}
                />
                <TextField
                  select
                  label="Antwortstil"
                  value={detail}
                  onChange={(e) => setDetail(e.target.value as typeof detail)}
                >
                  <MenuItem value="BULLETS">Stichpunkte</MenuItem>
                  <MenuItem value="SHORT_SENTENCES">Kurze Sätze</MenuItem>
                  <MenuItem value="DETAILED_SENTENCES">
                    Detaillierte Sätze
                  </MenuItem>
                </TextField>
              </Stack>
            )}
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mt: 3 }}>
              <Button
                variant="contained"
                startIcon={<ContentCopyOutlined />}
                onClick={() =>
                  void run(async () => {
                    try {
                      await navigator.clipboard.writeText(prompt);
                      setStep(1);
                      notify("Prompt kopiert. Füge ihn in deinem KI-Chat ein.");
                    } catch {
                      setPromptVisible(true);
                      notify(
                        "Markiere den Prompt und kopiere ihn über das Textmenü.",
                      );
                    }
                  })
                }
              >
                Prompt kopieren
              </Button>
              <Button onClick={() => setPromptVisible(!promptVisible)}>
                Prompt anzeigen
              </Button>
              <Button onClick={() => setStep(1)}>
                Ich habe bereits eine Antwort
              </Button>
            </Stack>
            {promptVisible ? (
              <TextField
                label="Prompt zum Kopieren"
                value={prompt}
                multiline
                minRows={8}
                slotProps={{ input: { readOnly: true } }}
                sx={{ mt: 2 }}
              />
            ) : null}
          </>
        ) : null}
        {step === 1 ? (
          <>
            <Typography variant="h5" sx={{ mb: 2 }}>
              Füge die Antwort deines KI-Chats ein.
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              Nutze die Kopierfunktion am JSON-Codeblock. Dein Entwurf bleibt
              beim Wechsel zum KI-Chat auf diesem Gerät gespeichert.
            </Typography>
            <TextField
              label="JSON-Antwort"
              disabled={!draftLoaded}
              multiline
              minRows={10}
              value={text}
              onChange={(e) => updateText(e.target.value)}
              slotProps={{
                input: { style: { fontFamily: "monospace", fontSize: 14 } },
              }}
            />
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ my: 2 }}>
              <Button
                onClick={() =>
                  void run(async () => {
                    try {
                      updateText(await navigator.clipboard.readText());
                    } catch {
                      notify("Halte das Textfeld gedrückt und wähle Einfügen.");
                    }
                  })
                }
              >
                Zwischenablage einfügen
              </Button>
              <Button component="label">
                JSON-Datei öffnen
                <input
                  hidden
                  type="file"
                  accept=".json,application/json,text/plain"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file)
                      void run(async () => {
                        if (file.size > 1_000_000)
                          throw new Error(
                            "Das JSON ist zu groß (maximal 1 MB).",
                          );
                        updateText(await file.text());
                      });
                    e.target.value = "";
                  }}
                />
              </Button>
            </Stack>
            {parsed.error ? (
              <Alert severity="error">{parsed.error}</Alert>
            ) : null}
            <Button
              variant="contained"
              disabled={!preview}
              onClick={() => setStep(2)}
            >
              Vorschau öffnen
            </Button>
          </>
        ) : null}
        {step === 2 ? (
          <>
            {preview ? (
              <>
                <Typography variant="h5">{preview.name}</Typography>
                <Stack direction="row" gap={1} sx={{ my: 2 }}>
                  <Chip
                    color="primary"
                    label={`${duplicateInfo.unique} neue Karten`}
                  />
                  <Chip label={`${duplicateInfo.skipped} Duplikate`} />
                </Stack>
                {targetDeck && !compatible(preview, targetDeck) ? (
                  <Alert severity="error">
                    Kartenart oder Sprachen passen nicht zur Zielliste. Wähle
                    eine neue Liste.
                  </Alert>
                ) : null}
                {!targetId ? (
                  <TextField
                    select
                    label="Ordner der neuen Liste"
                    value={folderId}
                    onChange={(e) => setFolderId(e.target.value)}
                    sx={{ mb: 2 }}
                  >
                    <MenuItem value="">Ohne Ordner</MenuItem>
                    {data.folders
                      .filter((f) => !f.isArchived)
                      .map((f) => (
                        <MenuItem key={f.id} value={f.id}>
                          {f.name}
                        </MenuItem>
                      ))}
                  </TextField>
                ) : null}
                <Stack
                  gap={1}
                  sx={{ maxHeight: "50vh", overflow: "auto", mb: 3 }}
                >
                  {preview.words.map((w, i) => (
                    <Card variant="outlined" key={i} sx={{ p: 2 }}>
                      <Typography fontWeight={650}>
                        {i + 1}. {w.term}
                      </Typography>
                      <Markdown text={w.translation} />
                      {w.note ? (
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ mt: 1 }}
                        >
                          {w.note}
                        </Typography>
                      ) : null}
                    </Card>
                  ))}
                </Stack>
                <Button
                  variant="contained"
                  disabled={
                    busy || (!!targetDeck && !compatible(preview, targetDeck))
                  }
                  onClick={() =>
                    void run(async () => {
                      const result = await db.importShared(
                        preview,
                        targetId || undefined,
                        folderId || null,
                      );
                      await db.meta.delete("importDraft");
                      setText("");
                      notify(
                        `${result.imported} Karten importiert. ${result.skipped} identische Paare übersprungen.`,
                      );
                      navigate("deck/" + result.deckId);
                    })
                  }
                >
                  Karten importieren
                </Button>
                <Button onClick={() => setStep(1)}>Antwort bearbeiten</Button>
              </>
            ) : (
              <Alert severity="info">
                Füge zuerst eine gültige Antwort ein.
              </Alert>
            )}
          </>
        ) : null}
      </Card>
      <Alert severity="info" sx={{ mt: 2 }}>
        Kostenlos und ohne API-Schlüssel. Wenn du einen externen KI-Chat nutzt,
        gelten dort dessen Datenschutzbedingungen. VocabScan überträgt deine
        Materialien nicht.
      </Alert>
      <Box className="section">
        <Typography variant="h6" sx={{ mb: 2 }}>
          Weitere Importwege
        </Typography>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Button component="label">
            VocabScan-CSV öffnen
            <input
              hidden
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  void run(async () => {
                    if (f.size > 20 * 1024 * 1024)
                      throw new Error("CSV-Datei ist zu groß.");
                    setCsvText(await f.text());
                  });
                e.target.value = "";
              }}
            />
          </Button>
          <Button onClick={() => setQr(true)}>QR-Liste empfangen</Button>
          <Button onClick={() => navigate("settings")}>
            ZIP-Sicherung wiederherstellen
          </Button>
        </Stack>
        {csvText ? (
          <Alert
            severity="info"
            action={
              <Button
                onClick={() =>
                  void run(async () => {
                    const r = await db.importCsv(csvText);
                    setCsvText("");
                    notify(
                      `${r.imported} Karten importiert, ${r.skipped} Duplikate übersprungen.`,
                    );
                    navigate("library");
                  })
                }
              >
                Importieren
              </Button>
            }
          >
            CSV-Datei bereit. Der Import ergänzt passende Listen und lässt
            vorhandene Lernstände erhalten.
            <Button onClick={() => setCsvText("")}>Abbrechen</Button>
          </Alert>
        ) : null}
        {targetDeck ? (
          <Box sx={{ mt: 3 }}>
            <Divider sx={{ mb: 2 }} />
            <Typography variant="h6">Kartentext einfügen</Typography>
            <Typography variant="body2" color="text.secondary">
              Vorderseite, Rückseite und optional Notiz und Tags. Eine Karte pro
              Zeile; mehrzeilige Texte in Anführungszeichen setzen.
            </Typography>
            <TextField
              label="Kartentext"
              multiline
              minRows={3}
              value={cardText}
              onChange={(e) => setCardText(e.target.value)}
              sx={{ my: 2 }}
            />
            <TextField
              select
              label="Trennzeichen"
              value={delimiter}
              onChange={(e) => setDelimiter(e.target.value)}
            >
              {[
                [";", "Semikolon"],
                [",", "Komma"],
                ["\t", "Tabulator"],
                ["|", "Senkrechter Strich"],
              ].map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <Button
              disabled={!cardText.trim()}
              onClick={() =>
                void run(async () => {
                  const rows = decodeCardText(cardText, delimiter);
                  const shared: SharedDeck = {
                    ...targetDeck,
                    words: rows.map((r) => ({
                      term: r[0],
                      translation: r[1],
                      note: r[2] ?? "",
                      tags: r[3] ?? "",
                      chapter: "",
                      termAlternatives: "",
                      translationAlternatives: "",
                      isFavorite: false,
                    })),
                  };
                  const result = await db.importShared(shared, targetDeck.id);
                  setCardText("");
                  notify(
                    `${result.imported} Karten importiert, ${result.skipped} Duplikate übersprungen.`,
                  );
                })
              }
            >
              Kartentext importieren
            </Button>
          </Box>
        ) : null}
      </Box>
      <QrDialog
        open={qr}
        onClose={() => setQr(false)}
        onImport={(shared) => {
          setQr(false);
          setQrDeck(shared);
          setStep(2);
        }}
      />
    </>
  );
}
