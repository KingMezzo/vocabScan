import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  LinearProgress,
  MenuItem,
  Tooltip,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SentimentVerySatisfiedOutlined from "@mui/icons-material/SentimentVerySatisfiedOutlined";
import StyleOutlined from "@mui/icons-material/StyleOutlined";
import KeyboardOutlined from "@mui/icons-material/KeyboardOutlined";
import TodayOutlined from "@mui/icons-material/TodayOutlined";
import FitnessCenter from "@mui/icons-material/FitnessCenter";
import FiberNewOutlined from "@mui/icons-material/FiberNewOutlined";
import SelectAll from "@mui/icons-material/SelectAll";
import Tune from "@mui/icons-material/Tune";
import Star from "@mui/icons-material/Star";
import StarOutline from "@mui/icons-material/StarOutline";
import PlayArrow from "@mui/icons-material/PlayArrow";
import LocalFireDepartmentOutlined from "@mui/icons-material/LocalFireDepartmentOutlined";
import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import Add from "@mui/icons-material/Add";
import {
  ChoiceGroup,
  ChoiceTile,
  DirectionGraphic,
  MoreOptions,
} from "./Visuals";
import Replay from "@mui/icons-material/Replay";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import VolumeUpOutlined from "@mui/icons-material/VolumeUpOutlined";
import { useApp } from "../app/context";
import { db } from "../data/db";
import {
  buildRound,
  cardSides,
  checkAnswer,
  statistics,
  type Session,
  type StudyOptions,
} from "../domain/learning";
import { type Rating, type Word } from "../domain/models";
import { Confirm, Markdown, PageTitle, speak } from "./Common";
import { WordEditor } from "./Library";
const filterLabels = {
  DUE: "Fällig",
  WEAK: "Schwach",
  NEW: "Neu",
  ALL: "Alle",
};
export function Learn() {
  const { data, session, run, navigate, route, settings, busy } = useApp();
  const selectedDeck = route.split("/")[1];
  const [options, setOptions] = useState<StudyOptions>({
      deckId: selectedDeck,
      direction: "MIXED",
      filter: "DUE",
      limit: 20,
      favoritesOnly: false,
    }),
    [mode, setMode] = useState<Session["mode"]>("CARDS");
  const stats = statistics(data, Date.now()),
    round = buildRound(data, options, Date.now(), () => 0.5),
    words = data.words.filter(
      (w) => !options.deckId || w.deckId === options.deckId,
    ),
    groups = [...new Set(words.map((w) => w.scanGroupId))],
    chapters = [...new Set(words.map((w) => w.chapter).filter(Boolean))],
    tags = [
      ...new Set(
        words.flatMap((w) =>
          w.tags
            .split(/[,;\n]/)
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ),
    ];
  if (session && !session.endedAt) return <Study session={session} />;
  if (session?.endedAt) return <Summary session={session} />;
  const decks = data.decks.filter((d) =>
    options.deckId ? d.id === options.deckId : !d.isArchived,
  );
  const languageDecks = decks.filter((d) => d.type === "SPRACHE");
  const sharedLanguages =
    languageDecks.length === decks.length &&
    languageDecks.length > 0 &&
    languageDecks.every(
      (d) =>
        d.language === languageDecks[0].language &&
        d.targetLanguage === languageDecks[0].targetLanguage,
    );
  const source = sharedLanguages ? languageDecks[0].language : undefined;
  const target = sharedLanguages ? languageDecks[0].targetLanguage : undefined;
  const activeFilters =
    Number(!!options.chapter) +
    Number(!!options.tag) +
    Number(options.favoritesOnly) +
    Number(options.scanGroupIds !== undefined);
  const filterIcons = {
    DUE: <TodayOutlined />,
    WEAK: <FitnessCenter />,
    NEW: <FiberNewOutlined />,
    ALL: <SelectAll />,
  };
  return (
    <>
      <PageTitle title="Lernen" />
      <Box className="three-grid learning-stats">
        {[
          {
            value: stats.today + "/" + settings.dailyGoal,
            label: "Heute",
            icon: <CheckCircleOutlined />,
          },
          { value: stats.due, label: "Fällig", icon: <TodayOutlined /> },
          {
            value: stats.streak,
            label: "Tage in Folge",
            icon: <LocalFireDepartmentOutlined />,
          },
        ].map(({ value, label, icon }) => (
          <Card variant="outlined" className="stat" key={label}>
            <Box className="stat-heading">
              {icon}
              <Typography variant="body2" color="text.secondary">
                {label}
              </Typography>
            </Box>
            <Typography className="stat-number">{value}</Typography>
          </Card>
        ))}
      </Box>
      {!data.words.length ? (
        <Box className="empty" sx={{ my: 3 }}>
          <StyleOutlined sx={{ fontSize: 48, color: "primary.main", mb: 1 }} />
          <Typography variant="h6">Noch keine Karten</Typography>
          <Button
            startIcon={<Add />}
            variant="contained"
            sx={{ mt: 2 }}
            onClick={() => navigate("import")}
          >
            Karten importieren
          </Button>
        </Box>
      ) : null}
      {data.words.length ? (
        <Card
          variant="outlined"
          id="study-setup"
          sx={{ p: { xs: 2, sm: 3 }, mt: 3, borderRadius: "24px" }}
        >
          <Typography variant="h5" sx={{ mb: 3 }}>
            Deine Lernrunde
          </Typography>
          <Stack gap={2.5}>
            <TextField
              select
              label="Liste"
              value={options.deckId ?? ""}
              onChange={(e) =>
                setOptions({
                  ...options,
                  deckId: e.target.value || undefined,
                  chapter: undefined,
                  tag: undefined,
                  scanGroupIds: undefined,
                })
              }
            >
              <MenuItem value="">Alle aktiven Listen</MenuItem>
              {data.decks.map((d) => (
                <MenuItem key={d.id} value={d.id}>
                  <Box component="span" className="list-option">
                    {d.type === "SPRACHE" ? (
                      <DirectionGraphic
                        source={d.language}
                        target={d.targetLanguage}
                      />
                    ) : (
                      <StyleOutlined />
                    )}
                    {d.name}
                    {d.isArchived ? " · Archiv" : ""}
                  </Box>
                </MenuItem>
              ))}
            </TextField>
            <Box className="study-options-grid">
              <ChoiceGroup label="Lernrichtung">
                {(["FORWARD", "REVERSE", "MIXED"] as const).map((direction) => (
                  <ChoiceTile
                    key={direction}
                    label={
                      direction === "FORWARD"
                        ? "Vorwärts"
                        : direction === "REVERSE"
                          ? "Umgekehrt"
                          : "Gemischt"
                    }
                    icon={
                      <DirectionGraphic
                        source={source}
                        target={target}
                        reverse={direction === "REVERSE"}
                        mixed={direction === "MIXED"}
                      />
                    }
                    selected={options.direction === direction}
                    onClick={() => setOptions({ ...options, direction })}
                  />
                ))}
              </ChoiceGroup>
              <ChoiceGroup label="Karten auswählen" compact>
                {(Object.keys(filterLabels) as StudyOptions["filter"][]).map(
                  (filter) => (
                    <Tooltip
                      key={filter}
                      title={
                        filter === "DUE"
                          ? "Fällige und noch nicht gelernte Richtungen"
                          : filter === "WEAK"
                            ? "Gelernte Karten mit kurzen Lernabständen oder hoher Schwierigkeit"
                            : filter === "NEW"
                              ? "Noch nicht gelernte Richtungen"
                              : "Unabhängig vom nächsten Termin"
                      }
                    >
                      <Box>
                        <ChoiceTile
                          label={filterLabels[filter]}
                          icon={filterIcons[filter]}
                          selected={options.filter === filter}
                          onClick={() => setOptions({ ...options, filter })}
                        />
                      </Box>
                    </Tooltip>
                  ),
                )}
              </ChoiceGroup>
            </Box>
            <MoreOptions
              label={
                activeFilters
                  ? "Filter · " + activeFilters + " aktiv"
                  : "Filter"
              }
              icon={<Tune />}
            >
              <Stack gap={2}>
                <Box className="grid">
                  <TextField
                    select
                    label="Kapitel"
                    value={options.chapter ?? ""}
                    onChange={(e) =>
                      setOptions({
                        ...options,
                        chapter: e.target.value || undefined,
                      })
                    }
                  >
                    <MenuItem value="">Alle Kapitel</MenuItem>
                    {chapters.map((c) => (
                      <MenuItem key={c} value={c}>
                        {c}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    select
                    label="Tag"
                    value={options.tag ?? ""}
                    onChange={(e) =>
                      setOptions({
                        ...options,
                        tag: e.target.value || undefined,
                      })
                    }
                  >
                    <MenuItem value="">Alle Tags</MenuItem>
                    {tags.map((t) => (
                      <MenuItem key={t} value={t}>
                        {t}
                      </MenuItem>
                    ))}
                  </TextField>
                </Box>
                <FormControlLabel
                  control={
                    <Checkbox
                      icon={<StarOutline />}
                      checkedIcon={<Star />}
                      checked={options.favoritesOnly}
                      onChange={(e) =>
                        setOptions({
                          ...options,
                          favoritesOnly: e.target.checked,
                        })
                      }
                    />
                  }
                  label="Nur Favoriten"
                />
                {groups.some(Boolean) ? (
                  <Box>
                    <Typography variant="subtitle2">Importgruppen</Typography>
                    <Stack>
                      {groups.map((group, i) => (
                        <FormControlLabel
                          key={group ?? "manual"}
                          control={
                            <Checkbox
                              checked={
                                options.scanGroupIds === undefined ||
                                options.scanGroupIds.includes(group)
                              }
                              onChange={(e) => {
                                const current = options.scanGroupIds ?? groups;
                                setOptions({
                                  ...options,
                                  scanGroupIds: e.target.checked
                                    ? [...current, group]
                                    : current.filter((g) => g !== group),
                                });
                              }}
                            />
                          }
                          label={
                            (group ? "Import " + (i + 1) : "Manuell") +
                            " · " +
                            words.filter((w) => w.scanGroupId === group)
                              .length +
                            " Karten"
                          }
                        />
                      ))}
                    </Stack>
                  </Box>
                ) : null}
                {activeFilters ? (
                  <Button
                    onClick={() =>
                      setOptions({
                        ...options,
                        chapter: undefined,
                        tag: undefined,
                        favoritesOnly: false,
                        scanGroupIds: undefined,
                      })
                    }
                  >
                    Filter zurücksetzen
                  </Button>
                ) : null}
              </Stack>
            </MoreOptions>
            <ChoiceGroup label="Karten pro Runde" compact>
              {[5, 10, 20, 40, 0].map((limit) => (
                <Button
                  key={limit}
                  variant={options.limit === limit ? "contained" : "outlined"}
                  aria-pressed={options.limit === limit}
                  onClick={() => setOptions({ ...options, limit })}
                >
                  {limit || "Alle"}
                </Button>
              ))}
            </ChoiceGroup>
            <ChoiceGroup label="Lernmodus">
              <ChoiceTile
                label="Karteikarten"
                icon={<StyleOutlined />}
                selected={mode === "CARDS"}
                onClick={() => setMode("CARDS")}
              />
              <ChoiceTile
                label="Eingeben"
                icon={<KeyboardOutlined />}
                selected={mode === "INPUT"}
                onClick={() => setMode("INPUT")}
              />
            </ChoiceGroup>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              flexWrap="wrap"
              gap={2}
            >
              <Typography color="text.secondary">
                {new Set(round.map((c) => c.wordId)).size} Karten ·{" "}
                {round.length} Abfragen
              </Typography>
              <Button
                startIcon={<PlayArrow />}
                variant="contained"
                disabled={busy || !round.length}
                onClick={() => void run(() => db.startSession(options, mode))}
              >
                Lernrunde starten
              </Button>
            </Stack>
            {!round.length && data.words.length ? (
              <Alert severity="info">
                Keine passenden Karten. Wähle eine andere Liste, „Alle“ oder
                setze die Filter zurück.
              </Alert>
            ) : null}
          </Stack>
        </Card>
      ) : null}
    </>
  );
}

function Study({ session }: { session: Session }) {
  const card = session.queue[0];
  return card ? (
    <StudyCard key={`${session.id}:${session.attempt}`} session={session} />
  ) : null;
}
function StudyCard({ session }: { session: Session }) {
  const { data, run, busy, notify } = useApp(),
    card = session.queue[0],
    word = data.words.find((w) => w.id === card.wordId),
    deck = data.decks.find((d) => d.id === card.deckId);
  const [revealed, setRevealed] = useState(false),
    [answer, setAnswer] = useState(""),
    [accepted, setAccepted] = useState(false),
    [saveAlternative, setSaveAlternative] = useState(false),
    [editor, setEditor] = useState<Word>(),
    [end, setEnd] = useState(false);
  if (!word || !deck)
    return (
      <Alert
        severity="warning"
        action={
          <Button onClick={() => void db.meta.delete("session")}>
            Runde schließen
          </Button>
        }
      >
        Diese Karte wurde in einem anderen Fenster entfernt.
      </Alert>
    );
  const sides = cardSides(card, word, deck),
    flash = deck.type === "LERNKARTEN",
    cardsMode = session.mode === "CARDS" || flash,
    check = checkAnswer(
      answer,
      sides.solution,
      sides.extra,
      sides.answerLanguage,
    );
  const grade = (rating: Rating) =>
    void run(() => db.grade(session.id, session.attempt, rating));
  return (
    <>
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        sx={{ mb: 2 }}
      >
        <Chip label={deck.name} />
        <Button onClick={() => setEnd(true)}>Runde beenden</Button>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={session.total ? (100 * session.completed) / session.total : 0}
        sx={{ height: 6, borderRadius: 4, mb: 2 }}
      />
      <Stack direction="row" justifyContent="space-between" sx={{ mb: 3 }}>
        <Typography color="text.secondary">
          {session.completed} von {session.total} Abfragen
        </Typography>
        <Typography color="text.secondary">
          <DirectionGraphic
            source={deck.language || undefined}
            target={deck.targetLanguage || undefined}
            reverse={card.direction === 1}
          />
        </Typography>
      </Stack>
      {cardsMode ? (
        <button
          className="flip-card"
          onClick={() => setRevealed(!revealed)}
          disabled={busy}
          aria-label={
            revealed
              ? "Karte umdrehen: Rückseite sichtbar"
              : "Karte umdrehen: Vorderseite sichtbar"
          }
          aria-pressed={revealed}
        >
          <div className={"flip-inner" + (revealed ? " revealed" : "")}>
            <div className="flip-face flip-front" aria-hidden={revealed}>
              <Typography variant="overline" sx={{ opacity: 0.6, mb: 2 }}>
                VORDERSEITE
              </Typography>
              <Typography
                variant="h4"
                component="div"
                sx={{ fontSize: { xs: 28, sm: 36 }, whiteSpace: "pre-line" }}
              >
                {sides.prompt}
              </Typography>
              <Typography variant="caption" sx={{ opacity: 0.6, mt: 3 }}>
                Antippen zum Umdrehen
              </Typography>
            </div>
            <div className="flip-face flip-back" aria-hidden={!revealed}>
              <Typography variant="overline" sx={{ opacity: 0.6, mb: 2 }}>
                RÜCKSEITE
              </Typography>
              <Markdown text={sides.solution} />
            </div>
          </div>
        </button>
      ) : (
        <>
          <Card variant="outlined" sx={{ p: 4, textAlign: "center", mb: 3 }}>
            <Typography className="eyebrow">
              {deck.language === deck.targetLanguage
                ? "Erkläre oder nenne den Begriff"
                : "Übersetze"}
            </Typography>
            <Typography variant="h4" component="h1">
              {sides.prompt}
            </Typography>
          </Card>
          <TextField
            label="Deine Antwort"
            value={answer}
            disabled={revealed}
            onChange={(e) => setAnswer(e.target.value)}
            multiline
            minRows={2}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey))
                setRevealed(true);
            }}
          />
          {!revealed ? (
            <Stack direction="row" gap={1} sx={{ my: 2 }}>
              <Button
                variant="contained"
                disabled={!answer.trim()}
                onClick={() => setRevealed(true)}
              >
                Antwort prüfen
              </Button>
              <Button onClick={() => setRevealed(true)}>Lösung zeigen</Button>
            </Stack>
          ) : (
            <Alert
              severity={check.accepted || accepted ? "success" : "info"}
              sx={{ my: 2 }}
            >
              <Typography variant="subtitle2">Lösung</Typography>
              <Markdown text={sides.solution} />
              <Typography sx={{ mt: 2 }}>
                {accepted
                  ? "Für diese Antwort als richtig markiert."
                  : check.kind === "MATCH"
                    ? "Deine Eingabe stimmt mit der Lösung überein."
                    : check.kind === "ARTICLE"
                      ? "Richtig – der Artikel ist optional."
                      : check.kind === "ACCENT"
                        ? `Fast richtig: Achte auf ${sides.answerLanguage === "la" ? "die Längenzeichen" : "den Akzent"}. Richtig ist „${check.closest}“.`
                        : check.kind === "TYPO"
                          ? `Fast richtig: Prüfe die Schreibweise von „${check.closest}“.`
                          : check.kind === "EMPTY"
                            ? "Vergleiche die Lösung und schätze dich selbst ein."
                            : "Deine Antwort weicht von den hinterlegten Lösungen ab."}
              </Typography>
              {!check.accepted && !accepted && answer.trim() ? (
                <Button
                  onClick={() => {
                    setAccepted(true);
                    setSaveAlternative(true);
                  }}
                >
                  Trotzdem richtig
                </Button>
              ) : null}
            </Alert>
          )}
        </>
      )}
      <Stack direction="row" gap={1} sx={{ my: 2 }}>
        {!flash ? (
          <Button
            startIcon={<VolumeUpOutlined />}
            onClick={() =>
              speak(
                revealed ? sides.solution : sides.prompt,
                revealed ? sides.answerLanguage : sides.promptLanguage,
                notify,
              )
            }
          >
            Anhören
          </Button>
        ) : null}
        <Button onClick={() => setEditor(word)}>Karte korrigieren</Button>
      </Stack>
      {revealed && word.note ? (
        <Card variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Markdown text={word.note} />
        </Card>
      ) : null}
      {revealed && sides.extra ? (
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Weitere Lösungen:{" "}
          {sides.extra.split(/[\n;]/).filter(Boolean).join(" · ")}
        </Typography>
      ) : null}
      {flash ? (
        !revealed ? (
          <Button
            fullWidth
            variant="contained"
            onClick={() => setRevealed(true)}
          >
            Aufdecken
          </Button>
        ) : (
          <Stack gap={1}>
            <Button
              variant="contained"
              disabled={busy}
              onClick={() => grade(3)}
            >
              Gewusst
            </Button>
            <Button disabled={busy} onClick={() => grade(1)}>
              Nicht gewusst
            </Button>
          </Stack>
        )
      ) : revealed ? (
        <>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Wie lief’s?
          </Typography>
          <Box className="rating-row">
            {(
              [
                {
                  rating: 1,
                  label: "Nochmal",
                  icon: <Replay />,
                  color: "error",
                },
                {
                  rating: 2,
                  label: "Schwer",
                  icon: <Replay />,
                  color: "warning",
                },
                {
                  rating: 3,
                  label: "Gut",
                  icon: <CheckCircleOutline />,
                  color: "primary",
                },
                {
                  rating: 4,
                  label: "Leicht",
                  icon: <SentimentVerySatisfiedOutlined />,
                  color: "success",
                },
              ] as const
            ).map((r) => (
              <Button
                variant="outlined"
                color={r.color}
                disabled={busy}
                key={r.rating}
                onClick={() => grade(r.rating)}
              >
                {r.icon}
                {r.label}
              </Button>
            ))}
          </Box>
        </>
      ) : null}
      <WordEditor word={editor} onClose={() => setEditor(undefined)} />
      <Dialog open={saveAlternative} onClose={() => setSaveAlternative(false)}>
        <DialogTitle>Antwort dauerhaft übernehmen?</DialogTitle>
        <DialogContent>
          „{answer}“ wird dann bei dieser Karte als weitere richtige Antwort
          gespeichert.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSaveAlternative(false)}>
            Nur dieses Mal
          </Button>
          <Button
            disabled={answer.length > 200}
            onClick={() =>
              void run(async () => {
                await db.addAlternative(word.id, card.direction, answer);
                setSaveAlternative(false);
              }, "Weitere Antwort gespeichert.")
            }
          >
            Antwort speichern
          </Button>
        </DialogActions>
      </Dialog>
      <Confirm
        open={end}
        title="Lernrunde beenden?"
        onClose={() => setEnd(false)}
        onConfirm={() =>
          void run(async () => {
            await db.meta.put({
              key: "session",
              value: { ...session, endedAt: Date.now() },
            });
            setEnd(false);
          })
        }
      >
        Deine bisherigen Bewertungen bleiben gespeichert. Du siehst anschließend
        deine Zusammenfassung.
      </Confirm>
    </>
  );
}
function Summary({ session }: { session: Session }) {
  const { run, data, busy } = useApp(),
    first = session.results.filter(
      (attempt, index, all) =>
        all.findIndex((a) => a.card.key === attempt.card.key) === index,
    ),
    words = new Set(session.results.map((a) => a.card.wordId)),
    next = [
      ...new Map(
        session.results.map((a) => [a.card.key, a.nextDueAt]),
      ).values(),
    ],
    minutes = Math.max(
      1,
      Math.round(((session.endedAt ?? Date.now()) - session.startedAt) / 60000),
    );
  return (
    <>
      <PageTitle title="Runde beendet" />
      <Box className="hero">
        <Typography variant="h3">{words.size} Karten geübt.</Typography>
      </Box>
      <Box className="three-grid" sx={{ mt: 2 }}>
        {[
          [session.completed, "Abfragen"],
          [session.results.length - first.length, "Wiederholungen"],
          [minutes + " min", "Dauer"],
        ].map(([n, l]) => (
          <Card className="stat" variant="outlined" key={l}>
            <Typography className="stat-number">{n}</Typography>
            <Typography variant="body2" color="text.secondary">
              {l}
            </Typography>
          </Card>
        ))}
      </Box>
      {next.length ? (
        <Alert severity="info" sx={{ my: 3 }}>
          Nächste Wiederholung:{" "}
          {new Date(Math.min(...next)).toLocaleString("de")}
        </Alert>
      ) : null}
      <Stack gap={1} sx={{ my: 3 }}>
        {first.map((a) => (
          <Card key={a.card.key} variant="outlined" sx={{ p: 2 }}>
            <Stack direction="row" justifyContent="space-between" gap={1}>
              <Typography>
                {data.words.find((w) => w.id === a.card.wordId)?.term} ·{" "}
                {a.card.direction === 0 ? "Vorwärts" : "Umgekehrt"}
              </Typography>
              <Chip
                size="small"
                label={["", "Nochmal", "Schwer", "Gut", "Leicht"][a.rating]}
              />
            </Stack>
          </Card>
        ))}
      </Stack>
      <Button
        variant="contained"
        disabled={busy}
        onClick={() => void run(() => db.meta.delete("session"))}
      >
        Runde abschließen
      </Button>
    </>
  );
}
