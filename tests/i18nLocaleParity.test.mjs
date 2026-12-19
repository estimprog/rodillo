import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import es from "../js/core/locales/es.js";
import en from "../js/core/locales/en.js";
import fr from "../js/core/locales/fr.js";
import pt from "../js/core/locales/pt.js";

const LANGS = { es, en, fr, pt };
const LOCALES_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "js",
  "core",
  "locales",
);

/** Aplana un diccionario anidado a claves con puntos (p. ej. "toast.dbError"). */
function flatten(dict, prefix = "", out = {}) {
  for (const [key, value] of Object.entries(dict)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object") {
      flatten(value, fullKey, out);
    } else {
      out[fullKey] = value;
    }
  }
  return out;
}

/**
 * Busca claves repetidas dentro del mismo objeto usando la indentación del
 * archivo (los diccionarios están formateados a razón de 2 espacios por nivel).
 */
function findDuplicateKeys(source) {
  const duplicates = [];
  const stack = [{ indent: -1, keys: new Set(), path: "" }];

  for (const line of source.split(/\r?\n/)) {
    const match = /^(\s*)([A-Za-z0-9_]+):\s*(.*)$/.exec(line);
    if (!match) continue;
    const [, spaces, key, rest] = match;
    const indent = spaces.length;

    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }
    const scope = stack[stack.length - 1];
    const fullKey = scope.path ? `${scope.path}.${key}` : key;
    if (scope.keys.has(key)) duplicates.push(fullKey);
    scope.keys.add(key);

    if (rest.startsWith("{")) {
      stack.push({ indent, keys: new Set(), path: fullKey });
    }
  }
  return duplicates;
}

test("el detector de duplicados funciona con objetos anidados", () => {
  const sample = `const x = {
  a: 1,
  a: 2,
  b: {
    c: 1,
    c: 2,
  },
};`;
  assert.deepEqual(findDuplicateKeys(sample), ["a", "b.c"]);
});

test("los 4 idiomas tienen exactamente las mismas claves", () => {
  const base = Object.keys(flatten(es)).sort();
  for (const [lang, dict] of Object.entries(LANGS)) {
    assert.deepEqual(
      Object.keys(flatten(dict)).sort(),
      base,
      `${lang} no tiene las mismas claves que es`,
    );
  }
});

test("no hay claves duplicadas en ningún diccionario", () => {
  for (const lang of Object.keys(LANGS)) {
    const source = readFileSync(join(LOCALES_DIR, `${lang}.js`), "utf8");
    assert.deepEqual(
      findDuplicateKeys(source),
      [],
      `${lang} tiene claves duplicadas`,
    );
  }
});

test("ninguna traducción está vacía", () => {
  for (const [lang, dict] of Object.entries(LANGS)) {
    const empty = Object.entries(flatten(dict))
      .filter(([, value]) => typeof value !== "string" || value.trim() === "")
      .map(([key]) => key);
    assert.deepEqual(empty, [], `${lang} tiene traducciones vacías`);
  }
});
