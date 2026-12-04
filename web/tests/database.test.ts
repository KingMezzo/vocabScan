import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { VocabDB } from "../src/data/db";
import { defaultSettings, newWord } from "../src/domain/models";
import { fixture, shared, now } from "./fixtures";
import type { Session } from "../src/domain/learning";
let db: VocabDB;
beforeEach(async () => {
  db = new VocabDB("test-" + crypto.randomUUID());
  await db.restore(fixture(), defaultSettings);
});
afterEach(async () => {
  await db.delete();
});
describe("Transactional repository", () => {
  it("deduplicates within import and against target without changing learning progress", async () => {
    const original = await db.progress.toArray();
    const result = await db.importShared(
      { ...shared, language: "en", words: [...shared.words, ...shared.words] },
      "en",
    );
    expect(result).toMatchObject({ imported: 1, skipped: 1 });
    expect(
      await db.importShared({ ...shared, language: "en" }, "en"),
    ).toMatchObject({ imported: 0, skipped: 1 });
    expect(await db.progress.toArray()).toEqual(original);
  });
  it("rejects incompatible target without partial writes", async () => {
    await expect(db.importShared(shared, "en")).rejects.toThrow();
    expect(await db.words.count()).toBe(2);
  });
  it("stores progress, log and session atomically; rejects duplicate and stale attempts", async () => {
    await db.startSession(
      {
        deckId: "en",
        direction: "FORWARD",
        filter: "ALL",
        limit: 1,
        favoritesOnly: false,
      },
      "CARDS",
    );
    const session = await db.setting<Session>(
      "session",
      null as unknown as Session,
    );
    const attempts = await Promise.allSettled([
      db.grade(session.id, 0, 1, now),
      db.grade(session.id, 0, 3, now),
    ]);
    expect(attempts.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(await db.logs.count()).toBe(1);
    const saved = await db.setting<Session>("session", session);
    expect(saved.attempt).toBe(1);
    expect(saved.queue).toHaveLength(1);
    const progress = await db.progress.get(["a", 0]);
    expect(progress?.dueAt).toBe(now + 60000);
  });
  it("rolls back all restored tables and settings after storage failure", async () => {
    const before = await db.snapshot();
    const spy = vi
      .spyOn(db.words, "bulkAdd")
      .mockRejectedValueOnce(new Error("QuotaExceededError"));
    await expect(
      db.restore(
        { ...fixture(), words: [] },
        { ...defaultSettings, theme: "DARK" },
      ),
    ).rejects.toThrow();
    spy.mockRestore();
    expect(await db.snapshot()).toEqual(before);
    expect(await db.settings()).toEqual(defaultSettings);
  });
  it("restores legacy folder paths and preserves nested structure across archives", async () => {
    const data = fixture();
    data.decks[0].folder = "Schule/Englisch";
    await db.restore(data, defaultSettings);
    const deck = (await db.decks.get("en"))!;
    expect(await db.pathName(deck.folderId)).toBe("Schule/Englisch");
    await db.archiveDeck(deck);
    const archived = (await db.decks.get("en"))!;
    expect((await db.folders.get(archived.folderId!))?.isArchived).toBe(true);
    expect(await db.pathName(archived.folderId)).toBe("Schule/Englisch");
  });
  it("undoes deletion with learning and images, while preserving unrelated edits", async () => {
    await db.deleteItems(["a"]);
    await db.words.update("b", { note: "changed after deletion" });
    await db.undoDelete();
    expect(await db.progress.get(["a", 0])).toBeDefined();
    expect((await db.words.get("b"))?.note).toBe("changed after deletion");
  });
  it("duplicate remaps scan references and optionally copies both learning directions", async () => {
    await db.pages.add({
      id: "page",
      deckId: "en",
      scanGroupId: "g",
      createdAt: 1,
      image: new Blob(["image"]),
    });
    await db.words.update("a", {
      scanGroupId: "g",
      scanSource: "page;10;20;0,0,2,2;",
    });
    const id = await db.duplicateDeck("en", "Copy", true),
      word = (await db.words.where("deckId").equals(id).first())!,
      page = (await db.pages.where("deckId").equals(id).first())!;
    expect(word.scanSource?.startsWith(page.id + ";")).toBe(true);
    expect(word.scanGroupId).toBe(page.scanGroupId);
    expect(await db.progress.get([word.id, 0])).toBeDefined();
    expect(new Uint8Array(await page.image.arrayBuffer())).toEqual(
      new TextEncoder().encode("image"),
    );
  });
  it("merging preserves IDs and learning; moving words follows Android reset semantics", async () => {
    const targetId = await db.createDeck("Target", "SPRACHE", "en", "de");
    await db.mergeDecks("en", targetId);
    expect((await db.words.get("a"))?.deckId).toBe(targetId);
    expect(await db.progress.get(["a", 0])).toBeDefined();
    const other = await db.createDeck("Other", "SPRACHE", "en", "de");
    await db.transferWords(targetId, other, ["a"], true);
    expect(await db.progress.get(["a", 0])).toBeUndefined();
  });
  it("keeps duplicate target words and rejects CSV conflicts atomically", async () => {
    const target = await db.createDeck("Target", "SPRACHE", "en", "de");
    await db.words.add(
      newWord(target, { term: "APPLE", translation: "apfel" }),
    );
    expect(await db.transferWords("en", target, ["a"], true)).toEqual({
      transferred: 0,
      skipped: 1,
    });
    expect((await db.words.get("a"))?.deckId).toBe("en");
    const csv = await db.exportCsv();
    expect((await db.importCsv(csv)).imported).toBe(0);
  });
  it("reopens the persisted database without resetting progress or drafts", async () => {
    const name = db.name;
    await db.meta.put({ key: "importDraft", value: "unsaved text" });
    db.close();
    db = new VocabDB(name);
    expect(await db.progress.count()).toBe(2);
    expect(await db.setting("importDraft", "")).toBe("unsaved text");
  });
});
