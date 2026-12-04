import {
  ensure,
  validLanguages,
  type DeckType,
  type SharedWord,
} from "../domain/models";
export const header = [
  "deckId",
  "deck",
  "language",
  "term",
  "translation",
  "note",
  "termAlternatives",
  "translationAlternatives",
  "chapter",
  "tags",
  "isFavorite",
  "scanGroupId",
  "folder",
  "isArchived",
  "type",
  "targetLanguage",
];
export interface CsvRow extends SharedWord {
  deckId: string;
  deck: string;
  language: string;
  targetLanguage: string;
  type: DeckType;
  scanGroupId: string;
  folder: string;
  isArchived: boolean;
}
export function parseCsv(input: string, delimiter = ","): string[][] {
  const records: string[][] = [],
    fields: string[] = [];
  let field = "",
    quoted = false,
    closed = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '"') {
      if (quoted && input[i + 1] === '"') {
        field += '"';
        i++;
      } else if (quoted) {
        quoted = false;
        closed = true;
      } else if (!field && !closed) quoted = true;
      else throw new Error("Ungültiges Anführungszeichen");
    } else if (ch === delimiter && !quoted) {
      fields.push(field);
      field = "";
      closed = false;
    } else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      fields.push(field);
      records.push([...fields]);
      fields.length = 0;
      field = "";
      closed = false;
    } else {
      ensure(!closed, "Zeichen nach Anführungszeichen");
      field += ch;
    }
  }
  ensure(!quoted, "Nicht geschlossenes Anführungszeichen");
  if (field || fields.length || closed) {
    fields.push(field);
    records.push(fields);
  }
  return records;
}
export function decodeCsv(text: string): CsvRow[] {
  const [columns, ...rows] = parseCsv(text.replace(/^\uFEFF/, ""));
  ensure(
    columns &&
      [6, 10, 11, 12, 14, 15, 16].includes(columns.length) &&
      columns.every((s, i) => s === header[i]),
    "Unbekannte CSV-Spalten",
  );
  const boolean = (s: string) => {
    ensure(s === "true" || s === "false", "Ungültiger Wahrheitswert");
    return s === "true";
  };
  return rows
    .filter((r) => r.length !== 1 || r[0] !== "")
    .map((f) => {
      ensure(f.length === columns.length, "Ungültige Spaltenzahl");
      const type = (f[14] ?? "SPRACHE") as DeckType,
        targetLanguage = f[15] ?? (type === "LERNKARTEN" ? "" : "de");
      ensure(
        ["SPRACHE", "LERNKARTEN"].includes(type) &&
          validLanguages(type, f[2], targetLanguage) &&
          f[1].trim(),
        "Ungültige Liste",
      );
      ensure(!f[3].trim() === !f[4].trim(), "Unvollständige Karte");
      const folder = f[12] ?? "";
      ensure(
        folder.length <= 2048 && folder.split("/").every((p) => p.length <= 80),
        "Ordnername ist zu lang",
      );
      return {
        deckId: f[0],
        deck: f[1],
        language: f[2],
        term: f[3],
        translation: f[4],
        note: f[5],
        termAlternatives: f[6] ?? "",
        translationAlternatives: f[7] ?? "",
        chapter: f[8] ?? "",
        tags: f[9] ?? "",
        isFavorite: boolean(f[10] ?? "false"),
        scanGroupId: f[11] ?? "",
        folder,
        isArchived: boolean(f[13] ?? "false"),
        type,
        targetLanguage,
      };
    });
}
const quote = (s: string) =>
  /[,"\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
export const encodeCsv = (rows: CsvRow[]) =>
  header.join(",") +
  "\n" +
  rows
    .map((r) =>
      header.map((k) => quote(String(r[k as keyof CsvRow]))).join(","),
    )
    .join("\n") +
  (rows.length ? "\n" : "");
export function decodeCardText(text: string, delimiter: string) {
  ensure([";", ",", "\t", "|"].includes(delimiter));
  const rows = parseCsv(text.replace(/^\uFEFF/, ""), delimiter).filter(
    (r) => r.length !== 1 || r[0].trim(),
  );
  ensure(rows.length, "Noch keine Karten.");
  return rows.map((r, i) => {
    ensure(
      r.length >= 2 && r.length <= 4 && r[0].trim() && r[1].trim(),
      `Zeile ${i + 1}: Vorderseite und Rückseite prüfen.`,
    );
    return r.map((s) => s.trim());
  });
}
