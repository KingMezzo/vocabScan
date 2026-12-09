import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Breadcrumbs,
  Button,
  Card,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import Add from "@mui/icons-material/Add";
import Search from "@mui/icons-material/Search";
import FolderOutlined from "@mui/icons-material/FolderOutlined";
import Translate from "@mui/icons-material/Translate";
import StyleOutlined from "@mui/icons-material/StyleOutlined";
import StarOutline from "@mui/icons-material/StarOutline";
import Star from "@mui/icons-material/Star";
import ArrowBack from "@mui/icons-material/ArrowBack";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import { useApp } from "../app/context";
import { db } from "../data/db";
import {
  compatible,
  folderPath,
  languages,
  newWord,
  subject,
  type DeckType,
  type Folder,
  type Word,
} from "../domain/models";
import { knowledge } from "../domain/learning";
import { Confirm, download, Markdown, PageTitle } from "./Common";
import { encodeJson } from "../formats/json";
import { QrDialog } from "./Qr";
export function Library() {
  const { data, navigate, run } = useApp();
  const [archived, setArchived] = useState(false),
    [folderId, setFolderId] = useState<string | null>(null),
    [query, setQuery] = useState(""),
    [favorites, setFavorites] = useState(false),
    [create, setCreate] = useState(false),
    [folderDialog, setFolderDialog] = useState(false),
    [folderName, setFolderName] = useState(""),
    [manageFolder, setManageFolder] = useState<Folder>(),
    [deleteFolder, setDeleteFolder] = useState(false);
  const searching = !!query.trim() || favorites,
    q = query.trim().toLowerCase(),
    path = folderPath(data.folders, folderId);
  const folders = data.folders.filter(
    (f) =>
      f.isArchived === archived &&
      (searching
        ? !!q && f.name.toLowerCase().includes(q)
        : f.parentId === folderId),
  );
  const decks = data.decks
    .filter(
      (d) =>
        d.isArchived === archived &&
        (searching
          ? !favorites && d.name.toLowerCase().includes(q)
          : d.folderId === folderId),
    )
    .sort((a, b) => b.createdAt - a.createdAt);
  const matches = searching
    ? data.words
        .filter(
          (w) =>
            (!favorites || w.isFavorite) &&
            [
              w.term,
              w.translation,
              w.note,
              w.chapter,
              w.tags,
              w.termAlternatives,
              w.translationAlternatives,
            ].some((v) => v.toLowerCase().includes(q)),
        )
        .slice(0, 300)
    : [];
  return (
    <>
      <PageTitle
        eyebrow="Alles an einem Ort"
        title={archived ? "Dein Archiv" : "Deine Bibliothek"}
      />
      <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 3 }}>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setCreate(true)}
        >
          Neue Liste
        </Button>
        <Button
          startIcon={<FolderOutlined />}
          onClick={() => {
            setFolderName("");
            setFolderDialog(true);
          }}
        >
          Neuer Ordner
        </Button>
        <Button
          onClick={() => {
            setArchived(!archived);
            setFolderId(null);
          }}
        >
          {archived ? "Bibliothek" : "Archiv"}
        </Button>
        <Button onClick={() => navigate("import")}>Importieren</Button>
      </Stack>
      <TextField
        placeholder="Listen, Wörter und Notizen durchsuchen"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <Search />
              </InputAdornment>
            ),
          },
        }}
      />
      <FormControlLabel
        control={
          <Checkbox
            checked={favorites}
            onChange={(e) => setFavorites(e.target.checked)}
          />
        }
        label="Nur Favoriten"
      />
      {!searching ? (
        <Breadcrumbs sx={{ my: 2 }}>
          <Button size="small" onClick={() => setFolderId(null)}>
            {archived ? "Archiv" : "Bibliothek"}
          </Button>
          {path.map((f) => (
            <Button size="small" key={f.id} onClick={() => setFolderId(f.id)}>
              {f.name}
            </Button>
          ))}
        </Breadcrumbs>
      ) : null}
      {folders.length ? (
        <Stack gap={1} sx={{ mb: 3 }}>
          {folders.map((f) => (
            <Card variant="outlined" key={f.id}>
              <Stack direction="row" alignItems="center" sx={{ p: 1 }}>
                <Button
                  startIcon={<FolderOutlined />}
                  sx={{ flex: 1, justifyContent: "start" }}
                  onClick={() => {
                    setFolderId(f.id);
                    setQuery("");
                    setFavorites(false);
                  }}
                >
                  {f.name}
                </Button>
                <IconButton
                  aria-label={`Ordner ${f.name} verwalten`}
                  onClick={() => {
                    setManageFolder(f);
                    setFolderName(f.name);
                  }}
                >
                  <MoreHoriz />
                </IconButton>
              </Stack>
            </Card>
          ))}
        </Stack>
      ) : null}
      <Box className="grid">
        {decks.map((d) => (
          <Card variant="outlined" className="deck-card" key={d.id}>
            <Box className="deck-icon">
              {d.type === "LERNKARTEN" ? <StyleOutlined /> : <Translate />}
            </Box>
            <Typography variant="h6">{d.name}</Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ mt: 1, mb: 2 }}
            >
              {subject(d)} ·{" "}
              {data.words.filter((w) => w.deckId === d.id).length} Karten
            </Typography>
            <Button onClick={() => navigate("deck/" + d.id)}>
              Liste öffnen
            </Button>
            <Button onClick={() => navigate("learn/" + d.id)}>Lernen</Button>
          </Card>
        ))}
      </Box>
      {matches.map((w) => (
        <Card
          className="word-row"
          variant="outlined"
          key={w.id}
          sx={{ mt: 1, p: 2 }}
        >
          <Button
            sx={{ textAlign: "left", justifyContent: "start", width: "100%" }}
            onClick={() => navigate("deck/" + w.deckId)}
          >
            <Box>
              <Typography fontWeight={650}>{w.term}</Typography>
              <Typography color="text.secondary">{w.translation}</Typography>
              <Typography variant="caption">
                {data.decks.find((d) => d.id === w.deckId)?.name}
              </Typography>
            </Box>
          </Button>
        </Card>
      ))}
      {!folders.length && !decks.length && !matches.length ? (
        <Box className="empty" sx={{ mt: 2 }}>
          <FolderOutlined sx={{ fontSize: 42, color: "primary.main", mb: 2 }} />
          <Typography variant="h6">
            {searching ? "Keine Treffer" : "Platz für neues Wissen"}
          </Typography>
          <Typography color="text.secondary" sx={{ my: 1 }}>
            {searching
              ? "Versuche einen anderen Suchbegriff."
              : "Lege eine Liste an oder importiere deine Lernmaterialien."}
          </Typography>
          <Button
            onClick={() =>
              searching
                ? (setQuery(""), setFavorites(false))
                : navigate("import")
            }
          >
            {searching ? "Alle anzeigen" : "Mit KI importieren"}
          </Button>
        </Box>
      ) : null}
      <Button
        sx={{ mt: 2 }}
        onClick={() =>
          void run(
            () => db.undoDelete(),
            "Gelöschte Inhalte wiederhergestellt.",
          )
        }
      >
        Letztes Löschen rückgängig
      </Button>
      <CreateDeck
        open={create}
        folderId={archived ? null : folderId}
        onClose={() => setCreate(false)}
      />
      <Dialog
        open={folderDialog || !!manageFolder}
        onClose={() => {
          setFolderDialog(false);
          setManageFolder(undefined);
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          {manageFolder ? "Ordner verwalten" : "Neuer Ordner"}
        </DialogTitle>
        <DialogContent>
          <TextField
            label="Ordnername"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          {manageFolder ? (
            <Button color="error" onClick={() => setDeleteFolder(true)}>
              Ordner entfernen
            </Button>
          ) : null}
          <Button
            onClick={() => {
              setFolderDialog(false);
              setManageFolder(undefined);
            }}
          >
            Abbrechen
          </Button>
          <Button
            disabled={!folderName.trim()}
            onClick={() =>
              void run(async () => {
                if (manageFolder)
                  await db.renameFolder(manageFolder, folderName);
                else await db.createFolder(folderName, folderId, archived);
                setFolderDialog(false);
                setManageFolder(undefined);
              })
            }
          >
            Speichern
          </Button>
        </DialogActions>
      </Dialog>
      <Confirm
        open={deleteFolder}
        title="Ordner entfernen?"
        onClose={() => setDeleteFolder(false)}
        onConfirm={() =>
          void run(async () => {
            await db.removeFolder(manageFolder!);
            setDeleteFolder(false);
            setManageFolder(undefined);
            setFolderId(null);
          })
        }
      >
        Die Listen bleiben erhalten und erscheinen direkt in der Bibliothek bzw.
        im Archiv. Unterordner werden ebenfalls entfernt.
      </Confirm>
    </>
  );
}
export function CreateDeck({
  open,
  onClose,
  folderId = null,
}: {
  open: boolean;
  onClose: () => void;
  folderId?: string | null;
}) {
  const { run, navigate } = useApp();
  const [name, setName] = useState(""),
    [type, setType] = useState<DeckType>("SPRACHE"),
    [language, setLanguage] = useState("en"),
    [target, setTarget] = useState("de");
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Neue Liste</DialogTitle>
      <DialogContent>
        <TextField
          label="Listenname"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          select
          label="Kartenart"
          value={type}
          onChange={(e) => setType(e.target.value as DeckType)}
        >
          <MenuItem value="SPRACHE">Vokabeln</MenuItem>
          <MenuItem value="LERNKARTEN">Lernkarten</MenuItem>
        </TextField>
        {type === "SPRACHE" ? (
          <Stack direction="row" gap={2}>
            <LanguageSelect
              label="Vorderseite"
              value={language}
              onChange={setLanguage}
            />
            <LanguageSelect
              label="Rückseite"
              value={target}
              onChange={setTarget}
            />
          </Stack>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Abbrechen</Button>
        <Button
          disabled={!name.trim()}
          variant="contained"
          onClick={() =>
            void run(async () => {
              const deckId = await db.createDeck(
                name,
                type,
                language,
                target,
                folderId,
              );
              setName("");
              onClose();
              navigate("deck/" + deckId);
            })
          }
        >
          Liste anlegen
        </Button>
      </DialogActions>
    </Dialog>
  );
}
export function LanguageSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (s: string) => void;
}) {
  return (
    <TextField
      select
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {Object.entries(languages).map(([code, name]) => (
        <MenuItem key={code} value={code}>
          {name}
        </MenuItem>
      ))}
    </TextField>
  );
}
export function DeckView({ deckId }: { deckId: string }) {
  const { data, run, navigate, notify } = useApp(),
    deck = data.decks.find((d) => d.id === deckId);
  const [query, setQuery] = useState(""),
    [editor, setEditor] = useState<Word>(),
    [detail, setDetail] = useState<Word>(),
    [selected, setSelected] = useState<string[]>([]),
    [manage, setManage] = useState(false),
    [name, setName] = useState(""),
    [folder, setFolder] = useState(""),
    [copyLearning, setCopyLearning] = useState(true),
    [target, setTarget] = useState(""),
    [deleteMode, setDeleteMode] = useState<"deck" | "words">(),
    [qr, setQr] = useState(false),
    [images, setImages] = useState(false);
  if (!deck)
    return (
      <>
        <PageTitle eyebrow="Bibliothek" title="Liste nicht gefunden" />
        <Button onClick={() => navigate("library")}>Zur Bibliothek</Button>
      </>
    );
  const words = data.words.filter((w) => w.deckId === deckId),
    visible = words.filter((w) =>
      [w.term, w.translation, w.note, w.chapter, w.tags].some((s) =>
        s.toLowerCase().includes(query.toLowerCase()),
      ),
    ),
    targets = data.decks.filter((d) => d.id !== deckId && compatible(d, deck));
  return (
    <>
      <Button
        startIcon={<ArrowBack />}
        onClick={() => navigate("library")}
        sx={{ mb: 2 }}
      >
        Bibliothek
      </Button>
      <PageTitle eyebrow={subject(deck)} title={deck.name} />
      <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mb: 3 }}>
        <Button variant="contained" onClick={() => navigate("learn/" + deckId)}>
          Liste lernen
        </Button>
        <Button startIcon={<Add />} onClick={() => setEditor(newWord(deckId))}>
          Karte hinzufügen
        </Button>
        <Button onClick={() => navigate("import/" + deckId)}>KI-Import</Button>
        <Button
          onClick={() => {
            setName(deck.name);
            setFolder(deck.folderId ?? "");
            setManage(true);
          }}
        >
          Verwalten & teilen
        </Button>
      </Stack>
      <TextField
        label="In dieser Liste suchen"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ my: 2 }}
      >
        <Typography color="text.secondary">
          {words.length} Karten ·{" "}
          {new Set(words.map((w) => w.scanGroupId).filter(Boolean)).size}{" "}
          Importgruppen
        </Typography>
        <Button
          size="small"
          onClick={() =>
            setSelected(selected.length ? [] : visible.map((w) => w.id))
          }
        >
          {selected.length ? "Auswahl aufheben" : "Auswählen"}
        </Button>
      </Stack>
      {selected.length ? (
        <Card variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Typography>{selected.length} Karten ausgewählt</Typography>
          <TextField
            select
            label="Zielliste"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            sx={{ my: 1 }}
          >
            <MenuItem value="">Zielliste wählen</MenuItem>
            {targets.map((d) => (
              <MenuItem key={d.id} value={d.id}>
                {d.name}
              </MenuItem>
            ))}
          </TextField>
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Button
              disabled={!target}
              onClick={() =>
                void run(async () => {
                  const result = await db.transferWords(
                    deckId,
                    target,
                    selected,
                    false,
                  );
                  notify(
                    `${result.transferred} kopiert, ${result.skipped} Duplikate übersprungen.`,
                  );
                  setSelected([]);
                })
              }
            >
              Kopieren
            </Button>
            <Button
              disabled={!target}
              onClick={() =>
                void run(async () => {
                  const result = await db.transferWords(
                    deckId,
                    target,
                    selected,
                    true,
                  );
                  notify(
                    `${result.transferred} verschoben. Lernstände dieser Karten wurden wie in Android zurückgesetzt.`,
                  );
                  setSelected([]);
                })
              }
            >
              Verschieben
            </Button>
            <Button color="error" onClick={() => setDeleteMode("words")}>
              Löschen
            </Button>
          </Stack>
        </Card>
      ) : null}
      <Stack gap={1}>
        {visible.map((w) => (
          <Card key={w.id} variant="outlined" className="word-row">
            <Stack direction="row" alignItems="center" sx={{ p: 1 }}>
              <Checkbox
                aria-label={`${w.term} auswählen`}
                checked={selected.includes(w.id)}
                onChange={(e) =>
                  setSelected(
                    e.target.checked
                      ? [...selected, w.id]
                      : selected.filter((s) => s !== w.id),
                  )
                }
              />
              <Button
                sx={{
                  flex: 1,
                  justifyContent: "start",
                  textAlign: "left",
                  color: "text.primary",
                }}
                onClick={() => setDetail(w)}
              >
                <Box>
                  <Typography fontWeight={650}>{w.term}</Typography>
                  <Typography
                    color="text.secondary"
                    sx={{ whiteSpace: "pre-line" }}
                  >
                    {w.translation}
                  </Typography>
                  {w.chapter || w.tags ? (
                    <Typography variant="caption" color="text.secondary">
                      {[w.chapter, w.tags].filter(Boolean).join(" · ")}
                    </Typography>
                  ) : null}
                </Box>
              </Button>
              <Tooltip
                title={
                  w.isFavorite ? "Favorit entfernen" : "Als Favorit markieren"
                }
              >
                <IconButton
                  aria-label={`${w.term}: Favorit`}
                  color={w.isFavorite ? "warning" : "default"}
                  onClick={() =>
                    void run(() =>
                      db.words.update(w.id, { isFavorite: !w.isFavorite }),
                    )
                  }
                >
                  {w.isFavorite ? <Star /> : <StarOutline />}
                </IconButton>
              </Tooltip>
            </Stack>
          </Card>
        ))}
      </Stack>
      {!words.length ? (
        <Box className="empty">
          <Typography variant="h6">Deine erste Karte wartet</Typography>
          <Typography color="text.secondary" sx={{ my: 2 }}>
            Importiere Materialien mit deinem KI-Chat oder füge Karten selbst
            hinzu.
          </Typography>
          <Button onClick={() => navigate("import/" + deckId)}>
            Materialien importieren
          </Button>
        </Box>
      ) : null}
      <Button
        sx={{ mt: 2 }}
        onClick={() =>
          void run(
            () => db.undoDelete(),
            "Gelöschte Inhalte wiederhergestellt.",
          )
        }
      >
        Letztes Löschen rückgängig
      </Button>
      <WordEditor word={editor} onClose={() => setEditor(undefined)} />
      <WordDetails
        word={detail ? data.words.find((w) => w.id === detail.id) : undefined}
        onClose={() => setDetail(undefined)}
        onEdit={(w) => {
          setDetail(undefined);
          setEditor(w);
        }}
      />
      <Dialog
        open={manage}
        onClose={() => setManage(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Liste verwalten & teilen</DialogTitle>
        <DialogContent>
          <TextField
            label="Listenname"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <TextField
            select
            label="Ordner"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
          >
            <MenuItem value="">Ohne Ordner</MenuItem>
            {data.folders
              .filter((f) => f.isArchived === deck.isArchived)
              .map((f) => (
                <MenuItem key={f.id} value={f.id}>
                  {folderPath(data.folders, f.id)
                    .map((p) => p.name)
                    .join(" / ")}
                </MenuItem>
              ))}
          </TextField>
          <Button
            sx={{ my: 1 }}
            onClick={() =>
              void run(async () => {
                await db.decks.update(deckId, {
                  name: name.trim() || deck.name,
                });
                await db.moveDeck(deck, folder || null);
                setManage(false);
              })
            }
          >
            Änderungen speichern
          </Button>
          <Divider />
          <Stack direction="row" flexWrap="wrap" gap={1} sx={{ my: 2 }}>
            <Button
              onClick={() =>
                void run(async () => {
                  download(
                    new Blob([await db.exportCsv([deckId])], {
                      type: "text/csv;charset=utf-8",
                    }),
                    "vocabscan.csv",
                  );
                })
              }
            >
              CSV exportieren
            </Button>
            <Button
              onClick={() => {
                download(
                  new Blob([encodeJson({ ...deck, words })], {
                    type: "application/json",
                  }),
                  "vocabscan.json",
                );
              }}
            >
              JSON exportieren
            </Button>
            <Button onClick={() => setQr(true)}>Per QR teilen</Button>
            <Button
              disabled={!data.pages.some((p) => p.deckId === deckId)}
              onClick={() => setImages(true)}
            >
              Originalbilder
            </Button>
          </Stack>
          <Alert severity="info">
            CSV, JSON und QR enthalten keine Lernstände. Sichere deinen
            Fortschritt unter Einstellungen als ZIP.
          </Alert>
          <FormControlLabel
            control={
              <Checkbox
                checked={copyLearning}
                onChange={(e) => setCopyLearning(e.target.checked)}
              />
            }
            label="Beim Duplizieren Lernstände mitnehmen"
          />
          <Button
            onClick={() =>
              void run(async () => {
                const targetId = await db.duplicateDeck(
                  deckId,
                  name + " – Kopie",
                  copyLearning,
                );
                setManage(false);
                navigate("deck/" + targetId);
              })
            }
          >
            Liste duplizieren
          </Button>
          <Button
            onClick={() =>
              void run(
                async () => {
                  await db.archiveDeck(deck);
                  setManage(false);
                },
                deck.isArchived
                  ? "Liste wieder in der Bibliothek."
                  : "Liste archiviert.",
              )
            }
          >
            {deck.isArchived ? "Aus Archiv holen" : "Archivieren"}
          </Button>
          <TextField
            select
            label="Mit Liste zusammenführen"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          >
            <MenuItem value="">Zielliste wählen</MenuItem>
            {targets.map((d) => (
              <MenuItem key={d.id} value={d.id}>
                {d.name}
              </MenuItem>
            ))}
          </TextField>
          <Button
            disabled={!target}
            onClick={() =>
              void run(async () => {
                await db.mergeDecks(deckId, target);
                setManage(false);
                navigate("deck/" + target);
              }, "Listen zusammengeführt; Lernstände erhalten.")
            }
          >
            Zusammenführen
          </Button>
          <Divider sx={{ my: 2 }} />
          <Button color="error" onClick={() => setDeleteMode("deck")}>
            Liste löschen
          </Button>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setManage(false)}>Schließen</Button>
        </DialogActions>
      </Dialog>
      <Confirm
        open={!!deleteMode}
        title={
          deleteMode === "deck"
            ? "Liste löschen?"
            : "Ausgewählte Karten löschen?"
        }
        danger
        onClose={() => setDeleteMode(undefined)}
        onConfirm={() =>
          void run(async () => {
            await db.deleteItems(
              selected,
              deleteMode === "deck" ? deckId : undefined,
            );
            setSelected([]);
            if (deleteMode === "deck") navigate("library");
            setDeleteMode(undefined);
            setManage(false);
          }, "Gelöscht. In der Bibliothek kannst du das letzte Löschen rückgängig machen.")
        }
      >
        Die zugehörigen Lernstände werden mit entfernt. Du kannst die letzte
        Löschung rückgängig machen.
      </Confirm>
      <QrDialog
        open={qr}
        onClose={() => setQr(false)}
        shared={{ ...deck, words }}
      />
      <Dialog
        open={images}
        onClose={() => setImages(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>Originalseiten</DialogTitle>
        <DialogContent>
          <Stack gap={2}>
            {data.pages
              .filter((p) => p.deckId === deckId)
              .map((p) => (
                <Image
                  key={p.id}
                  image={p.image}
                  label={`Originalseite vom ${new Date(p.createdAt).toLocaleDateString("de")}`}
                />
              ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImages(false)}>Schließen</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
function Image({ image, label }: { image: Blob; label: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(image);
    setUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  return <img src={url} alt={label} className="source-image" />;
}
export function WordEditor({
  word,
  onClose,
}: {
  word?: Word;
  onClose: () => void;
}) {
  const { run } = useApp();
  return (
    <Dialog open={!!word} onClose={onClose} fullWidth maxWidth="sm">
      {word ? (
        <EditorForm
          key={word.id}
          word={word}
          onSave={(value) =>
            void run(async () => {
              await db.saveWord(value);
              onClose();
            })
          }
          onClose={onClose}
        />
      ) : null}
    </Dialog>
  );
}
function EditorForm({
  word,
  onSave,
  onClose,
}: {
  word: Word;
  onSave: (w: Word) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState(word);
  return (
    <>
      <DialogTitle>Karte bearbeiten</DialogTitle>
      <DialogContent>
        {(
          [
            "term",
            "translation",
            "note",
            "termAlternatives",
            "translationAlternatives",
            "chapter",
            "tags",
          ] as const
        ).map((field, i) => (
          <TextField
            key={field}
            label={
              [
                "Vorderseite",
                "Rückseite",
                "Notiz",
                "Weitere Antworten: Vorderseite",
                "Weitere Antworten: Rückseite",
                "Kapitel",
                "Tags",
              ][i]
            }
            value={value[field]}
            multiline={i < 5}
            minRows={i === 1 ? 3 : 1}
            onChange={(e) => setValue({ ...value, [field]: e.target.value })}
          />
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Abbrechen</Button>
        <Button
          variant="contained"
          disabled={!value.term.trim() || !value.translation.trim()}
          onClick={() => onSave(value)}
        >
          Speichern
        </Button>
      </DialogActions>
    </>
  );
}
function WordDetails({
  word,
  onClose,
  onEdit,
}: {
  word?: Word;
  onClose: () => void;
  onEdit: (w: Word) => void;
}) {
  const { data, run } = useApp();
  const [reset, setReset] = useState(false);
  const logs = useMemo(
    () => data.logs.filter((l) => l.wordId === word?.id),
    [data.logs, word?.id],
  );
  return (
    <>
      <Dialog open={!!word} onClose={onClose} fullWidth maxWidth="sm">
        <DialogTitle>{word?.term}</DialogTitle>
        <DialogContent>
          {word ? (
            <>
              <Markdown text={word.translation} />
              {word.note ? (
                <Alert severity="info" sx={{ my: 2 }}>
                  <Markdown text={word.note} />
                </Alert>
              ) : null}
              {[0, 1].map((direction) => {
                const progress = data.progress.find(
                    (p) => p.wordId === word.id && p.direction === direction,
                  ),
                  reviews = logs.filter((l) => l.direction === direction),
                  again = reviews.filter((l) => l.rating === 1).length;
                return (
                  <Card variant="outlined" key={direction} sx={{ p: 2, mt: 2 }}>
                    <Typography fontWeight={650}>
                      {direction === 0 ? "Vorwärts" : "Rückwärts"} ·{" "}
                      {knowledge(reviews, progress)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {reviews.length} Bewertungen ·{" "}
                      {reviews.length
                        ? Math.trunc((100 * again) / reviews.length) +
                          " % nochmal"
                        : "Noch keine Fehlerquote"}
                    </Typography>
                    <Typography variant="body2">
                      {progress
                        ? "Nächste Wiederholung: " +
                          new Date(progress.dueAt).toLocaleString("de")
                        : "Noch nicht gelernt"}
                    </Typography>
                  </Card>
                );
              })}
              <Button
                color="error"
                onClick={() => setReset(true)}
                sx={{ mt: 2 }}
              >
                Lernstand zurücksetzen
              </Button>
            </>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Schließen</Button>
          <Button onClick={() => word && onEdit(word)}>Bearbeiten</Button>
        </DialogActions>
      </Dialog>
      <Confirm
        open={reset}
        title="Lernstand zurücksetzen?"
        onClose={() => setReset(false)}
        onConfirm={() =>
          void run(async () => {
            await db.resetLearning(word!.id);
            setReset(false);
          })
        }
      >
        Bewertungen und Lernstände beider Richtungen dieser Karte werden
        gelöscht.
      </Confirm>
    </>
  );
}
