import test from "node:test";
import assert from "node:assert/strict";

// El tick de sesión toca APIs del navegador (document, window, BleManager).
// Se stubean ANTES del import dinámico porque algunos módulos registran
// listeners a nivel de módulo (p. ej. wakeLock.js).
globalThis.document = {
  addEventListener() {},
  getElementById() {
    return null;
  },
  visibilityState: "hidden",
};
globalThis.window = {};
globalThis.BleManager = { simulator: { isActive: false, slope: 0 } };
globalThis.Audio = class {
  constructor() {
    this.volume = 1;
    this.currentTime = 0;
  }
  addEventListener() {}
  removeEventListener() {}
  play() {
    return Promise.resolve();
  }
  pause() {}
  load() {}
};

const { createSessionController } = await import(
  "../js/session/sessionController.js"
);

function buildState(overrides = {}) {
  return {
    currentMode: "ROUTE",
    isSessionActive: true,
    isPaused: false,
    isAutoPaused: false,
    elapsedSeconds: 7, // no múltiplo de 30: evita flushTelemetryBuffer
    currentPower: 200,
    power3s: 200,
    currentCadence: 80,
    currentHr: 130,
    currentSpeed: 30,
    speedHistory: [],
    powerHistory: [200, 220],
    currentUser: { weight: 75 },
    realRouteSlope: 1.5,
    descentSimThreshold: -3,
    _lastRealSpeedTime: 0,
    _lastRealSpeed: 0,
    lastWheelRevolutionTime: 0,
    lastMovementTime: 0,
    routeWarmupActive: false,
    routeCooldownActive: false,
    routeWarmupRemainingSeconds: 0,
    routeCooldownRemainingSeconds: 0,
    routeWarmupDistanceKm: 0,
    totalDistance: 5.2,
    routeTotalDistance: 20,
    currentRouteIndex: 42,
    targetSlope: 0,
    currentSlope: 0,
    calories: 0,
    currentSessionId: null, // saveTelemetryPoint sale sin tocar storage
    ...overrides,
  };
}

function buildController(state, calls) {
  let kilojulios = 0;
  let tick = null;

  const routeOverview = {
    updatePosition: (index) => calls.push(["routeOverview.updatePosition", index]),
  };
  const telemetry = {
    updateSessionAverages: () => calls.push(["updateSessionAverages"]),
  };
  const sensorConnections = {
    refreshMetricQuality: () => calls.push(["refreshMetricQuality"]),
  };

  const controller = createSessionController({
    state,
    sessionTimer: {
      start: (onTick) => {
        tick = onTick;
      },
    },
    showRouteModal() {},
    startSession() {},
    applyTrainerSlope() {},
    updateVirtualGearDisplay() {},
    toggleRemoteRoomPanel() {},
    navigateTo() {},
    updateWorkoutErgHud() {},
    routeSimulation: { setTargetSlope() {} },
    routeOverview,
    refreshUpcomingPreview() {},
    sensorConnections,
    setKilojulios(value) {
      kilojulios = value;
    },
    getKilojulios() {
      return kilojulios;
    },
    stepSlopeRamp() {},
    finishWarmup() {},
    finishCooldown() {},
    maybeStartCooldown() {},
    updateRouteSimulation() {},
    updateRouteProgressHud: () => calls.push(["updateRouteProgressHud"]),
    syncSlopeDisplayLabels() {},
    updateGhostProgress: () => calls.push(["updateGhostProgress"]),
    getLastPowerReceivedAt: () => 0,
    getWorkoutPowerSamples: () => [],
    getTelemetry: () => telemetry,
  });

  return {
    runTick(now = Date.now()) {
      controller.startTimerInterval();
      assert.ok(tick, "el tick debería quedar registrado en el temporizador");
      tick(now);
    },
  };
}

test("un tick en modo RUTA actualiza la vista general sin abortar el resto", () => {
  const state = buildState();
  const calls = [];

  buildController(state, calls).runTick();

  assert.deepEqual(
    calls.find(([name]) => name === "routeOverview.updatePosition"),
    ["routeOverview.updatePosition", 42],
  );

  assert.ok(
    calls.some(([name]) => name === "updateRouteProgressHud"),
    "debería refrescar el HUD de progreso de ruta",
  );

  // Efectos que quedaban abortados por el ReferenceError en la línea 649.
  assert.ok(
    calls.some(([name]) => name === "updateSessionAverages"),
    "debería refrescar los promedios de sesión",
  );
  assert.ok(
    calls.some(([name]) => name === "updateGhostProgress"),
    "debería actualizar el progreso del fantasma",
  );
  assert.ok(
    calls.some(([name]) => name === "refreshMetricQuality"),
    "debería refrescar la calidad de las métricas",
  );
  assert.ok(state.calories > 0, "las calorías deberían calcularse en el tick");
});
