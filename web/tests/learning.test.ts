import { describe, it, expect } from "vitest";
import reference from "./reference/fsrs.json";
import {
  review,
  DAY,
  checkAnswer,
  candidates,
  buildRound,
  dailyCounts,
  statistics,
  knowledge,
  type StudyOptions,
} from "../src/domain/learning";
import { newWord, type Memory, type Rating } from "../src/domain/models";
import { fixture, now } from "./fixtures";
const options: StudyOptions = {
  direction: "MIXED",
  filter: "DUE",
  limit: 20,
  favoritesOnly: false,
};
describe("Unmodified Kotlin FSRS reference", () => {
  for (const [i, row] of reference.entries())
    it(`matches Kotlin case ${i}: rating ${row.rating}`, () => {
      const result = review(
        (row.previous as Memory | undefined) ?? undefined,
        row.rating as Rating,
        row.now,
      );
      expect(result.dueAt).toBe(row.expected.dueAt);
      expect(result.reviews).toBe(row.expected.reviews);
      expect(result.lapses).toBe(row.expected.lapses);
      expect(result.lastReviewedAt).toBe(row.expected.lastReviewedAt);
      expect(result.stability).toBeCloseTo(row.expected.stability, 8);
      expect(result.difficulty).toBeCloseTo(row.expected.difficulty, 10);
    });
});
describe("Answer checking", () => {
  it.each([
    ["  GEBÄUDE ", "Haus", "Gebäude; Behausung", "de", "MATCH"],
    ["Haus", "das Haus", "", "de", "ARTICLE"],
    ["the house", "house", "", "en", "ARTICLE"],
    ["école", "l’école", "", "fr", "ARTICLE"],
    ["der Haus", "das Haus", "", "de", "ACCENT"],
    ["Huas", "Haus", "", "de", "TYPO"],
    ["ecole", "école", "", "fr", "ACCENT"],
    ["car", "cat", "", "en", "DIFFERENT"],
    [" ", "Haus", "", "de", "EMPTY"],
    ["amare", "amāre", "", "la", "ACCENT"],
    ["e\u0301cole", "école", "", "fr", "MATCH"],
  ])("classifies %s", (answer, primary, extra, language, kind) => {
    const result = checkAnswer(answer, primary, extra, language);
    expect(result.kind).toBe(kind);
    expect(result.accepted).toBe(["MATCH", "ARTICLE"].includes(kind));
  });
});
describe("Planner and statistics", () => {
  it("keeps directions separate and chooses overdue before new", () => {
    expect(candidates(fixture(), options, now).map((c) => c.key)).toEqual([
      "a:0",
      "a:1",
      "b:0",
    ]);
    expect(
      buildRound(fixture(), { ...options, limit: 1 }, now)
        .map((c) => c.key)
        .sort(),
    ).toEqual(["a:0", "a:1"]);
  });
  it("combines filters", () => {
    expect(
      candidates(fixture(), { ...options, filter: "WEAK" }, now).map(
        (c) => c.key,
      ),
    ).toEqual(["a:0"]);
    expect(
      candidates(
        fixture(),
        {
          ...options,
          deckId: "en",
          chapter: "unit 1",
          tag: "obst",
          filter: "NEW",
        },
        now,
      ).map((c) => c.key),
    ).toEqual(["a:1"]);
  });
  it("excludes archive automatically, allows explicit archived list", () => {
    const d = fixture();
    d.decks[0].isArchived = true;
    expect(candidates(d, options, now).map((c) => c.key)).toEqual(["b:0"]);
    expect(candidates(d, { ...options, deckId: "en" }, now)).toHaveLength(2);
  });
  it("supports all cards and empty or mixed import selection", () => {
    const d = fixture();
    d.words = Array.from({ length: 120 }, (_, i) =>
      newWord("en", {
        id: `w${i}`,
        createdAt: i,
        scanGroupId: i % 2 ? "import" : null,
      }),
    );
    d.progress = [];
    expect(buildRound(d, { ...options, limit: 0 }, now)).toHaveLength(240);
    expect(buildRound(d, { ...options, limit: 10 }, now)).toHaveLength(20);
    expect(buildRound(d, { ...options, scanGroupIds: [] }, now)).toHaveLength(
      0,
    );
    expect(
      buildRound(d, { ...options, scanGroupIds: [null], limit: 0 }, now),
    ).toHaveLength(120);
  });
  it("counts unique words on local dates and recognizes either direction as studied", () => {
    const d = fixture();
    d.logs = [
      {
        id: 1,
        wordId: "a",
        direction: 0,
        rating: 1,
        reviewedAt: Date.parse("2026-03-28T23:30:00Z"),
      },
      {
        id: 2,
        wordId: "a",
        direction: 1,
        rating: 3,
        reviewedAt: Date.parse("2026-03-29T01:30:00Z"),
      },
      {
        id: 3,
        wordId: "b",
        direction: 0,
        rating: 3,
        reviewedAt: Date.parse("2026-03-29T02:30:00Z"),
      },
    ];
    expect(dailyCounts(d.logs, "Europe/Berlin").get("2026-03-29")).toBe(2);
    expect(
      statistics(d, Date.parse("2026-03-29T12:00Z"), "Europe/Berlin")
        .studiedWords,
    ).toBe(2);
  });
  it("uses the latest failure and consecutive successes for knowledge", () => {
    const logs = [1, 3, 3, 3].map((rating, i) => ({
      id: i,
      wordId: "a",
      direction: 0 as const,
      rating: rating as Rating,
      reviewedAt: now + i * DAY,
    }));
    expect(knowledge(logs)).toBe("Sicher");
    logs.push({
      id: 9,
      wordId: "a",
      direction: 0,
      rating: 2,
      reviewedAt: now + 5 * DAY,
    });
    expect(knowledge(logs)).toBe("Üben");
  });
});
