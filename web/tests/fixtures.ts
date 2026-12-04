import {
  emptySnapshot,
  newWord,
  type Deck,
  type Snapshot,
  type SharedDeck,
} from "../src/domain/models";
export const now = 1_700_000_000_000;
export function fixture(): Snapshot {
  const decks: Deck[] = [
    {
      id: "en",
      name: "English",
      type: "SPRACHE",
      language: "en",
      targetLanguage: "de",
      folder: "",
      folderId: null,
      createdAt: 1,
      isArchived: false,
    },
    {
      id: "fr",
      name: "Français",
      type: "SPRACHE",
      language: "fr",
      targetLanguage: "de",
      folder: "",
      folderId: null,
      createdAt: 2,
      isArchived: false,
    },
  ];
  return {
    ...emptySnapshot(),
    decks,
    words: [
      newWord("en", {
        id: "a",
        term: "apple",
        translation: "Apfel",
        chapter: "Unit 1",
        tags: "Schule, Obst",
        createdAt: 1,
      }),
      newWord("fr", {
        id: "b",
        term: "école",
        translation: "Schule",
        chapter: "Unité 2",
        tags: "Schule",
        createdAt: 2,
      }),
    ],
    progress: [
      {
        wordId: "a",
        direction: 0,
        stability: 2,
        difficulty: 8,
        lastReviewedAt: now - 100,
        dueAt: now - 10,
        reviews: 2,
        lapses: 1,
      },
      {
        wordId: "b",
        direction: 1,
        stability: 20,
        difficulty: 3,
        lastReviewedAt: now - 100,
        dueAt: now + 10000,
        reviews: 5,
        lapses: 0,
      },
    ],
  };
}
export const shared: SharedDeck = {
  name: "Obst",
  type: "SPRACHE",
  language: "fr",
  targetLanguage: "de",
  words: [
    {
      term: "la pomme",
      translation: "der Apfel",
      note: 'Beispiel\n"Bonjour"',
      termAlternatives: "une pomme",
      translationAlternatives: "Apfel",
      tags: "Obst, Essen",
      chapter: "1",
      isFavorite: true,
    },
  ],
};
