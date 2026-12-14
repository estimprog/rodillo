import test from "node:test";
import assert from "node:assert/strict";

import { aggregateSessionMetrics } from "../js/core/sessionMetrics.js";

function buildSession(overrides = {}) {
  return {
    startTime: 0,
    endTime: 60_000,
    activeDuration: 60,
    totalDistance: 10,
    ...overrides,
  };
}

test("una sesión de ruta parcial suma solo el desnivel hecho", () => {
  const metrics = aggregateSessionMetrics([
    buildSession({ totalAscent: 120, routeTotalAscent: 900 }),
  ]);
  assert.equal(metrics.ascent, 120);
});

test("una sesión antigua sin totalAscent cae al desnivel de la ruta", () => {
  const metrics = aggregateSessionMetrics([
    buildSession({ routeTotalAscent: 900 }),
  ]);
  assert.equal(metrics.ascent, 900);
});

test("un totalAscent de 0 no se sustituye por el de la ruta", () => {
  const metrics = aggregateSessionMetrics([
    buildSession({ totalAscent: 0, routeTotalAscent: 900 }),
  ]);
  assert.equal(metrics.ascent, 0);
});

test("suma varias sesiones mezclando el criterio nuevo y el antiguo", () => {
  const metrics = aggregateSessionMetrics([
    buildSession({ totalAscent: 150, routeTotalAscent: 900 }),
    buildSession({ routeTotalAscent: 300 }),
    buildSession({ totalAscent: 50, routeTotalAscent: 0 }),
  ]);
  assert.equal(metrics.ascent, 500);
});
