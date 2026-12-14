import test from "node:test";
import assert from "node:assert/strict";

import { createGearResistance } from "../js/session/gearResistance.js";
import {
  DEFAULT_VIRTUAL_GEAR,
  calculateVirtualResistanceSlope,
} from "../js/modules/virtualGears.js";

function build(overrides = {}) {
  const state = {
    virtualGearsEnabled: true,
    virtualGear: 3,
    _lastRealSpeed: 20,
    currentUser: { weight: 80 },
    ...overrides,
  };
  const coerced = [];
  const routeSimulation = {
    coerceSlope(value) {
      coerced.push(value);
      return Math.max(-15, Math.min(20, value));
    },
  };
  const { getGearAdjustedSlope } = createGearResistance({
    state,
    routeSimulation,
  });
  return { getGearAdjustedSlope, coerced };
}

const expected = (baseSlope, gear, { speed, weight }) =>
  calculateVirtualResistanceSlope(baseSlope, gear, {
    flywheelSpeedKph: speed,
    userWeight: weight,
  });

test("usa la marcha activa, la velocidad real y el peso del perfil", () => {
  const { getGearAdjustedSlope, coerced } = build();
  const result = getGearAdjustedSlope(4);
  assert.equal(result, expected(4, 3, { speed: 20, weight: 80 }));
  assert.equal(coerced.length, 1, "debería pasar una vez por coerceSlope");
});

test("con marchas desactivadas usa la marcha neutra", () => {
  const { getGearAdjustedSlope } = build({
    virtualGearsEnabled: false,
    virtualGear: 7,
  });
  assert.equal(
    getGearAdjustedSlope(4),
    expected(4, DEFAULT_VIRTUAL_GEAR, { speed: 20, weight: 80 }),
  );
});

test("la marcha explícita tiene prioridad sobre el estado", () => {
  const { getGearAdjustedSlope } = build({ virtualGear: 3 });
  assert.equal(
    getGearAdjustedSlope(4, 9),
    expected(4, 9, { speed: 20, weight: 80 }),
  );
});

test("sin perfil usa 75 kg y sin velocidad usa 0", () => {
  const { getGearAdjustedSlope } = build({
    currentUser: null,
    _lastRealSpeed: 0,
  });
  assert.equal(
    getGearAdjustedSlope(2),
    expected(2, 3, { speed: 0, weight: 75 }),
  );
});

test("aplica el coerceSlope del simulador de ruta", () => {
  const state = {
    virtualGearsEnabled: true,
    virtualGear: 3,
    _lastRealSpeed: 20,
    currentUser: { weight: 80 },
  };
  const routeSimulation = { coerceSlope: () => 42 };
  const { getGearAdjustedSlope } = createGearResistance({
    state,
    routeSimulation,
  });
  assert.equal(getGearAdjustedSlope(30), 42);
});
