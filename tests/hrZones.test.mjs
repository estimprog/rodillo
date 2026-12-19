import test from "node:test";
import assert from "node:assert/strict";

import {
  HR_ZONE_COUNT,
  createHeartRateZoneBuckets,
  getHeartRateZoneIndex,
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
