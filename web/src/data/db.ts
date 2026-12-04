import Dexie, { type Table } from "dexie";
import {
  type Deck,
  type Folder,
  type Word,
  type Progress,
  type ReviewLog,
  type Page,
  type Settings,
  type Snapshot,
  type SharedDeck,
  type DeckType,
  defaultSettings,
  ensure,
  id,
  newWord,
  compatible,
  pairKey,
  folderPath,
  wordTags,
} from "../domain/models";
import {
  alternatives,
  buildRound,
  review,
  type Session,
  type StudyOptions,
} from "../domain/learning";
import { decodeCsv, encodeCsv, type CsvRow } from "../formats/csv";
interface Meta {
  key: string;
  value: unknown;
}
export class VocabDB extends Dexie {
  folders!: Table<Folder, string>;
  decks!: Table<Deck, string>;
  words!: Table<Word, string>;
  progress!: Table<Progress, [string, number]>;
  logs!: Table<ReviewLog, number>;
  pages!: Table<Page, string>;
  meta!: Table<Meta, string>;
  constructor(name = "vocabscan-web") {
    super(name);
    this.version(1).stores({
      folders: "id,parentId",
      decks: "id,folderId,createdAt",
      words: "id,deckId,createdAt",
      progress: "[wordId+direction],wordId,dueAt",
      logs: "++id,wordId,reviewedAt",
      pages: "id,deckId",
      meta: "key",
    });
    this.on("versionchange", () => this.close());
  }
  async setting<T>(key: string, fallback: T): Promise<T> {
    return ((await this.meta.get(key))?.value as T) ?? fallback;
  }
  async snapshot(): Promise<Snapshot> {
    return this.transaction("r", this.tables, async () => ({
      folders: await this.folders.toArray(),
      decks: await this.decks.toArray(),
      words: await this.words.orderBy("createdAt").toArray(),
      progress: await this.progress.toArray(),
      logs: await this.logs.toArray(),
      pages: await this.pages.toArray(),
    }));
  }
  async settings() {
    return this.setting<Settings>("settings", defaultSettings);
  }
  async setSettings(settings: Settings) {
    ensure(settings.dailyGoal >= 1 && settings.dailyGoal <= 100);
    await this.meta.put({ key: "settings", value: settings });
  }
  async folderForPath(path: string, archived = false) {
    ensure(path.length <= 2048, "Ordnerpfad ist zu lang");
    let parentId: string | null = null;
    for (const raw of path.split("/").filter((s) => s.trim())) {
      const name = raw.trim();
      ensure(name.length <= 80, "Ordnername ist zu lang");
      const existing = (await this.folders.toArray()).find(
        (f) =>
          f.parentId === parentId &&
          f.isArchived === archived &&
          f.name.toLowerCase() === name.toLowerCase(),
      );
      if (existing) parentId = existing.id;
      else {
        const f: Folder = {
          id: id(),
          name,
          parentId,
          createdAt: Date.now(),
          isArchived: archived,
        };
        await this.folders.add(f);
        parentId = f.id;
      }
    }
    return parentId;
  }
  async pathName(folderId: string | null) {
    return folderPath(await this.folders.toArray(), folderId)
      .map((f) => f.name)
      .join("/");
  }
  async createDeck(
    name: string,
    type: DeckType,
    language: string,
    targetLanguage: string,
    folderId: string | null = null,
  ) {
    ensure(name.trim(), "Der Listenname fehlt");
    return this.transaction("rw", this.decks, this.folders, async () => {
      if (folderId)
        ensure(
          (await this.folders.get(folderId))?.isArchived === false,
          "Ordner nicht gefunden",
        );
      const deck: Deck = {
        id: id(),
        name: name.trim(),
        type,
        language: type === "LERNKARTEN" ? "" : language,
        targetLanguage: type === "LERNKARTEN" ? "" : targetLanguage,
        folderId,
        folder: await this.pathName(folderId),
        createdAt: Date.now(),
        isArchived: false,
      };
      await this.decks.add(deck);
      return deck.id;
    });
  }
  async createFolder(
    name: string,
    parentId: string | null = null,
    archived = false,
  ) {
    return this.transaction("rw", this.folders, async () => {
      name = name.trim();
      ensure(
        name && name.length <= 80 && !name.includes("/"),
        "Ordnername prüfen (maximal 80 Zeichen, ohne /)",
      );
      ensure(
        !(await this.folders.toArray()).some(
          (f) =>
            f.parentId === parentId &&
            f.isArchived === archived &&
            f.name.toLowerCase() === name.toLowerCase(),
        ),
        "Dieser Ordner existiert bereits.",
      );
      if (parentId)
        ensure(
          (await this.folders.get(parentId))?.isArchived === archived,
          "Elternordner fehlt",
        );
      const folder: Folder = {
        id: id(),
        name,
        parentId,
        isArchived: archived,
        createdAt: Date.now(),
      };
      await this.folders.add(folder);
      return folder.id;
    });
  }
  async renameFolder(folder: Folder, name: string) {
    return this.transaction("rw", this.folders, this.decks, async () => {
      ensure(
        name.trim() && name.length <= 80 && !name.includes("/"),
        "Ordnername prüfen",
      );
      ensure(
        !(await this.folders.toArray()).some(
          (f) =>
            f.id !== folder.id &&
            f.parentId === folder.parentId &&
            f.isArchived === folder.isArchived &&
            f.name.toLowerCase() === name.trim().toLowerCase(),
        ),
        "Dieser Ordner existiert bereits.",
      );
      await this.folders.update(folder.id, { name: name.trim() });
      for (const d of await this.decks.toArray())
        await this.decks.update(d.id, {
          folder: await this.pathName(d.folderId),
        });
    });
  }
  async removeFolder(folder: Folder) {
    return this.transaction("rw", this.folders, this.decks, async () => {
      const folders = await this.folders.toArray(),
        ids = new Set(
          folders
            .filter((f) =>
              folderPath(folders, f.id).some((p) => p.id === folder.id),
            )
            .map((f) => f.id),
        );
      for (const d of await this.decks.toArray())
        if (d.folderId && ids.has(d.folderId))
          await this.decks.update(d.id, { folderId: null, folder: "" });
      await this.folders.bulkDelete([...ids]);
    });
  }
  async moveDeck(deck: Deck, folderId: string | null) {
    return this.transaction("rw", this.decks, this.folders, async () => {
      if (folderId)
        ensure(
          (await this.folders.get(folderId))?.isArchived === deck.isArchived,
          "Ordner gehört zu einem anderen Bereich.",
        );
      await this.decks.update(deck.id, {
        folderId,
        folder: await this.pathName(folderId),
      });
    });
  }
  async archiveDeck(deck: Deck) {
    return this.transaction("rw", this.decks, this.folders, async () => {
      const folderId = await this.folderForPath(
        await this.pathName(deck.folderId),
        !deck.isArchived,
      );
      await this.decks.update(deck.id, {
        isArchived: !deck.isArchived,
        folderId,
      });
    });
  }
  async saveWord(word: Word) {
    ensure(
      word.term.trim() && word.translation.trim(),
      "Beide Kartenseiten ausfüllen.",
    );
    ensure(await this.decks.get(word.deckId), "Liste fehlt");
    await this.words.put({
      ...word,
      term: word.term.trim(),
      translation: word.translation.trim(),
      note: word.note.trim(),
      termAlternatives: word.termAlternatives.trim(),
      translationAlternatives: word.translationAlternatives.trim(),
      chapter: word.chapter.trim(),
      tags: wordTags(word.tags).join(", "),
    });
  }
  async importShared(
    shared: SharedDeck,
    targetId?: string,
    folderId: string | null = null,
  ) {
    return this.transaction(
      "rw",
      this.decks,
      this.words,
      this.folders,
      async () => {
        const target = targetId ? await this.decks.get(targetId) : undefined;
        ensure(!targetId || target, "Zielliste fehlt");
        ensure(
          !target || compatible(target, shared),
          "Kartenart oder Sprachen passen nicht zur Zielliste.",
        );
        const seen = new Set(
          (target
            ? await this.words.where("deckId").equals(target.id).toArray()
            : []
          ).map((w) => pairKey(w.term, w.translation)),
        );
        const unique = shared.words.filter(
          (w) =>
            !seen.has(pairKey(w.term, w.translation)) &&
            !!seen.add(pairKey(w.term, w.translation)),
        );
        const deckId =
          target?.id ??
          (await this.createDeck(
            shared.name,
            shared.type,
            shared.language,
            shared.targetLanguage,
            folderId,
          ));
        await this.words.bulkAdd(unique.map((w) => newWord(deckId, w)));
        return {
          deckId,
          imported: unique.length,
          skipped: shared.words.length - unique.length,
        };
      },
    );
  }
  async importCsv(text: string) {
    const rows = decodeCsv(text);
    return this.transaction(
      "rw",
      this.decks,
      this.words,
      this.folders,
      async () => {
        const sourceIds = new Map<string, string>(),
          types = new Map<string, string>();
        let imported = 0,
          skipped = 0;
        for (const row of rows) {
          const key =
              row.deckId ||
              `${row.type}\0${row.language}\0${row.targetLanguage}\0${row.deck}`,
            typeKey = `${row.type}:${row.language}:${row.targetLanguage}`;
          ensure(
            !types.has(key) || types.get(key) === typeKey,
            "Typ- oder Sprachkonflikt in CSV-Datei",
          );
          types.set(key, typeKey);
          let deckId = sourceIds.get(key);
          if (!deckId) {
            let target = row.deckId
              ? await this.decks.get(row.deckId)
              : (await this.decks.toArray()).find(
                  (d) => d.name === row.deck && compatible(d, row),
                );
            ensure(
              !target || compatible(target, row),
              "Typ- oder Sprachkonflikt beim Import",
            );
            if (!target) {
              const folderId = await this.folderForPath(
                row.folder,
                row.isArchived,
              );
              target = {
                id: row.deckId || id(),
                name: row.deck,
                type: row.type,
                language: row.language,
                targetLanguage: row.targetLanguage,
                isArchived: row.isArchived,
                folder: await this.pathName(folderId),
                folderId,
                createdAt: Date.now(),
              };
              await this.decks.add(target);
            }
            deckId = target.id;
            sourceIds.set(key, deckId);
          }
          if (row.term.trim()) {
            const present = await this.words
              .where("deckId")
              .equals(deckId)
              .toArray();
            if (
              present.some(
                (w) =>
                  pairKey(w.term, w.translation) ===
                  pairKey(row.term, row.translation),
              )
            )
              skipped++;
            else {
              await this.words.add(
                newWord(deckId, {
                  ...row,
                  deckId,
                  term: row.term.trim(),
                  translation: row.translation.trim(),
                  note: row.note.trim(),
                  scanGroupId: row.scanGroupId || null,
                }),
              );
              imported++;
            }
          }
        }
        return { imported, skipped };
      },
    );
  }
  async exportCsv(deckIds?: string[]) {
    const data = await this.snapshot();
    return encodeCsv(
      data.decks
        .filter((d) => !deckIds || deckIds.includes(d.id))
        .flatMap((d) => {
          const words = data.words.filter((w) => w.deckId === d.id);
          return (words.length ? words : [undefined]).map(
            (w) =>
              ({
                deckId: d.id,
                deck: d.name,
                language: d.language,
                targetLanguage: d.targetLanguage,
                type: d.type,
                folder: d.folder,
                isArchived: d.isArchived,
                term: w?.term ?? "",
                translation: w?.translation ?? "",
                note: w?.note ?? "",
                termAlternatives: w?.termAlternatives ?? "",
                translationAlternatives: w?.translationAlternatives ?? "",
                chapter: w?.chapter ?? "",
                tags: w?.tags ?? "",
                isFavorite: w?.isFavorite ?? false,
                scanGroupId: w?.scanGroupId ?? "",
              }) satisfies CsvRow,
          );
        }),
    );
  }
  async restore(data: Snapshot, settings: Settings) {
    await this.transaction("rw", this.tables, async () => {
      for (const t of this.tables) await t.clear();
      await this.folders.bulkAdd(data.folders);
      for (const d of data.decks) {
        const folder = await this.folders.get(d.folderId ?? "");
        const folderId =
          folder && folder.isArchived === d.isArchived
            ? folder.id
            : await this.folderForPath(
                folder ? await this.pathName(folder.id) : d.folder,
                d.isArchived,
              );
        await this.decks.add({
          ...d,
          folderId,
          folder: await this.pathName(folderId),
        });
      }
      await this.words.bulkAdd(data.words);
      await this.progress.bulkAdd(data.progress);
      await this.logs.bulkAdd(data.logs);
      await this.pages.bulkAdd(data.pages);
      await this.setSettings(settings);
      await this.meta.put({ key: "welcomed", value: true });
    });
  }
  async deleteItems(wordIds: string[], deckId?: string) {
    await this.transaction("rw", this.tables, async () => {
      const snapshot = await this.snapshot(),
        ids = new Set(
          deckId
            ? snapshot.words.filter((w) => w.deckId === deckId).map((w) => w.id)
            : wordIds,
        );
      const deleted: Snapshot = {
        folders: [],
        decks: deckId ? snapshot.decks.filter((d) => d.id === deckId) : [],
        words: snapshot.words.filter((w) => ids.has(w.id)),
        progress: snapshot.progress.filter((p) => ids.has(p.wordId)),
        logs: snapshot.logs.filter((l) => ids.has(l.wordId)),
        pages: deckId ? snapshot.pages.filter((p) => p.deckId === deckId) : [],
      };
      await this.meta.put({ key: "undo", value: deleted });
      await this.words.bulkDelete([...ids]);
      await this.progress
        .where("wordId")
        .anyOf([...ids])
        .delete();
      await this.logs
        .where("wordId")
        .anyOf([...ids])
        .delete();
      if (deckId) {
        await this.decks.delete(deckId);
        await this.pages.where("deckId").equals(deckId).delete();
      }
      await this.meta.delete("session");
    });
  }
  async undoDelete() {
    await this.transaction("rw", this.tables, async () => {
      const saved = await this.setting<Snapshot | undefined>("undo", undefined);
      ensure(saved, "Nichts zum Wiederherstellen.");
      for (const deck of saved.decks) {
        if (deck.folderId && !(await this.folders.get(deck.folderId))) {
          deck.folderId = null;
          deck.folder = "";
        }
        await this.decks.add(deck);
      }
      for (const word of saved.words)
        ensure(await this.decks.get(word.deckId), "Zielliste fehlt.");
      await this.words.bulkAdd(saved.words);
      await this.progress.bulkAdd(saved.progress);
      await this.logs.bulkAdd(saved.logs);
      await this.pages.bulkAdd(saved.pages);
      await this.meta.delete("undo");
    });
  }
  async resetLearning(wordId: string) {
    await this.transaction("rw", this.progress, this.logs, async () => {
      await this.progress.where("wordId").equals(wordId).delete();
      await this.logs.where("wordId").equals(wordId).delete();
    });
  }
  async addAlternative(wordId: string, direction: number, answer: string) {
    const word = await this.words.get(wordId);
    ensure(
      word && answer.trim() && answer.length <= 200,
      "Antwort zu lang oder Karte fehlt",
    );
    const field =
        direction === 1 ? "termAlternatives" : "translationAlternatives",
      primary = direction === 1 ? word.term : word.translation;
    await this.words.update(wordId, {
      [field]: alternatives(primary, word[field] + "\n" + answer.trim())
        .slice(1)
        .join("\n"),
    });
  }
  async startSession(options: StudyOptions, mode: Session["mode"]) {
    await this.transaction("rw", this.tables, async () => {
      const queue = buildRound(await this.snapshot(), options, Date.now());
      ensure(
        queue.length,
        "Für diese Auswahl gibt es gerade keine passenden Karten.",
      );
      const session: Session = {
        id: id(),
        mode,
        queue,
        total: queue.length,
        completed: 0,
        attempt: 0,
        results: [],
        startedAt: Date.now(),
      };
      await this.meta.put({ key: "session", value: session });
    });
  }
  async grade(
    sessionId: string,
    attempt: number,
    rating: 1 | 2 | 3 | 4,
    now = Date.now(),
  ) {
    return this.transaction(
      "rw",
      this.meta,
      this.progress,
      this.logs,
      this.words,
      async () => {
        const session = await this.setting<Session | undefined>(
          "session",
          undefined,
        );
        ensure(
          session &&
            session.id === sessionId &&
            session.attempt === attempt &&
            !session.endedAt,
          "Diese Antwort wurde bereits gespeichert.",
        );
        const card = session.queue[0];
        ensure(
          card && (await this.words.get(card.wordId)),
          "Karte nicht mehr vorhanden.",
        );
        const previous = await this.progress.get([card.wordId, card.direction]),
          scheduled = review(previous, rating, now);
        await this.progress.put({
          ...scheduled,
          wordId: card.wordId,
          direction: card.direction,
        });
        await this.logs.add({
          wordId: card.wordId,
          direction: card.direction,
          rating,
          reviewedAt: now,
        });
        session.queue = session.queue
          .slice(1)
          .concat(rating === 1 ? [card] : []);
        session.completed += rating === 1 ? 0 : 1;
        session.attempt++;
        session.results.push({ card, rating, nextDueAt: scheduled.dueAt });
        if (!session.queue.length) session.endedAt = now;
        await this.meta.put({ key: "session", value: session });
        return session;
      },
    );
  }
  async duplicateDeck(deckId: string, name: string, includeLearning: boolean) {
    return this.transaction("rw", this.tables, async () => {
      const data = await this.snapshot(),
        source = data.decks.find((d) => d.id === deckId);
      ensure(source && name.trim());
      const targetId = id(),
        wordIds = new Map(
          data.words
            .filter((w) => w.deckId === deckId)
            .map((w) => [w.id, id()]),
        ),
        pageIds = new Map(
          data.pages
            .filter((p) => p.deckId === deckId)
            .map((p) => [p.id, id()]),
        ),
        groups = new Map(
          [...data.words, ...data.pages]
            .filter((x) => x.deckId === deckId && x.scanGroupId)
            .map((x) => [x.scanGroupId!, id()]),
        );
      const folderId = await this.folderForPath(source.folder, false);
      await this.decks.add({
        ...source,
        id: targetId,
        name: name.trim(),
        isArchived: false,
        folderId,
        createdAt: Date.now(),
      });
      for (const w of data.words.filter((w) => wordIds.has(w.id))) {
        const parts = w.scanSource?.split(";");
        if (parts && pageIds.has(parts[0])) parts[0] = pageIds.get(parts[0])!;
        await this.words.add({
          ...w,
          id: wordIds.get(w.id)!,
          deckId: targetId,
          createdAt: Date.now(),
          scanGroupId: groups.get(w.scanGroupId ?? "") ?? null,
          scanSource: parts?.join(";") ?? null,
        });
      }
      await this.pages.bulkAdd(
        data.pages
          .filter((p) => pageIds.has(p.id))
          .map((p) => ({
            ...p,
            id: pageIds.get(p.id)!,
            deckId: targetId,
            scanGroupId: groups.get(p.scanGroupId ?? "") ?? null,
          })),
      );
      if (includeLearning) {
        await this.progress.bulkAdd(
          data.progress
            .filter((p) => wordIds.has(p.wordId))
            .map((p) => ({ ...p, wordId: wordIds.get(p.wordId)! })),
        );
        await this.logs.bulkAdd(
          data.logs
            .filter((l) => wordIds.has(l.wordId))
            .map((l) => ({
              ...l,
              id: undefined,
              wordId: wordIds.get(l.wordId)!,
            })),
        );
      }
      return targetId;
    });
  }
  async mergeDecks(sourceId: string, targetId: string) {
    await this.transaction(
      "rw",
      this.decks,
      this.words,
      this.pages,
      async () => {
        const source = await this.decks.get(sourceId),
          target = await this.decks.get(targetId);
        ensure(
          source &&
            target &&
            sourceId !== targetId &&
            compatible(source, target),
          "Listen müssen denselben Typ und dasselbe Sprachpaar haben.",
        );
        await this.words
          .where("deckId")
          .equals(sourceId)
          .modify({ deckId: targetId });
        await this.pages
          .where("deckId")
          .equals(sourceId)
          .modify({ deckId: targetId });
        await this.decks.delete(sourceId);
      },
    );
  }
  async transferWords(
    sourceId: string,
    targetId: string,
    ids: string[],
    move: boolean,
  ) {
    return this.transaction(
      "rw",
      this.decks,
      this.words,
      this.progress,
      this.logs,
      async () => {
        const source = await this.decks.get(sourceId),
          target = await this.decks.get(targetId);
        ensure(
          source &&
            target &&
            sourceId !== targetId &&
            compatible(source, target),
          "Die Listen müssen denselben Typ und dasselbe Sprachpaar haben.",
        );
        const words = await this.words.bulkGet(ids);
        ensure(
          words.every((w) => w?.deckId === sourceId),
          "Eine Karte ist nicht mehr in der Liste.",
        );
        const seen = new Set(
          (await this.words.where("deckId").equals(targetId).toArray()).map(
            (w) => pairKey(w.term, w.translation),
          ),
        );
        let count = 0;
        for (const word of words as Word[]) {
          const key = pairKey(word.term, word.translation);
          if (seen.has(key)) continue;
          seen.add(key);
          if (move) {
            await this.resetLearning(word.id);
            await this.words.update(word.id, { deckId: targetId });
          } else await this.words.add({ ...word, id: id(), deckId: targetId });
          count++;
        }
        return { transferred: count, skipped: ids.length - count };
      },
    );
  }
}
export const db = new VocabDB();
