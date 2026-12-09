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
  await expect(
    page.getByRole("heading", { name: "Was möchtest du heute lernen?" }),
  ).toBeVisible();
}
async function importList(page: Page) {
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "KI-Import", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Ich habe bereits eine Antwort" })
    .click();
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
  await page.getByLabel("Lernrichtung", { exact: true }).click();
  await page.getByRole("option", { name: "Vorwärts", exact: true }).click();
  await page
    .getByRole("button", { name: "Lernrunde starten", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Karte umdrehen: Vorderseite sichtbar" })
    .click();
  await page.getByRole("button", { name: "Gut", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Gut, dass du gelernt hast." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Runde abschließen" }).click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Was möchtest du heute lernen?" }),
  ).toBeVisible();
  await expect(page.getByText("1/10", { exact: true })).toBeVisible();
  await expect(page.getByText("Offline bereit", { exact: true })).toBeVisible({
    timeout: 20000,
  });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Was möchtest du heute lernen?" }),
  ).toBeVisible();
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
    .getByRole("button", { name: "KI-Import", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Ich habe bereits eine Antwort" })
    .click();
  await page.getByRole("textbox", { name: "JSON-Antwort" }).fill(payload);
  await page.reload();
  await page
    .getByRole("button", { name: "Ich habe bereits eine Antwort" })
    .click();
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
  await page.getByRole("combobox", { name: /Erscheinungsbild/ }).click();
  await page.getByRole("option", { name: "Dunkel", exact: true }).click();
  await expect(
    page.getByRole("combobox", { name: /Erscheinungsbild/ }),
  ).toHaveText("Dunkel");
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: /Erscheinungsbild/ }),
  ).toHaveText("Dunkel");
});
test("malformed input is rejected without creating cards", async ({ page }) => {
  await welcome(page);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "KI-Import", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Ich habe bereits eine Antwort" })
    .click();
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
  await page.getByRole("combobox", { name: /Lernrichtung/ }).click();
  await page.getByRole("option", { name: "Vorwärts", exact: true }).click();
  await page.getByRole("button", { name: "Eingeben · Antwort prüfen" }).click();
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
    page.getByRole("heading", { name: "Gut, dass du gelernt hast." }),
  ).toBeVisible();
});
