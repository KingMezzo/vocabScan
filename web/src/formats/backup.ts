import {
  Unzip,
  UnzipInflate,
  Zip,
  ZipDeflate,
  strFromU8,
  strToU8,
} from "fflate";
import {
  ensure,
  validLanguages,
  defaultSettings,
  type Snapshot,
  type Settings,
  type DeckType,
  type Direction,
  type Rating,
  type Page,
} from "../domain/models";
import { array, bool, number, object, string, strictJson } from "./json";
const MAX_MANIFEST = 20 * 1024 * 1024,
  MAX_IMAGE = 50 * 1024 * 1024,
  MAX_TOTAL = 300 * 1024 * 1024;
export const sha256 = async (blob: Blob) =>
  [
    ...new Uint8Array(
      await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
    ),
  ]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
const nullable = (o: Record<string, unknown>, key: string) =>
  o[key] == null || o[key] === "" || o[key] === "null" ? null : string(o, key);
export function decodeManifest(value: unknown): {
  data: Snapshot;
  settings: Settings;
  metadata: Record<string, unknown>[];
} {
  const root = object(value);
  ensure(
    [1, 2, 3].includes(number(root, "version")),
    "Diese Sicherungsversion wird nicht unterstützt.",
  );
  const folders = (
    root.folders === undefined ? [] : array(root, "folders")
  ).map((v) => {
    const o = object(v);
    return {
      id: string(o, "id"),
      name: string(o, "name"),
      createdAt: number(o, "createdAt"),
      isArchived: bool(o, "isArchived"),
      parentId: nullable(o, "parentId"),
    };
  });
  const decks = array(root, "decks").map((v) => {
    const o = object(v),
      type = string(o, "type", "SPRACHE") as DeckType;
    return {
      id: string(o, "id"),
      name: string(o, "name"),
      language: string(o, "language"),
      targetLanguage: string(
        o,
        "targetLanguage",
        type === "LERNKARTEN" ? "" : "de",
      ),
      type,
      createdAt: number(o, "createdAt"),
      folder: string(o, "folder", ""),
      isArchived: bool(o, "isArchived"),
      folderId: nullable(o, "folderId"),
    };
  });
  const words = array(root, "words").map((v) => {
    const o = object(v);
    return {
      id: string(o, "id"),
      deckId: string(o, "deckId"),
      term: string(o, "term"),
      translation: string(o, "translation"),
      note: string(o, "note"),
      createdAt: number(o, "createdAt"),
      termAlternatives: string(o, "termAlternatives"),
      translationAlternatives: string(o, "translationAlternatives"),
      chapter: string(o, "chapter"),
      tags: string(o, "tags"),
      isFavorite: bool(o, "isFavorite"),
      scanGroupId: nullable(o, "scanGroupId"),
      scanSource: nullable(o, "scanSource"),
    };
  });
  const progress = array(root, "progress").map((v) => {
    const o = object(v);
    return {
      wordId: string(o, "wordId"),
      direction: number(o, "direction") as Direction,
      stability: number(o, "stability", false),
      difficulty: number(o, "difficulty", false),
      lastReviewedAt: number(o, "lastReviewedAt"),
      dueAt: number(o, "dueAt"),
      reviews: number(o, "reviews"),
      lapses: number(o, "lapses"),
    };
  });
  const logs = array(root, "logs").map((v) => {
    const o = object(v);
    return {
      id: number(o, "id"),
      wordId: string(o, "wordId"),
      direction: number(o, "direction") as Direction,
      rating: number(o, "rating") as Rating,
      reviewedAt: number(o, "reviewedAt"),
    };
  });
  const metadata = array(root, "pages").map(object);
  const pages = metadata.map((o) => ({
    id: string(o, "id"),
    deckId: string(o, "deckId"),
    createdAt: number(o, "createdAt"),
    scanGroupId: nullable(o, "scanGroupId"),
    image: new Blob(),
  }));
  for (const list of [folders, decks, words, pages, logs])
    ensure(
      new Set(list.map((x) => x.id)).size === list.length,
      "Doppelte IDs im Archiv",
    );
  const deckIds = new Set(decks.map((d) => d.id)),
    wordIds = new Set(words.map((w) => w.id)),
    byFolder = new Map(folders.map((f) => [f.id, f]));
  ensure(
    decks.every(
      (d) =>
        d.name.trim() &&
        ["SPRACHE", "LERNKARTEN"].includes(d.type) &&
        validLanguages(d.type, d.language, d.targetLanguage) &&
        d.folder.length <= 2048 &&
        (!d.folderId || byFolder.has(d.folderId)),
    ),
    "Ungültige Liste im Archiv",
  );
  const folderNames = new Set<string>();
  for (const f of folders) {
    ensure(f.name.trim() && f.name.length <= 80, "Ungültiger Ordnername");
    const key = JSON.stringify([f.isArchived, f.parentId, f.name]);
    ensure(!folderNames.has(key), "Doppelte Ordner");
    folderNames.add(key);
    const seen = new Set<string>();
    let cursor: typeof f | undefined = f;
    while (cursor) {
      ensure(!seen.has(cursor.id), "Ordner enthalten einen Kreis.");
      seen.add(cursor.id);
      if (!cursor.parentId) break;
      const parent = byFolder.get(cursor.parentId);
      ensure(
        parent && parent.isArchived === cursor.isArchived,
        "Ungültiger Elternordner",
      );
      cursor = parent;
    }
  }
  ensure(
    words.every(
      (w) => deckIds.has(w.deckId) && w.term.trim() && w.translation.trim(),
    ) &&
      pages.every(
        (p) => deckIds.has(p.deckId) && /^[A-Za-z0-9_-]{1,100}$/.test(p.id),
      ),
    "Ungültige Karten oder Bilder",
  );
  ensure(
    progress.every(
      (p) =>
        wordIds.has(p.wordId) &&
        [0, 1].includes(p.direction) &&
        p.stability > 0 &&
        p.reviews >= 0 &&
        p.lapses >= 0,
    ) &&
      new Set(progress.map((p) => `${p.wordId}:${p.direction}`)).size ===
        progress.length,
    "Ungültiger Lernstand",
  );
  ensure(
    logs.every(
      (l) =>
        wordIds.has(l.wordId) &&
        [0, 1].includes(l.direction) &&
        [1, 2, 3, 4].includes(l.rating),
    ),
    "Ungültiger Lernverlauf",
  );
  const settingsObj = object(root.settings),
    theme = string(settingsObj, "theme") as Settings["theme"];
  ensure(["SYSTEM", "LIGHT", "DARK"].includes(theme), "Ungültige Darstellung");
  const dailyGoal =
    settingsObj.dailyGoal === undefined
      ? defaultSettings.dailyGoal
      : number(settingsObj, "dailyGoal");
  return {
    data: { folders, decks, words, progress, logs, pages },
    settings: {
      theme,
      reminders: bool(settingsObj, "reminders"),
      dailyGoal: Math.min(100, Math.max(1, dailyGoal)),
    },
    metadata,
  };
}
export async function readBackup(file: Blob) {
  const entries = new Map<string, Blob>();
  let total = 0,
    error: Error | undefined;
  const unzip = new Unzip((entry) => {
    if (error) return;
    try {
      ensure(
        entry.name === "manifest.json" ||
          /^images\/[A-Za-z0-9_-]{1,100}$/.test(entry.name),
        "Unbekannter Archiveintrag",
      );
      ensure(!entries.has(entry.name), "Doppelter Archiveintrag");
      entries.set(entry.name, new Blob());
      let size = 0;
      const chunks: BlobPart[] = [];
      entry.ondata = (err, bytes, final) => {
        if (error) return;
        try {
          if (err) throw err;
          size += bytes.length;
          if (entry.name !== "manifest.json") total += bytes.length;
          ensure(
            size <=
              (entry.name === "manifest.json" ? MAX_MANIFEST : MAX_IMAGE) &&
              total <= MAX_TOTAL,
            "Sicherung ist zu groß",
          );
          chunks.push(new Uint8Array(bytes).buffer);
          if (final) entries.set(entry.name, new Blob(chunks));
        } catch (e) {
          error = e as Error;
        }
      };
      entry.start();
    } catch (e) {
      error = e as Error;
    }
  });
  unzip.register(UnzipInflate);
  const reader = file.stream().getReader();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        unzip.push(new Uint8Array(), true);
        break;
      }
      unzip.push(value);
      if (error) throw error;
    }
    if (error) throw error;
  } finally {
    await reader.cancel();
  }
  const manifest = entries.get("manifest.json");
  ensure(manifest, "Manifest fehlt");
  const decoded = decodeManifest(strictJson(await manifest.text()));
  ensure(
    entries.size === decoded.data.pages.length + 1,
    "Bilddateien passen nicht zum Manifest",
  );
  for (let i = 0; i < decoded.data.pages.length; i++) {
    const page = decoded.data.pages[i],
      image = entries.get(`images/${page.id}`);
    ensure(image, "Bild fehlt");
    const meta = decoded.metadata[i];
    ensure(
      image.size === number(meta, "size") &&
        (await sha256(image)) === string(meta, "sha256"),
      "Scanbild ist beschädigt",
    );
    page.image = image;
  }
  return { data: decoded.data, settings: decoded.settings };
}
export async function writeBackup(
  data: Snapshot,
  settings: Settings,
): Promise<Blob> {
  const pages: Record<string, unknown>[] = [];
  let total = 0;
  for (const p of data.pages) {
    ensure(
      p.image && p.image.size <= MAX_IMAGE,
      "Ein Scanbild fehlt oder ist zu groß",
    );
    total += p.image.size;
    ensure(total <= MAX_TOTAL, "Scanbilder sind zusammen zu groß");
    pages.push({
      id: p.id,
      deckId: p.deckId,
      createdAt: p.createdAt,
      scanGroupId: p.scanGroupId,
      size: p.image.size,
      sha256: await sha256(p.image),
    });
  }
  const manifest = strToU8(
    JSON.stringify({
      version: 3,
      settings,
      folders: data.folders,
      decks: data.decks,
      words: data.words,
      progress: data.progress,
      logs: data.logs,
      pages,
    }),
  );
  ensure(
    manifest.length <= MAX_MANIFEST,
    "Zu viele Daten für dieses Sicherungsformat",
  );
  decodeManifest(JSON.parse(strFromU8(manifest)));
  const chunks: BlobPart[] = [];
  let finish!: (b: Blob) => void, fail!: (e: Error) => void;
  const result = new Promise<Blob>((resolve, reject) => {
    finish = resolve;
    fail = reject;
  });
  const zip = new Zip((error, bytes, final) => {
    if (error) fail(error);
    else {
      chunks.push(new Uint8Array(bytes).buffer);
      if (final) finish(new Blob(chunks, { type: "application/zip" }));
    }
  });
  const head = new ZipDeflate("manifest.json");
  zip.add(head);
  head.push(manifest, true);
  for (const page of data.pages) {
    const item = new ZipDeflate(`images/${page.id}`, { level: 0 });
    zip.add(item);
    const reader = page.image.stream().getReader();
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          item.push(new Uint8Array(), true);
          break;
        }
        item.push(value);
      }
    } finally {
      reader.releaseLock();
    }
  }
  zip.end();
  return result;
}
export type BackupResult = { data: Snapshot; settings: Settings };
export type BackupPage = Page;
