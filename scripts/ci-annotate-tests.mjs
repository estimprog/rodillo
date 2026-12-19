/**
 * Convierte la salida de `node --test` en anotaciones de GitHub Actions
 * (::error::) para poder ver el detalle del fallo sin acceso a los logs.
 */
import { readFileSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Uso: node scripts/ci-annotate-tests.mjs <salida-de-tests.txt>");
  process.exit(1);
}

const escape = (text) =>
  text.replace(/%/g, "%25").replace(/\r/g, "").replace(/\n/g, "%0A");

const lines = readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n");
const isFailureStart = (line) => /^\s*(✖|not ok)/.test(line);
const isBlockEnd = (line) => /^\s*(✖|✔|ℹ|# )/.test(line);

const chunks = [];
for (let i = 0; i < lines.length; i++) {
  if (!isFailureStart(lines[i])) continue;
  let end = i + 1;
  while (end < lines.length && !isBlockEnd(lines[end])) end++;
  chunks.push(lines.slice(i, end).join("\n"));
  i = end - 1;
}

// Si no se reconoce ningún bloque de fallo, anota el final de la salida.
if (chunks.length === 0) chunks.push(lines.slice(-40).join("\n"));

for (const chunk of chunks) {
  console.log(`::error::${escape(chunk.slice(0, 2000))}`);
}
