import { gzipSync, strToU8, strFromU8, Gunzip } from "fflate";
import {
  ensure,
  validLanguages,
  type SharedDeck,
  type DeckType,
} from "../domain/models";
import { array, object, sharedWord, string, strictJson } from "./json";
const hash = async (s: string) =>
  [
    ...new Uint8Array(
      await crypto.subtle.digest("SHA-256", strToU8(s).buffer as ArrayBuffer),
    ),
  ]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 16);
export async function encodeQr(deck: SharedDeck) {
  const json = strToU8(JSON.stringify(deck));
  ensure(
    json.length <= 1_000_000,
    "Diese Liste ist für QR-Codes zu groß. Nutze CSV.",
  );
  const packed = gzipSync(json);
  const encoded = btoa(
    Array.from(packed, (n) => String.fromCharCode(n)).join(""),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  const chunks = encoded.match(/.{1,800}/g)!;
  ensure(
    chunks.length <= 80,
    "Diese Liste braucht zu viele QR-Codes. Nutze CSV.",
  );
  const id = await hash(encoded);
  return chunks.map((c, i) => `VS2:${id}:${i + 1}:${chunks.length}:${c}`);
}
export class QrCollector {
  parts = new Map<number, string>();
  protocol = "";
  id = "";
  expected = 0;
  get received() {
    return this.parts.size;
  }
  get frames() {
    return [...this.parts]
      .sort(([a], [b]) => a - b)
      .map(
        ([i, c]) => `${this.protocol}:${this.id}:${i}:${this.expected}:${c}`,
      );
  }
  async accept(frame: string): Promise<SharedDeck | undefined> {
    const v = frame.split(":");
    ensure(
      v.length === 5 &&
        ["VS1", "VS2"].includes(v[0]) &&
        /^[a-f0-9]{16}$/.test(v[1]),
      "Das ist kein VocabScan-QR-Code.",
    );
    const index = Number(v[2]),
      count = Number(v[3]);
    ensure(
      Number.isInteger(count) &&
        count >= 1 &&
        count <= 80 &&
        Number.isInteger(index) &&
        index >= 1 &&
        index <= count &&
        v[4].length <= 800 &&
        /^[A-Za-z0-9_-]+$/.test(v[4]),
      "Ungültiger QR-Code",
    );
    if (!this.id) {
      this.id = v[1];
      this.protocol = v[0];
      this.expected = count;
    }
    ensure(
      this.id === v[1] && this.protocol === v[0] && this.expected === count,
      "Dieser Code gehört zu einer anderen Liste.",
    );
    ensure(
      !this.parts.has(index) || this.parts.get(index) === v[4],
      "Widersprüchlicher QR-Code",
    );
    this.parts.set(index, v[4]);
    if (this.received !== this.expected) return;
    const encoded = [...this.parts]
      .sort(([a], [b]) => a - b)
      .map(([, s]) => s)
      .join("");
    if ((await hash(encoded)) !== this.id) {
      this.id = "";
      this.expected = 0;
      this.parts.clear();
      throw new Error("Die QR-Codes sind beschädigt. Bitte erneut beginnen.");
    }
    const raw = atob(encoded.replaceAll("-", "+").replaceAll("_", "/"));
    const chunks: Uint8Array[] = [];
    let size = 0;
    const gunzip = new Gunzip((bytes) => {
      size += bytes.length;
      ensure(size <= 1_000_000, "QR-Liste ist zu groß");
      chunks.push(bytes);
    });
    gunzip.push(
      Uint8Array.from(raw, (c) => c.charCodeAt(0)),
      true,
    );
    const json = new Uint8Array(size);
    let offset = 0;
    for (const c of chunks) {
      json.set(c, offset);
      offset += c.length;
    }
    const root = object(strictJson(strFromU8(json))),
      name = string(root, "name").trim(),
      type = string(root, "type", "SPRACHE") as DeckType,
      language = string(root, "language"),
      targetLanguage = string(
        root,
        "targetLanguage",
        type === "LERNKARTEN" ? "" : "de",
      );
    ensure(
      name &&
        ["SPRACHE", "LERNKARTEN"].includes(type) &&
        validLanguages(type, language, targetLanguage),
      "Ungültige Liste",
    );
    if (this.protocol === "VS2")
      ensure(Object.hasOwn(root, "targetLanguage"), "Zielsprache fehlt");
    const rows = array(root, "words");
    ensure(
      rows.length >= 1 && rows.length <= 5000,
      "Keine oder zu viele Karten",
    );
    return {
      name,
      type,
      language,
      targetLanguage,
      words: rows.map(sharedWord),
    };
  }
}
