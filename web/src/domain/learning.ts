import type {
  Deck,
  Direction,
  Memory,
  Progress,
  Rating,
  ReviewLog,
  Snapshot,
  Word,
} from "./models";
import { wordTags } from "./models";

export const DAY = 86_400_000;
const w = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666,
  0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658,
  0.1542,
];
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
const initialDifficulty = (grade: number) =>
  clamp(w[4] - Math.exp(w[5] * (grade - 1)) + 1, 1, 10);
const factor = Math.pow(0.9, -1 / w[20]) - 1;
/** Direct port of Android FsrsScheduler, including same-day and lapse behavior. */
export function review(
  previous: Memory | undefined,
  rating: Rating,
  now: number,
): Memory & { dueAt: number } {
  let difficulty: number, stability: number;
  if (!previous) {
    difficulty = initialDifficulty(rating);
    stability = w[rating - 1];
  } else {
    const oldD = clamp(previous.difficulty, 1, 10),
      oldS = clamp(previous.stability, 0.01, 36500);
    const damped = oldD + (-w[6] * (rating - 3) * (10 - oldD)) / 9;
    difficulty = clamp(
      w[7] * initialDifficulty(4) + (1 - w[7]) * damped,
      1,
      10,
    );
    const elapsed = Math.max(0, (now - previous.lastReviewedAt) / DAY);
    const recall = Math.pow(1 + (factor * elapsed) / oldS, -w[20]);
    if (elapsed < 1) {
      const next =
        oldS * Math.exp(w[17] * (rating - 3 + w[18])) * Math.pow(oldS, -w[19]);
      stability = rating === 1 ? next : Math.max(oldS, next);
    } else if (rating === 1)
      stability =
        w[11] *
        Math.pow(oldD, -w[12]) *
        (Math.pow(oldS + 1, w[13]) - 1) *
        Math.exp(w[14] * (1 - recall));
    else
      stability =
        oldS *
        (1 +
          Math.exp(w[8]) *
            (11 - oldD) *
            Math.pow(oldS, -w[9]) *
            (Math.exp(w[10] * (1 - recall)) - 1) *
            (rating === 2 ? w[15] : rating === 4 ? w[16] : 1));
    stability = clamp(stability, 0.01, 36500);
  }
  const days = Math.round(
    clamp((stability / factor) * (Math.pow(0.9, -1 / w[20]) - 1), 1, 36500),
  );
  return {
    stability,
    difficulty,
    lastReviewedAt: now,
    dueAt: now + (rating === 1 ? 60000 : days * DAY),
    reviews: (previous?.reviews ?? 0) + 1,
    lapses: (previous?.lapses ?? 0) + (rating === 1 ? 1 : 0),
  };
}
export const isDue = (dueAt: number | undefined, now: number) =>
  dueAt === undefined || dueAt <= now;
export const normalize = (s: string) =>
  s
    .trim()
    .normalize("NFC")
    .toLowerCase()
    .replaceAll("’", "'")
    .replace(/\s+/gu, " ");
export function alternatives(primary: string, extra: string) {
  const seen = new Set<string>();
  return [primary, ...extra.split(/[\n;]/)]
    .map((s) => s.trim())
    .filter((s) => s && !seen.has(normalize(s)) && !!seen.add(normalize(s)));
}
function stripArticle(value: string, language: string) {
  const list: Record<string, string[]> = {
    de: ["der ", "die ", "das ", "ein ", "eine "],
    en: ["the ", "an ", "a "],
    fr: ["les ", "des ", "une ", "un ", "le ", "la ", "l'"],
  };
  const prefix = list[language]?.find(
    (s) => value.startsWith(s) && value.length > s.length,
  );
  return prefix ? value.slice(prefix.length) : value;
}
export function distance(a: string, b: string): number {
  if (a.length > 200 || b.length > 200) return Math.max(a.length, b.length);
  const m = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) =>
      i === 0 ? j : j === 0 ? i : 0,
    ),
  );
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      m[i][j] = Math.min(
        m[i - 1][j] + 1,
        m[i][j - 1] + 1,
        m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        m[i][j] = Math.min(m[i][j], m[i - 2][j - 2] + 1);
    }
  return m[a.length][b.length];
}
export type AnswerKind =
  "MATCH" | "ARTICLE" | "ACCENT" | "TYPO" | "DIFFERENT" | "EMPTY";
export function checkAnswer(
  answer: string,
  primary: string,
  extra: string,
  language: string,
): { kind: AnswerKind; accepted: boolean; closest?: string } {
  const input = normalize(answer),
    allowed = alternatives(primary, extra),
    stripped = stripArticle(input, language);
  const result = (kind: AnswerKind, closest?: string) => ({
    kind,
    closest,
    accepted: kind === "MATCH" || kind === "ARTICLE",
  });
  if (!input) return result("EMPTY");
  let found = allowed.find((s) => normalize(s) === input);
  if (found) return result("MATCH", found);
  found = allowed.find(
    (s) =>
      input === stripArticle(normalize(s), language) ||
      stripped === normalize(s),
  );
  if (found) return result("ARTICLE", found);
  const noAccents = (s: string) => s.normalize("NFD").replace(/\p{M}+/gu, "");
  found = allowed.find(
    (s) =>
      noAccents(stripped) === noAccents(stripArticle(normalize(s), language)),
  );
  if (found) return result("ACCENT", found);
  const closest = allowed.reduce<string | undefined>(
    (best, s) =>
      best === undefined ||
      distance(stripped, stripArticle(normalize(s), language)) <
        distance(stripped, stripArticle(normalize(best), language))
        ? s
        : best,
    undefined,
  );
  if (closest) {
    const target = stripArticle(normalize(closest), language);
    if (
      distance(stripped, target) <=
      (target.length >= 8 ? 2 : target.length >= 4 ? 1 : 0)
    )
      return result("TYPO", closest);
  }
  return result("DIFFERENT", closest);
}
export interface StudyOptions {
  deckId?: string;
  direction: "FORWARD" | "REVERSE" | "MIXED";
  filter: "DUE" | "WEAK" | "NEW" | "ALL";
  chapter?: string;
  tag?: string;
  limit: number;
  favoritesOnly: boolean;
  scanGroupIds?: (string | null)[];
}
export interface StudyCard {
  wordId: string;
  deckId: string;
  direction: Direction;
  key: string;
}
export interface Attempt {
  card: StudyCard;
  rating: Rating;
  nextDueAt: number;
}
export interface Session {
  id: string;
  mode: "INPUT" | "CARDS";
  queue: StudyCard[];
  total: number;
  completed: number;
  attempt: number;
  results: Attempt[];
  startedAt: number;
  endedAt?: number;
}
export function candidates(
  data: Snapshot,
  options: StudyOptions,
  now: number,
): StudyCard[] {
  const states = new Map(
    data.progress.map((p) => [`${p.wordId}:${p.direction}`, p]),
  );
  const decks = new Map(
    data.decks
      .filter((d) => (options.deckId ? d.id === options.deckId : !d.isArchived))
      .map((d) => [d.id, d]),
  );
  const words = new Map(data.words.map((w) => [w.id, w]));
  return data.words
    .filter(
      (w) =>
        decks.has(w.deckId) &&
        (!options.favoritesOnly || w.isFavorite) &&
        (options.scanGroupIds === undefined ||
          options.scanGroupIds.includes(w.scanGroupId)) &&
        (!options.chapter ||
          w.chapter.toLowerCase() === options.chapter.toLowerCase()) &&
        (!options.tag ||
          wordTags(w.tags).some(
            (t) => t.toLowerCase() === options.tag!.toLowerCase(),
          )),
    )
    .flatMap((w) =>
      (
        (options.direction === "MIXED"
          ? [0, 1]
          : [options.direction === "REVERSE" ? 1 : 0]) as Direction[]
      ).map((direction) => ({
        wordId: w.id,
        deckId: w.deckId,
        direction,
        key: `${w.id}:${direction}`,
      })),
    )
    .filter((c) => {
      const s = states.get(c.key);
      return (
        options.filter === "ALL" ||
        (options.filter === "DUE"
          ? isDue(s?.dueAt, now)
          : options.filter === "NEW"
            ? !s
            : !!s && (s.stability < 7 || s.difficulty >= 7))
      );
    })
    .sort(
      (a, b) =>
        (states.get(a.key)?.dueAt ?? Number.MAX_SAFE_INTEGER) -
          (states.get(b.key)?.dueAt ?? Number.MAX_SAFE_INTEGER) ||
        words.get(a.wordId)!.createdAt - words.get(b.wordId)!.createdAt ||
        (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
    );
}
export function buildRound(
  data: Snapshot,
  options: StudyOptions,
  now: number,
  random = Math.random,
) {
  const all = candidates(data, options, now),
    ids = new Set(
      [...new Set(all.map((c) => c.wordId))].slice(
        0,
        options.limit === 0 ? undefined : Math.max(1, options.limit),
      ),
    );
  const round = all.filter((c) => ids.has(c.wordId));
  for (let i = round.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [round[i], round[j]] = [round[j], round[i]];
  }
  return round;
}
export const localDay = (timestamp: number, zone?: string) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(timestamp);
export function dailyCounts(logs: ReviewLog[], zone?: string) {
  const days = new Map<string, Set<string>>();
  for (const log of logs) {
    const day = localDay(log.reviewedAt, zone);
    if (!days.has(day)) days.set(day, new Set());
    days.get(day)!.add(log.wordId);
  }
  return new Map([...days].map(([day, ids]) => [day, ids.size]));
}
export function statistics(data: Snapshot, now: number, zone?: string) {
  const active = new Set(
      data.decks.filter((d) => !d.isArchived).map((d) => d.id),
    ),
    words = data.words.filter((w) => active.has(w.deckId));
  const ids = new Set(words.map((w) => w.id)),
    logs = data.logs.filter((l) => ids.has(l.wordId));
  const studied = new Set([
    ...data.progress.filter((p) => p.reviews > 0).map((p) => p.wordId),
    ...logs.map((l) => l.wordId),
  ]);
  const counts = dailyCounts(logs, zone),
    allCounts = dailyCounts(data.logs, zone);
  const shiftDay = (day: string, delta: number) =>
    new Date(Date.parse(day + "T12:00:00Z") + delta * DAY)
      .toISOString()
      .slice(0, 10);
  const today = localDay(now, zone);
  let cursor = today;
  let streak = 0;
  if (!counts.has(cursor)) cursor = shiftDay(cursor, -1);
  while (counts.has(cursor)) {
    streak++;
    cursor = shiftDay(cursor, -1);
  }
  const recentDate = shiftDay(today, -29);
  const recent = logs.filter((l) => localDay(l.reviewedAt, zone) >= recentDate);
  return {
    today: counts.get(localDay(now, zone)) ?? 0,
    due: new Set(
      candidates(
        data,
        { direction: "MIXED", filter: "DUE", limit: 0, favoritesOnly: false },
        now,
      ).map((c) => c.wordId),
    ).size,
    streak,
    totalReviews: logs.length,
    studiedWords: words.filter((w) => studied.has(w.id)).length,
    totalWords: words.length,
    goodOrEasyPercent: recent.length
      ? Math.trunc(
          (100 * recent.filter((l) => l.rating >= 3).length) / recent.length,
        )
      : null,
    counts: allCounts,
  };
}
export function knowledge(logs: ReviewLog[], progress?: Progress) {
  if (!logs.length) return progress ? "Im Aufbau" : "Neu";
  const latest = [...logs].sort(
    (a, b) => b.reviewedAt - a.reviewedAt || (b.id ?? 0) - (a.id ?? 0),
  );
  if (latest[0].rating <= 2) return "Üben";
  const firstFailure = latest.findIndex((l) => l.rating < 3),
    consecutive = firstFailure < 0 ? latest.length : firstFailure;
  return consecutive >= 3 ? "Sicher" : consecutive >= 2 ? "Gut" : "Im Aufbau";
}
export function cardSides(card: StudyCard, word: Word, deck: Deck) {
  return {
    prompt: card.direction === 0 ? word.term : word.translation,
    solution: card.direction === 0 ? word.translation : word.term,
    extra:
      card.direction === 0
        ? word.translationAlternatives
        : word.termAlternatives,
    promptLanguage: card.direction === 0 ? deck.language : deck.targetLanguage,
    answerLanguage: card.direction === 0 ? deck.targetLanguage : deck.language,
  };
}
