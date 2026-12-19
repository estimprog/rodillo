import test from "node:test";
import assert from "node:assert/strict";

import {
  POWER_ZONES,
  POWER_ZONE_COLORS,
  getPowerZoneMeta,
} from "../js/core/powerZones.js";
import es from "../js/core/locales/es.js";

test("los cortes de zona son los de Coggan", () => {
  assert.equal(getPowerZoneMeta(0).zone, 1);
  assert.equal(getPowerZoneMeta(0.54).zone, 1);
  assert.equal(getPowerZoneMeta(0.55).zone, 2);
  assert.equal(getPowerZoneMeta(0.75).zone, 2);
  assert.equal(getPowerZoneMeta(0.76).zone, 3);
  assert.equal(getPowerZoneMeta(0.9).zone, 3);
  assert.equal(getPowerZoneMeta(0.91).zone, 4);
  assert.equal(getPowerZoneMeta(1.05).zone, 4);
  assert.equal(getPowerZoneMeta(1.06).zone, 5);
  assert.equal(getPowerZoneMeta(1.2).zone, 5);
  assert.equal(getPowerZoneMeta(1.21).zone, 6);
  assert.equal(getPowerZoneMeta(1.5).zone, 6);
  assert.equal(getPowerZoneMeta(1.51).zone, 7);
  assert.equal(getPowerZoneMeta(3).zone, 7);
});

test("cada zona tiene color y etiqueta únicos y traducidos", () => {
  assert.equal(POWER_ZONES.length, 7);
  assert.equal(new Set(POWER_ZONES.map((zone) => zone.color)).size, 7);
  assert.equal(new Set(POWER_ZONES.map((zone) => zone.labelKey)).size, 7);

  for (const zone of POWER_ZONES) {
    assert.equal(POWER_ZONE_COLORS[zone.short], zone.color);
    assert.equal(typeof es[zone.labelKey], "string");
    assert.ok(es[zone.labelKey].length > 0);
    const insideZone = Math.max(0, zone.maxRatio - 0.001);
    assert.equal(getPowerZoneMeta(insideZone).labelKey, zone.labelKey);
  }
});

test("un ratio inválido cae en Z1", () => {
  assert.equal(getPowerZoneMeta(NaN).zone, 1);
  assert.equal(getPowerZoneMeta(undefined).zone, 1);
  assert.equal(getPowerZoneMeta(-1).zone, 1);
});
