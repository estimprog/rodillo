import { test, expect } from "@playwright/test";

// Errores de AdSense/Google Ads esperados cuando no hay anuncios configurados.
const IGNORED_ERRORS = [
  /adsbygoogle|googlesyndication|googleads/i,
  /PublisherCodeNotFound/i,
  /No slot size for availableWidth/i,
  /TagError/i,
];

const isIgnored = (text) =>
  IGNORED_ERRORS.some((pattern) => pattern.test(text));

test("la app arranca sin errores de JavaScript", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => {
    const text = `${error.name}: ${error.message}`;
    if (isIgnored(text)) return;
    errors.push(`pageerror: ${text}\n${error.stack || ""}`);
  });
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (isIgnored(text)) return;
    errors.push(`console: ${text}`);
  });

  await page.goto("/rodillo/");
  await expect(page.locator("#screen-dashboard")).toBeAttached();
  await expect(page).toHaveTitle(/RodilloInt/);
  // Da tiempo al arranque asíncrono (perfil, DB, sensores) a fallar si tiene que fallar.
  await page.waitForTimeout(2000);

  expect(errors).toEqual([]);
});
