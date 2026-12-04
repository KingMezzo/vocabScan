export type DeckType = "SPRACHE" | "LERNKARTEN";
export type Direction = 0 | 1; // Persisted Android ordinals; never reorder.
export type Rating = 1 | 2 | 3 | 4;
export type ThemeMode = "SYSTEM" | "LIGHT" | "DARK";
export const languages = {
  en: "Englisch",
  fr: "Französisch",
  de: "Deutsch",
  la: "Latein",
};
export type Language = keyof typeof languages;
export interface Folder {
  id: string;
  name: string;
  createdAt: number;
  isArchived: boolean;
  parentId: string | null;
}
export interface Deck {
  id: string;
  name: string;
  language: string;
  targetLanguage: string;
  type: DeckType;
  createdAt: number;
  folder: string;
  folderId: string | null;
  isArchived: boolean;
}
export interface Word {
  id: string;
  deckId: string;
  term: string;
  translation: string;
  note: string;
  createdAt: number;
  termAlternatives: string;
  translationAlternatives: string;
  chapter: string;
  tags: string;
  isFavorite: boolean;
  scanGroupId: string | null;
  scanSource: string | null;
}
export interface Memory {
  stability: number;
  difficulty: number;
  lastReviewedAt: number;
  reviews: number;
  lapses: number;
}
export interface Progress extends Memory {
  wordId: string;
  direction: Direction;
  dueAt: number;
}
export interface ReviewLog {
  id?: number;
  wordId: string;
  direction: Direction;
  rating: Rating;
  reviewedAt: number;
}
export interface Page {
  id: string;
  deckId: string;
  createdAt: number;
  scanGroupId: string | null;
  image: Blob;
}
export interface Settings {
  theme: ThemeMode;
  reminders: boolean;
  dailyGoal: number;
}
export interface Snapshot {
  folders: Folder[];
  decks: Deck[];
  words: Word[];
  progress: Progress[];
  logs: ReviewLog[];
  pages: Page[];
}
export interface SharedWord {
  term: string;
  translation: string;
  note: string;
  termAlternatives: string;
  translationAlternatives: string;
  chapter: string;
  tags: string;
  isFavorite: boolean;
}
export interface SharedDeck {
  name: string;
  type: DeckType;
  language: string;
  targetLanguage: string;
  words: SharedWord[];
}
export const defaultSettings: Settings = {
  theme: "SYSTEM",
  reminders: false,
  dailyGoal: 10,
};
export const emptySnapshot = (): Snapshot => ({
  folders: [],
  decks: [],
  words: [],
  progress: [],
  logs: [],
  pages: [],
});
export const id = () => crypto.randomUUID();
export function ensure(
  condition: unknown,
  message = "Ungültige Daten.",
): asserts condition {
  if (!condition) throw new Error(message);
}
export const compatible = (
  a: Pick<Deck, "type" | "language" | "targetLanguage">,
  b: Pick<Deck, "type" | "language" | "targetLanguage">,
) =>
  a.type === b.type &&
  a.language === b.language &&
  a.targetLanguage === b.targetLanguage;
export const validLanguages = (
  type: DeckType,
  source: string,
  target: string,
) =>
  type === "LERNKARTEN"
    ? source === "" && target === ""
    : Object.hasOwn(languages, source) && Object.hasOwn(languages, target);
export const pairKey = (term: string, translation: string) =>
  `${term.trim().toLowerCase()}\0${translation.trim().toLowerCase()}`;
export const wordTags = (raw: string) => [
  ...new Map(
    raw
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => [s.toLowerCase(), s]),
  ).values(),
];
export function folderPath(folders: Folder[], start: string | null): Folder[] {
  const result: Folder[] = [],
    seen = new Set<string>(),
    byId = new Map(folders.map((f) => [f.id, f]));
  let current = start;
  while (current && !seen.has(current)) {
    seen.add(current);
    const f = byId.get(current);
    if (!f) break;
    result.unshift(f);
    current = f.parentId;
  }
  return result;
}
export function newWord(deckId: string, values: Partial<Word> = {}): Word {
  return {
    id: id(),
    deckId,
    term: "",
    translation: "",
    note: "",
    createdAt: Date.now(),
    termAlternatives: "",
    translationAlternatives: "",
    chapter: "",
    tags: "",
    isFavorite: false,
    scanGroupId: null,
    scanSource: null,
    ...values,
  };
}
export const subject = (deck: Deck) =>
  deck.type === "LERNKARTEN"
    ? "Lernkarten"
    : `${languages[deck.language as Language]} → ${languages[deck.targetLanguage as Language]}`;
