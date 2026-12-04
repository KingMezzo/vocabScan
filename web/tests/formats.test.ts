import { describe, it, expect } from "vitest";
import { gzipSync, strToU8, zipSync, unzipSync, strFromU8 } from "fflate";
import {
  decodeJson,
  encodeJson,
  aiPrompt,
  strictJson,
} from "../src/formats/json";
import {
  decodeCsv,
  encodeCsv,
  header,
  decodeCardText,
} from "../src/formats/csv";
import { encodeQr, QrCollector } from "../src/formats/qr";
import { readBackup, writeBackup, sha256 } from "../src/formats/backup";
import { defaultSettings } from "../src/domain/models";
import { fixture, shared } from "./fixtures";
describe("Strict JSON import", () => {
  it("keeps Android integer-version and depth validation", () => {
    expect(() =>
      decodeJson(encodeJson(shared).replace('"version": 1', '"version": 1.0')),
    ).toThrow(/Version/);
    expect(() =>
      strictJson("[".repeat(32) + "0" + "]".repeat(32)),
    ).not.toThrow();
    expect(() => strictJson("[".repeat(33) + "0" + "]".repeat(33))).toThrow(
      /verschachtelt/,
    );
  });
  it("accepts BOM, code fences, extensions and all metadata", () => {
    expect(
      decodeJson("\uFEFF```json\n" + encodeJson(shared) + "\n```"),
    ).toEqual(shared);
    expect(
      decodeJson(
        JSON.stringify({ ...JSON.parse(encodeJson(shared)), extra: true }),
      ),
    ).toEqual(shared);
  });
  it.each([
    '{"a":1,"a":2}',
    '{"a":1,}',
    '{/*comment*/"a":1}',
    '{"a":NaN}',
    '{"a":1} extra',
  ])("rejects invalid JSON %s", (text) =>
    expect(() => strictJson(text)).toThrow(),
  );
  it("rejects wrong field types, missing fields, future versions and UTF-8 byte limit", () => {
    for (const root of [
      { ...JSON.parse(encodeJson(shared)), version: 2 },
      {
        ...JSON.parse(encodeJson(shared)),
        words: [{ term: "x", translation: "y", note: null }],
      },
      { ...JSON.parse(encodeJson(shared)), language: "xx" },
    ])
      expect(() => decodeJson(JSON.stringify(root))).toThrow();
    expect(() => decodeJson("é".repeat(500001))).toThrow(/groß/);
  });
  it("normalizes known flashcard languages, enforces side lengths and card limits", () => {
    const root = {
      ...JSON.parse(encodeJson(shared)),
      type: "LERNKARTEN",
      language: "de",
      targetLanguage: "en",
    };
    expect(decodeJson(JSON.stringify(root)).language).toBe("");
    expect(() =>
      decodeJson(
        JSON.stringify({
          ...root,
          words: [{ term: "x", translation: "y".repeat(1001) }],
        }),
      ),
    ).toThrow(/lang/);
    expect(() =>
      decodeJson(
        JSON.stringify({
          ...JSON.parse(encodeJson(shared)),
          words: Array(301).fill(shared.words[0]),
        }),
      ),
    ).toThrow(/300/);
  });
  it("all language and card prompts contain decodable schema examples", () => {
    for (const type of ["SPRACHE", "LERNKARTEN"] as const)
      for (const source of ["en", "fr", "de", "la"])
        for (const target of ["en", "fr", "de", "la"]) {
          const prompt = aiPrompt(type, source, target, 60, "BULLETS");
          const block = prompt.match(/```json\n([\s\S]*?)\n```/)![1];
          expect(decodeJson(block).type).toBe(type);
          expect(prompt).toContain("300 Karten");
        }
  });
});
describe("CSV compatibility", () => {
  const row = {
    ...shared.words[0],
    deckId: "x",
    deck: "Français",
    language: "fr",
    targetLanguage: "de",
    type: "SPRACHE" as const,
    folder: "Schule/Sprachen",
    isArchived: false,
    scanGroupId: "scan",
  };
  it("round-trips quotes, newlines, accents and nested folders", () =>
    expect(decodeCsv(encodeCsv([row]))).toEqual([row]));
  it.each([6, 10, 11, 12, 14, 15, 16])(
    "reads Android header with %i fields",
    (size) => {
      const encoded = encodeCsv([row]);
      const all = decodeCsv(encoded)[0];
      const simple = { ...all, note: "note" };
      const cells = header.map((k) => String(simple[k as keyof typeof simple]));
      const text =
        "\uFEFF" +
        header.slice(0, size).join(",") +
        "\r\n" +
        cells
          .slice(0, size)
          .map((s) => '"' + s.replaceAll('"', '""') + '"')
          .join(",") +
        "\r\n";
      expect(decodeCsv(text)[0].targetLanguage).toBe("de");
    },
  );
  it("rejects malformed rows and handles multiline card text", () => {
    expect(() => decodeCsv(header.join(",") + "\na,b")).toThrow();
    expect(
      decodeCardText('"Frage; eins";"Antwort\nZwei";Notiz;Tag', ";")[0],
    ).toEqual(["Frage; eins", "Antwort\nZwei", "Notiz", "Tag"]);
  });
});
describe("QR compatibility", () => {
  it("collects VS2 frames backwards and tolerates identical repeats", async () => {
    const frames = await encodeQr({
      ...shared,
      words: Array.from({ length: 100 }, (_, i) => ({
        ...shared.words[0],
        term: "Word " + i + " " + Math.sin(i),
      })),
    });
    expect(frames.length).toBeGreaterThan(1);
    const c = new QrCollector();
    await c.accept(frames.at(-1)!);
    await c.accept(frames.at(-1)!);
    let result;
    for (const f of frames) result = await c.accept(f);
    expect(result?.words).toHaveLength(100);
  });
  it("reads legacy VS1 without targetLanguage", async () => {
    const legacy = { ...shared, targetLanguage: undefined };
    const packed = gzipSync(strToU8(JSON.stringify(legacy)));
    const raw = Buffer.from(packed).toString("base64url"),
      id = (await sha256(new Blob([raw]))).slice(0, 16);
    expect(
      (await new QrCollector().accept(`VS1:${id}:1:1:${raw}`))?.targetLanguage,
    ).toBe("de");
  });
  it("rejects mixed transfers and conflicting parts", async () => {
    const a = await encodeQr(shared),
      b = await encodeQr({ ...shared, name: "other" });
    const c = new QrCollector();
    await c.accept(a[0]);
    await expect(c.accept(b[0])).rejects.toThrow(/anderen Liste/);
    await expect(
      new QrCollector().accept("https://example.com"),
    ).rejects.toThrow();
  });
});
describe("ZIP integrity and versions", () => {
  it("preserves image bytes, scan metadata, settings, progress and logs", async () => {
    const data = fixture();
    data.pages = [
      {
        id: "p",
        deckId: "en",
        createdAt: 1,
        scanGroupId: "g",
        image: new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])]),
      },
    ];
    data.words[0].scanSource = "p;100;100;0,0,50,50;";
    data.words[0].scanGroupId = "g";
    const result = await readBackup(await writeBackup(data, defaultSettings));
    expect(result.settings).toEqual(defaultSettings);
    expect(result.data.progress).toEqual(data.progress);
    expect(result.data.words).toEqual(data.words);
    expect(
      new Uint8Array(await result.data.pages[0].image.arrayBuffer()),
    ).toEqual(new Uint8Array(await data.pages[0].image.arrayBuffer()));
  });
  it.each([1, 2, 3])("reads Android ZIP version %i", async (version) => {
    const file = await writeBackup(fixture(), defaultSettings),
      entries = unzipSync(new Uint8Array(await file.arrayBuffer())),
      manifest = JSON.parse(strFromU8(entries["manifest.json"]));
    manifest.version = version;
    if (version === 1) {
      delete manifest.folders;
      for (const d of manifest.decks) {
        delete d.type;
        delete d.targetLanguage;
      }
    }
    entries["manifest.json"] = strToU8(JSON.stringify(manifest));
    expect(
      (await readBackup(new Blob([zipSync(entries).buffer as ArrayBuffer])))
        .data.words,
    ).toHaveLength(2);
  });
  it("rejects unrecognized paths, duplicate keys, missing and corrupt images", async () => {
    await expect(
      readBackup(
        new Blob([
          zipSync({ "../secrets": strToU8("x") }).buffer as ArrayBuffer,
        ]),
      ),
    ).rejects.toThrow();
    const data = fixture();
    data.pages = [
      {
        id: "p",
        deckId: "en",
        createdAt: 1,
        scanGroupId: null,
        image: new Blob(["original"]),
      },
    ];
    const file = await writeBackup(data, defaultSettings),
      entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
    entries["images/p"] = strToU8("modified");
    await expect(
      readBackup(new Blob([zipSync(entries).buffer as ArrayBuffer])),
    ).rejects.toThrow(/beschädigt/);
    delete entries["images/p"];
    await expect(
      readBackup(new Blob([zipSync(entries).buffer as ArrayBuffer])),
    ).rejects.toThrow(/Manifest/);
  });
});
