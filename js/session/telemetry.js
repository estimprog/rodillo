// js/session/telemetry.js
// Recepción de telemetría (potencia, pulso, cadencia, velocidad), medias de
// sesión y factor de velocidad virtual. Extraído de app.js como fábrica para
// inyectar las dependencias del núcleo de la app.

export function createTelemetryHandlers({
  state,
  setElText,
  sensorConnections,
  BleManager,
  recordHunter,
  resumeTimer,
  startCountdown,
  startTimerInterval,
  updatePauseButton,
  t,
  markPowerReceived,
  markCadenceReceived,
}) {
function updateSessionAverages() {
  const avgPower =
    state.powerHistory.length > 0
      ? Math.round(
          state.powerHistory.reduce((a, b) => a + b, 0) /
            state.powerHistory.length,
        )
      : 0;
  setElText("metrics-power-avg", `${avgPower} Ø`);

  const avgHr =
    state.hrHistory.length > 0
      ? Math.round(
          state.hrHistory.reduce((a, b) => a + b, 0) / state.hrHistory.length,
        )
      : 0;
  setElText("metrics-hr-avg", `${avgHr} Ø`);

  const avgSpeed =
    state.elapsedSeconds > 0
      ? (
          state.totalDistance /
          (state.elapsedSeconds / 3600.0)
        ).toFixed(1)
      : "0.0";
  setElText("metrics-speed-avg", `${avgSpeed} Ø`);
}

function onPowerReceived(power) {
  sensorConnections.onMetricReceived("power");
  state.currentPower = power;
  markPowerReceived();

  // Lógica de inicio por movimiento
  if (state.isWaitingForMovement && power > 10) {
    console.log("Movimiento detectado, iniciando cuenta atrás...");
    state.isWaitingForMovement = false;
    startCountdown(() => {
      state.lastTelemetryTimestamp = Date.now();
      state.lastTelemetrySpeed = state.currentSpeed || 0;
      startTimerInterval();
      updatePauseButton(t("hudPause"));
    }, state.countdownDuration || 3);
  }

  setElText("metrics-power", power);

  // Power Buffer rolling average based on settings
  const windowSize = Math.max(1, Math.round((state.sensorSmoothing || 1000) / 1000));
  state.powerBuffer.push(power);
  if (state.powerBuffer.length > windowSize) state.powerBuffer.shift();
  state.power3s = Math.round(
    state.powerBuffer.reduce((a, b) => a + b, 0) / state.powerBuffer.length,
  );

  const ftp = state.currentUser ? state.currentUser.ftp : 200;
  // Usar zonas personalizadas del estado, divididas por 100 para obtener el factor
  const z = state.powerZones || [55, 75, 88, 95, 106];

  let zoneColor = "#10b981";
  let activeZoneIndex = 0;

  if (power < ftp * (z[0] / 100)) {
    zoneColor = "#6b7280";
    activeZoneIndex = 0;
  } else if (power < ftp * (z[1] / 100)) {
    zoneColor = "#3b82f6";
    activeZoneIndex = 1;
  } else if (power < ftp * (z[2] / 100)) {
    zoneColor = "#10b981";
    activeZoneIndex = 2;
  } else if (power < ftp * (z[3] / 100)) {
    zoneColor = "#f59e0b";
    activeZoneIndex = 3;
  } else if (power < ftp * (z[4] / 100)) {
    zoneColor = "#f97316";
    activeZoneIndex = 4;
  } else {
    zoneColor = "#ef4444";
    activeZoneIndex = 5;
  }

  const powerEl = document.getElementById("metrics-power");
  if (powerEl) powerEl.style.color = zoneColor;

  if (state.isSessionActive && !state.isPaused) {
    state.timeInPowerZones[activeZoneIndex]++;
    state.powerHistory.push(power);
    recordHunter.update(power);
    updateSessionAverages();
  }

  if (state.isSessionActive && power > 15) {
    const hasPedalingPower = state.currentMode !== "ROUTE" ||
      BleManager.calculateVirtualSpeed(
        power,
        state.currentSlope,
        state.currentUser ? state.currentUser.weight : 75.0,
      ) > 0.5;
    if (hasPedalingPower) resumeSessionOnMovement();
  }
}

function onHeartRateReceived(hr) {
  sensorConnections.onMetricReceived("heartRate");
  state.currentHr = hr;
  setElText("metrics-hr", hr);

  const maxHr = state.currentUser ? state.currentUser.maxHeartRate : 190;
  const ratio = hr / maxHr;
  let zoneColor = "#6b7280";

  if (ratio < 0.6) {
    zoneColor = "#6b7280";
  } else if (ratio < 0.7) {
    zoneColor = "#3b82f6";
  } else if (ratio < 0.8) {
    zoneColor = "#10b981";
  } else if (ratio < 0.9) {
    zoneColor = "#f59e0b";
  } else {
    zoneColor = "#ef4444";
  }

  const hrEl = document.getElementById("metrics-hr");
  if (hrEl) {
    hrEl.style.color = zoneColor;
    if (hr >= maxHr && hr > 0) {
      hrEl.style.animation = "radar-pulse 0.5s alternate infinite";
    } else {
      hrEl.style.animation = "";
    }
  }

  if (state.isSessionActive && !state.isPaused) {
    state.hrHistory.push(hr);
    updateSessionAverages();
  }
}

function onCadenceReceived(cad) {
  sensorConnections.onMetricReceived("cadence");
  state.currentCadence = cad;
  markCadenceReceived();
  setElText("metrics-cadence", cad);
  if (state.isSessionActive && cad > 5) resumeSessionOnMovement();
}

function getVirtualSpeedFactor() {
  if (!state.virtualGearsEnabled) return 1;
  return calculateVirtualSpeedFactor(state.virtualGear);
}

function applyVirtualSpeedFactor(speedKph) {
  const speed = Number(speedKph) || 0;
  if (speed <= 0) return 0;
  return speed * getVirtualSpeedFactor();
}



/**
 * Pendiente que se envia al rodillo para una pendiente base dada, compensando
 * el desarrollo de la marcha virtual activa y la velocidad del volante.
 */
function getGearAdjustedSlope(baseSlope, gear = null) {
  const activeGear = gear ?? (state.virtualGearsEnabled
    ? state.virtualGear
    : DEFAULT_VIRTUAL_GEAR);
  return routeSimulation.coerceSlope(
    calculateVirtualResistanceSlope(baseSlope, activeGear, {
      flywheelSpeedKph: Number(state._lastRealSpeed) || 0,
      userWeight: state.currentUser?.weight || 75,
    }),
  );
}

function onSpeedReceived(speedKph, hasWheelRevolution = speedKph > 0) {
  sensorConnections.onMetricReceived("speed");
  // Seguimiento de la velocidad real del rodillo (base para el modo hibrido en descenso)
  state._lastRealSpeed = speedKph;
  state._lastRealSpeedTime = Date.now();
  // Velocidad virtual mostrada: velocidad del rodillo * (ratio virtual / ratio fisico)
  // Solo en modo TRADITIONAL (grabacion con sensores externos) se usa la velocidad medida.
  // En ROUTE/MANUAL/ERG el tick de sesion recalcula state.currentSpeed con fisica
  // (potencia + pendiente real), evitando multiplicar por el factor de marcha dos veces.
  if (state.currentMode === "TRADITIONAL") {
    state.currentSpeed = applyVirtualSpeedFactor(speedKph);
  }
  setElText("metrics-speed", state.currentSpeed.toFixed(1));
  const _speedEl = document.getElementById("metrics-speed");
  if (_speedEl) _speedEl.style.color = "";

  const now = Date.now();
  state.lastSpeedUpdateTime = now;
  if (hasWheelRevolution && speedKph > 0) {
    state.lastWheelRevolutionTime = now;
  }

  // Positive wheel movement can resume an automatic pause.
  if (state.isSessionActive) {
    if (hasWheelRevolution && speedKph > 0.5) {
      state.lastMovementTime = now;
      resumeSessionOnMovement();
    }
  }
}

function resumeSessionOnMovement() {
  if (
    !state.isSessionActive ||
    !state.isPaused ||
    state.isCountdownActive ||
    BleManager.simulator.isActive
  ) {
    return;
  }
  state.isAutoPaused = false;
  resumeTimer();
}
  return {
    onPowerReceived,
    onHeartRateReceived,
    onCadenceReceived,
    onSpeedReceived,
    resumeSessionOnMovement,
    updateSessionAverages,
    getVirtualSpeedFactor,
    applyVirtualSpeedFactor,
  };
}
