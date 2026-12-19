import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_HR_ZONE_BOUNDARIES,
  HR_ZONE_COUNT,
  createHeartRateZoneBuckets,
  getHeartRateZoneIndex,
  normalizeHrZoneBoundaries,
} from "../js/core/hrZones.js";

test("sin pulso o sin FC máxima no hay zona", () => {
  assert.equal(getHeartRateZoneIndex(0, 190), -1);
  assert.equal(getHeartRateZoneIndex(-5, 190), -1);
  assert.equal(getHeartRateZoneIndex(120, 0), -1);
  assert.equal(getHeartRateZoneIndex(null, 190), -1);
  assert.equal(getHeartRateZoneIndex(120, null), -1);
});

test("los cortes son 60/70/80/90 % de la FC máxima", () => {
  const maxHr = 200;
  assert.equal(getHeartRateZoneIndex(119, maxHr), 0);
  assert.equal(getHeartRateZoneIndex(120, maxHr), 1);
  assert.equal(getHeartRateZoneIndex(139, maxHr), 1);
  assert.equal(getHeartRateZoneIndex(140, maxHr), 2);
  assert.equal(getHeartRateZoneIndex(160, maxHr), 3);
  assert.equal(getHeartRateZoneIndex(180, maxHr), 4);
  assert.equal(getHeartRateZoneIndex(210, maxHr), 4);
});

test("el acumulador empieza a cero con una casilla por zona", () => {
  const buckets = createHeartRateZoneBuckets();
  assert.equal(buckets.length, HR_ZONE_COUNT);
  assert.deepEqual(buckets, [0, 0, 0, 0, 0]);
});

test("acepta cortes personalizados", () => {
  const options = { boundaries: [50, 60, 70, 80] };
  assert.equal(getHeartRateZoneIndex(99, 200, options), 0);
  assert.equal(getHeartRateZoneIndex(100, 200, options), 1);
  assert.equal(getHeartRateZoneIndex(120, 200, options), 2);
  assert.equal(getHeartRateZoneIndex(140, 200, options), 3);
  assert.equal(getHeartRateZoneIndex(160, 200, options), 4);
});

test("unos cortes inválidos caen en los valores por defecto", () => {
  assert.deepEqual(
    normalizeHrZoneBoundaries([90, 80, 70, 60]),
    DEFAULT_HR_ZONE_BOUNDARIES,
  );
  assert.deepEqual(
    normalizeHrZoneBoundaries([0, 70, 80, 90]),
    DEFAULT_HR_ZONE_BOUNDARIES,
  );
  assert.deepEqual(
    normalizeHrZoneBoundaries("60,70"),
    DEFAULT_HR_ZONE_BOUNDARIES,
  );
  assert.deepEqual(normalizeHrZoneBoundaries([50, 60, 70, 80]), [50, 60, 70, 80]);
});

test("con FC de reposo aplica el método Karvonen", () => {
  const options = { restingHeartRate: 60 }; // FC máx. 190 → reserva 130
  // 60 % de reserva = 138 bpm
  assert.equal(getHeartRateZoneIndex(137, 190, options), 0);
  assert.equal(getHeartRateZoneIndex(138, 190, options), 1);
  // 70 % de reserva = 151 bpm
  assert.equal(getHeartRateZoneIndex(150, 190, options), 1);
  assert.equal(getHeartRateZoneIndex(151, 190, options), 2);
  // 90 % de reserva = 177 bpm
  assert.equal(getHeartRateZoneIndex(176, 190, options), 3);
  assert.equal(getHeartRateZoneIndex(177, 190, options), 4);
});

test("una FC de reposo no válida se ignora", () => {
  assert.equal(getHeartRateZoneIndex(120, 200, { restingHeartRate: 0 }), 1);
  assert.equal(getHeartRateZoneIndex(120, 200, { restingHeartRate: 220 }), 1);
});
