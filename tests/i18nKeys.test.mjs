import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { setLanguage, t } from "../js/core/i18n.js";

const JS_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "js");
const LANGUAGES = ["es", "en", "fr", "pt"];

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (entry.name.endsWith(".js")) files.push(full);
  }
  return files;
}

// Claves literales: t("clave") y dataset.i18nKey = "clave".
// Las claves dinámicas (t(variable), template strings) no se pueden verificar.
function collectLiteralKeys() {
  const keys = new Set();
  for (const file of walk(JS_ROOT)) {
    const source = readFileSync(file, "utf8");
    for (const match of source.matchAll(/(?<![\w.])t\(\s*(["'`])([^"'`$\n]+)\1/g)) {
      keys.add(match[2]);
    }
    for (const match of source.matchAll(/i18nKey\s*=\s*"([^"]+)"/g)) {
      keys.add(match[1]);
    }
  }
  return [...keys].sort();
}

test("todas las claves i18n literales existen en los 4 idiomas", () => {
  const keys = collectLiteralKeys();
  assert.ok(keys.length > 0, "el escaneo debería encontrar claves i18n");

  const missing = [];
  for (const key of keys) {
    for (const lang of LANGUAGES) {
      setLanguage(lang, { persist: false });
      if (t(key) === key) missing.push(`${lang}: ${key}`);
    }
  }

  assert.deepEqual(
    missing,
    [],
    `claves sin traducir (se mostraría la clave cruda al usuario):\n${missing.join("\n")}`,
  );
});
