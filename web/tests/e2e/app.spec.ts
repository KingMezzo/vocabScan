import { test, expect, type Page } from "@playwright/test";
const payload = JSON.stringify({
  format: "vocabscan",
  version: 1,
  name: "Französisch – Obst",
  type: "SPRACHE",
  language: "fr",
  targetLanguage: "de",
  words: [
    {
      term: "la pomme",
      translation: "der Apfel",
      note: "Beispiel: Une pomme.",
    },
    { term: "la pomme", translation: "der Apfel" },
  ],
});
async function welcome(page: Page) {
  await page.goto("./");
  await page.getByRole("button", { name: "Los geht’s" }).click();
  await expect(page.getByRole("heading", { name: "Lernen" })).toBeVisible();
}
async function importList(page: Page) {
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Importieren", exact: true })
    .click();
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  await page.getByRole("textbox", { name: "JSON-Antwort" }).fill(payload);
  await page.getByRole("button", { name: "Vorschau öffnen" }).click();
  await expect(page.getByText("1 neue Karten")).toBeVisible();
  await expect(page.getByText("1 Duplikate")).toBeVisible();
  await page
    .getByRole("button", { name: "Karten importieren", exact: true })
    .click();
  await expect(page).toHaveURL(/#\/deck\//);
  await expect(
    page.getByRole("heading", { name: "Französisch – Obst", exact: true }),
  ).toBeVisible();
}
test("import, learning, reload and offline navigation preserve progress", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await welcome(page);
  await importList(page);
  await page.getByRole("button", { name: "Liste lernen", exact: true }).click();
  await page.getByRole("button", { name: "Vorwärts", exact: true }).click();
  await page
    .getByRole("button", { name: "Lernrunde starten", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Karte umdrehen: Vorderseite sichtbar" })
    .click();
  await page.getByRole("button", { name: "Gut", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Runde beendet" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Runde abschließen" }).click();
  await expect(
    page.getByRole("heading", { name: "Lernen", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Lernen" })).toBeVisible();
  await expect(page.getByText("1/10", { exact: true })).toBeVisible();
  await expect(page.getByText("Offline bereit", { exact: true })).toBeVisible({
    timeout: 20000,
  });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Lernen" })).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Bibliothek", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Französisch – Obst" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("JSON draft and active learning round survive app reload", async ({
  page,
}) => {
  await welcome(page);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Importieren", exact: true })
    .click();
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  await page.getByRole("textbox", { name: "JSON-Antwort" }).fill(payload);
  await page.reload();
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "JSON-Antwort" })).toHaveValue(
    payload,
  );
  await page.getByRole("button", { name: "Vorschau öffnen" }).click();
  await page
    .getByRole("button", { name: "Karten importieren", exact: true })
    .click();
  await page.getByRole("button", { name: "Liste lernen", exact: true }).click();
  await page
    .getByRole("button", { name: "Lernrunde starten", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Karte umdrehen: Vorderseite sichtbar" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Karte umdrehen: Vorderseite sichtbar" }),
  ).toBeVisible();
});
test("ZIP worker round-trip, delete, undo and theme settings", async ({
  page,
}) => {
  await welcome(page);
  await importList(page);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Einstellungen", exact: true })
    .click();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "ZIP-Sicherung erstellen" }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).toBeTruthy();
  await expect(
    page.getByRole("button", { name: "ZIP wiederherstellen", exact: true }),
  ).toBeEnabled();
  await page.locator("input[type=file]").setInputFiles(path!);
  await expect(
    page.getByRole("heading", { name: "Gesamten Bestand ersetzen?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Bestätigen", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Gesamten Bestand ersetzen?" }),
  ).not.toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Bibliothek", exact: true })
    .click();
  await page.getByRole("button", { name: "Liste öffnen", exact: true }).click();
  await expect(page.getByText("la pomme", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Verwalten & teilen" }).click();
  await page
    .getByRole("button", { name: "Liste löschen", exact: true })
    .click();
  await page.getByRole("button", { name: "Bestätigen", exact: true }).click();
  await page
    .getByRole("button", { name: "Letztes Löschen rückgängig" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Französisch – Obst", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Einstellungen", exact: true })
    .click();
  await page.getByRole("button", { name: "Dunkel", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Dunkel", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Dunkel", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});
test("malformed input is rejected without creating cards", async ({ page }) => {
  await welcome(page);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Importieren", exact: true })
    .click();
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  await page
    .getByRole("textbox", { name: "JSON-Antwort" })
    .fill('{"format":"vocabscan","format":"other"}');
  await expect(
    page.getByText("Ein JSON-Feld kommt mehrfach vor."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Vorschau öffnen" }),
  ).toBeDisabled();
});

test("answer correction and QR export work on first use offline", async ({
  page,
  context,
}) => {
  await welcome(page);
  await importList(page);
  await expect(page.getByText("Offline bereit", { exact: true })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Verwalten & teilen" }).click();
  await page.getByRole("button", { name: "Per QR teilen" }).click();
  const image = page.getByRole("img", { name: "VocabScan QR-Code 1 von 1" });
  await expect(image).toBeVisible();
  await expect
    .poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0);
  await page
    .getByRole("dialog")
    .filter({ has: page.getByRole("heading", { name: "Liste per QR teilen" }) })
    .getByRole("button", { name: "Schließen", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Liste per QR teilen", exact: true }),
  ).not.toBeVisible();
  await page
    .getByRole("dialog", { name: "Liste verwalten & teilen", exact: true })
    .getByRole("button", { name: "Schließen", exact: true })
    .click();
  await page.getByRole("button", { name: "Liste lernen", exact: true }).click();
  await page.getByRole("button", { name: "Vorwärts", exact: true }).click();
  await page.getByRole("button", { name: "Eingeben" }).click();
  await page
    .getByRole("button", { name: "Lernrunde starten", exact: true })
    .click();
  await page.getByRole("textbox", { name: "Deine Antwort" }).fill("Apfle");
  await page
    .getByRole("button", { name: "Antwort prüfen", exact: true })
    .click();
  await expect(
    page.getByText(/Fast richtig: Prüfe die Schreibweise/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Trotzdem richtig" }).click();
  await page
    .getByRole("button", { name: "Antwort speichern", exact: true })
    .click();
  await page.getByRole("button", { name: "Gut", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Runde beendet" }),
  ).toBeVisible();
});

test("import starts with methods and AI setup stays optional", async ({
  page,
}) => {
  await welcome(page);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Importieren", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Importieren", exact: true }),
  ).toBeVisible();
  for (const name of [
    "KI-Chat",
    "JSON",
    "CSV",
    "QR-Code",
    "Kartentext",
    "ZIP-Sicherung",
  ]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  }
  await expect(
    page.getByRole("textbox", { name: "JSON-Antwort" }),
  ).not.toBeVisible();
  await page.getByRole("button", { name: "KI-Chat", exact: true }).click();
  await page.getByRole("button", { name: "Lernkarten", exact: true }).click();
  await page.getByRole("button", { name: "Stichpunkte", exact: true }).click();
  await page
    .getByRole("button", { name: "Prompt anzeigen", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Prompt zum Kopieren" }),
  ).toHaveValue(/LERNKARTEN/);
  await page
    .getByRole("main")
    .getByRole("button", { name: "Antwort einfügen", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "JSON-Antwort", exact: true })
    .fill(payload);
  await page
    .getByRole("button", { name: "Vorschau öffnen", exact: true })
    .click();
  await expect(page.getByText("1 neue Karten", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Importmethode wechseln" }).click();
  await page.getByRole("button", { name: "QR-Code", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "QR-Liste empfangen" }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "QR-Inhalt einfügen" }),
  ).not.toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Schließen", exact: true })
    .click();
  await page
    .getByRole("button", { name: "ZIP-Sicherung", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "ZIP wiederherstellen", exact: true }),
  ).toBeVisible();
});

test("visual study choices apply filters and preserve reverse direction", async ({
  page,
}) => {
  await welcome(page);
  await importList(page);
  await page.getByRole("button", { name: "Liste lernen", exact: true }).click();
  const setup = page.locator("#study-setup");
  await expect(setup.getByRole("combobox")).toHaveCount(1);
  await expect(
    setup.getByRole("combobox", { name: "Kapitel", exact: true }),
  ).not.toBeVisible();
  await page.getByRole("button", { name: "Umgekehrt", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Umgekehrt", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await setup.locator("summary").click();
  await page
    .getByRole("checkbox", { name: "Nur Favoriten", exact: true })
    .check();
  await expect(
    page.getByRole("button", { name: "Lernrunde starten", exact: true }),
  ).toBeDisabled();
  await expect(setup.locator("summary")).toHaveText("Filter · 1 aktiv");
  await page
    .getByRole("button", { name: "Filter zurücksetzen", exact: true })
    .click();
  await page
    .getByRole("group", { name: "Karten auswählen", exact: true })
    .getByRole("button", { name: "Alle", exact: true })
    .click();
  await page
    .getByRole("group", { name: "Karten pro Runde", exact: true })
    .getByRole("button", { name: "5", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Lernrunde starten", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Karte umdrehen: Vorderseite sichtbar" }),
  ).toContainText("der Apfel");
});

test("card editor keeps optional fields accessible and text import keeps existing cards", async ({
  page,
}) => {
  await welcome(page);
  await importList(page);
  await page
    .getByRole("button", { name: "Karte hinzufügen", exact: true })
    .click();
  const editor = page.getByRole("dialog", {
    name: "Karte bearbeiten",
    exact: true,
  });
  await expect(
    editor.getByRole("textbox", { name: "Notiz", exact: true }),
  ).not.toBeVisible();
  await editor
    .getByRole("textbox", { name: "Vorderseite", exact: true })
    .fill("la poire");
  await editor
    .getByRole("textbox", { name: "Rückseite", exact: true })
    .fill("die Birne");
  await editor
    .locator("summary")
    .filter({ hasText: "Notiz & weitere Antworten" })
    .click();
  await editor
    .getByRole("textbox", { name: "Notiz", exact: true })
    .fill("Une poire.");
  await editor.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByText("la poire", { exact: true })).toBeVisible();
  await page
    .getByRole("main")
    .getByRole("button", { name: "Importieren", exact: true })
    .click();
  await page.getByRole("button", { name: "Kartentext", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Kartentext", exact: true })
    .fill("la cerise;die Kirsche");
  await page
    .getByRole("button", { name: "Kartentext importieren", exact: true })
    .click();
  await expect(page.getByText(/1 Karten importiert/)).toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Bibliothek", exact: true })
    .click();
  await page.getByRole("button", { name: "Liste öffnen", exact: true }).click();
  for (const word of ["la pomme", "la poire", "la cerise"])
    await expect(page.getByText(word, { exact: true })).toBeVisible();
});

test("CSV remains available from method chooser and retains imported cards", async ({
  page,
}) => {
  await welcome(page);
  await importList(page);
  await page
    .getByRole("button", { name: "Verwalten & teilen", exact: true })
    .click();
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "CSV exportieren", exact: true })
    .click();
  const path = await (await downloadPromise).path();
  await page
    .getByRole("dialog", { name: "Liste verwalten & teilen" })
    .getByRole("button", { name: "Schließen", exact: true })
    .click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Importieren", exact: true })
    .click();
  await page.getByRole("button", { name: "CSV", exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles(path!);
  await expect(page.getByText(/CSV-Datei bereit/)).toBeVisible();
  await page
    .getByRole("main")
    .getByRole("button", { name: "Importieren", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Bibliothek", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Liste öffnen", exact: true }).click();
  await expect(page.getByText("la pomme", { exact: true })).toBeVisible();
});

test("list creation keeps language selection usable on narrow screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await welcome(page);
  await expect(page.locator("#study-setup")).not.toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Bibliothek", exact: true })
    .click();
  await page.getByRole("button", { name: "Neue Liste", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Neue Liste", exact: true });
  await dialog
    .getByRole("textbox", { name: "Listenname", exact: true })
    .fill("Französisch");
  await dialog.getByRole("combobox", { name: /^Vorderseite/ }).click();
  await page.getByRole("option", { name: "Französisch" }).click();
  await expect(
    dialog.getByRole("combobox", { name: /^Vorderseite/ }),
  ).toContainText("FR");
  const dimensions = await dialog.evaluate((el) => ({
    width: el.clientWidth,
    contentWidth: el.scrollWidth,
  }));
  expect(dimensions.contentWidth).toBeLessThanOrEqual(dimensions.width);
  await dialog
    .getByRole("button", { name: "Liste anlegen", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Französisch", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Französisch → Deutsch", { exact: true }),
  ).toBeVisible();
});
