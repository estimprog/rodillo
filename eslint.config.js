import globals from "globals";
import { defineConfig } from "eslint/config";

// Configuración enfocada en detectar variables no declaradas (no-undef),
// que es la clase de error que puede romper el arranque de la app.
export default defineConfig([
  {
    ignores: ["dist/**", "node_modules/**", "playwright-report/**", "test-results/**"],
  },
  {
    files: ["js/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
        // Librerías cargadas por CDN o expuestas en window desde otros módulos.
        L: "readonly",
        maplibregl: "readonly",
        Ably: "readonly",
        Hls: "readonly",
        QRCode: "readonly",
        DOMPurify: "readonly",
        fit: "readonly",
        adsbygoogle: "readonly",
        google: "readonly",
        BleManager: "readonly",
        DbManager: "readonly",
        GpxManager: "readonly",
        ChartsManager: "readonly",
        setElDisplay: "readonly",
        calculateVirtualSpeedFactor: "readonly",
      },
    },
    rules: {
      "no-undef": "error",
      "no-redeclare": "error",
      "no-dupe-else-if": "error",
      "no-useless-assignment": "error",
    },
  },
  {
    files: ["public/sw.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "script",
      globals: {
        ...globals.serviceworker,
      },
    },
    rules: {
      "no-undef": "error",
    },
  },
  {
    files: ["tests/**/*.mjs", "scripts/**/*.js", "vite.config.js", "playwright.config.js", "eslint.config.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.node,
      },
    },
    rules: {
      "no-undef": "error",
    },
  },
  {
    files: ["e2e/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },
    rules: {
      "no-undef": "error",
    },
  },
]);
