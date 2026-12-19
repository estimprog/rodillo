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

test("los anuncios solo se empujan cuando su pantalla está visible", async ({ page }) => {
  // Sin el script de AdSense, adsbygoogle es un array normal y podemos
  // comprobar de forma determinista cuándo intenta empujarse cada unidad.
  await page.route("**/adsbygoogle.js*", (route) => route.abort());
  await page.goto("/rodillo/");
  await expect(page.locator("#screen-dashboard")).toBeAttached();

  const pushed = (id) => page.locator(`#${id}`).getAttribute("data-ad-pushed");

  expect(await pushed("ad-dashboard-banner")).toBeNull();
  expect(await pushed("ad-history-banner")).toBeNull();

  await page.evaluate(() => window._navigateTo?.("history"));
  await expect.poll(() => pushed("ad-history-banner")).toBe("true");
  expect(await pushed("ad-dashboard-banner")).toBeNull();

  await page.evaluate(() => window._navigateTo?.("dashboard"));
  await expect.poll(() => pushed("ad-dashboard-banner")).toBe("true");
  expect(await pushed("ad-history-banner")).toBe("true");
});

test("los ajustes de zonas de pulso se cargan y se guardan", async ({ page }) => {
  await page.goto("/rodillo/");
  const privacyAccept = page.locator("#modal-privacy.active #btn-privacy-accept");
  if (await privacyAccept.count()) await privacyAccept.click();
  await page.evaluate(() => window._navigateTo?.("dashboard"));
  await page.locator("#btn-dashboard-settings").click();

  const input = page.locator("#setting-hr-zones");
  await expect(input).toBeVisible();
  await expect(input).toHaveValue("60,70,80,90");

  await input.fill("50,60,70,80");
  // El widget de audio flota sobre el botón de guardar en el viewport de test.
  await page.evaluate(() => {
    const widget = document.getElementById("audio-player-widget");
    if (widget) widget.style.display = "none";
  });
  await page.locator("#btn-save-settings").click();

  const saved = () =>
    page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem("rodilloint_state") || "{}");
      return raw.hrZones;
    });
  await expect.poll(saved).toEqual([50, 60, 70, 80]);
});
