// js/session/trainerSlope.js
// Control de pendiente del rodillo: rampa suave, etiquetas del HUD y ajustes manuales.
import { setElText } from "../modules/ui.js";

const MAX_SLOPE_CHANGE_PER_SEC = 1.0;

export function createTrainerSlopeController({ state, routeSimulation, getGearAdjustedSlope }) {
  function applyTrainerSlope(slope) {
    BleManager.setTrainerSlope(slope);
  }

  function syncSlopeDisplayLabels() {
    const formatted = `${state.currentSlope >= 0 ? "+" : ""}${state.currentSlope.toFixed(1)}%`;

    // Actualizar etiqueta en panel manual
    const manualLabel = document.getElementById("manual-slope-label");
    if (manualLabel) manualLabel.textContent = formatted;

    // Actualizar etiqueta de depuración/envío
    const sentLabel = document.getElementById("current-slope-sent-label");
    if (sentLabel) {
      sentLabel.textContent = `Rodillo: ${formatted}`;
    }

    // Actualizar etiqueta principal del HUD (metrics-slope)
    // Ahora el usuario ve exactamente lo que el rodillo está aplicando
    const slopeEl = document.getElementById("metrics-slope");
    const trainerSlopeValue = document.getElementById("metrics-trainer-slope");
    if (trainerSlopeValue) trainerSlopeValue.textContent = formatted;

    const routeSlopeValue = document.getElementById("metrics-route-slope");
    const routeDist = state.routeWarmupActive
      ? 0
      : Math.max(0, state.totalDistance - (state.routeWarmupDistanceKm || 0));
    const routeSlope =
      state.routeWarmupActive || state.routeCooldownActive
        ? 0
        : routeSimulation.getRouteSlopeAtDistance(routeDist);
    if (routeSlopeValue) {
      routeSlopeValue.textContent = state.routeWarmupActive
        ? "0.0% (Calent.)"
        : state.routeCooldownActive
          ? "0.0% (Enfr.)"
          : `${routeSlope >= 0 ? "+" : ""}${routeSlope.toFixed(1)}%`;
    }

    const slopeColor = (slope) => {
      if (slope < 0) return "#10b981";
      if (slope <= 3) return "#059669";
      if (slope <= 7) return "#f59e0b";
      if (slope <= 10) return "#f97316";
      if (slope <= 15) return "#ef4444";
      return "#7f1d1d";
    };
    const trainerReading = document.getElementById("trainer-slope-reading");
    const routeReading = document.getElementById("route-slope-reading");
    if (trainerReading) trainerReading.style.background = slopeColor(state.currentSlope);
    if (routeReading) routeReading.style.background = slopeColor(routeSlope);
    if (slopeEl) {
      slopeEl.style.display = state.currentMode === "ROUTE" ? "flex" : "none";
    }
  }

  function updateTrainerSlope(slope, immediate = false) {
    const coerced = routeSimulation.coerceSlope(slope);

    if (immediate || state.currentMode !== "ROUTE") {
      state.targetSlope = coerced;
      state.manualBaseSlope = coerced;
      // En manual se envia la pendiente compensada por la marcha virtual activa.
      state.currentSlope = state.currentMode === "MANUAL"
        ? getGearAdjustedSlope(coerced)
        : coerced;
      syncSlopeDisplayLabels();
      applyTrainerSlope(state.currentSlope);
      return;
    }

    state.targetSlope = coerced;
  }

  function stepSlopeRamp(now = Date.now()) {
    if (
      state.currentMode !== "ROUTE" ||
      !state.isSessionActive ||
      state.isPaused
    ) {
      if (state.isSessionActive) state.lastSlopeRampTime = now;
      return;
    }

    if (!state.lastSlopeRampTime) {
      state.lastSlopeRampTime = now;
      return;
    }

    const deltaSec = (now - state.lastSlopeRampTime) / 1000;
    // El timer de sesion es de 1 s: con 0.9 s la rampa se aplica en cada tick
    // (con 1.5 s se saltaba uno y se enviaban pasos dobles de 1%).
    if (deltaSec < 0.9) return;
    state.lastSlopeRampTime = now;

    const target = state.targetSlope;
    const current = state.currentSlope;
    const diff = target - current;

    if (Math.abs(diff) < 0.05) {
      if (Math.abs(diff) > 0) {
        state.currentSlope = target;
        syncSlopeDisplayLabels();
        applyTrainerSlope(target);
      }
      return;
    }

    const maxChange = MAX_SLOPE_CHANGE_PER_SEC * deltaSec;
    const newSlope =
      Math.abs(diff) <= maxChange
        ? target
        : current + Math.sign(diff) * maxChange;

    state.currentSlope = newSlope;
    syncSlopeDisplayLabels();
    applyTrainerSlope(newSlope);
  }

  function adjustManualPower(delta) {
    const newWatts = Math.max(50, state.targetWatts + delta * 10);
    console.log(`[Manual ERG] Ajustando potencia: ${state.targetWatts}W -> ${newWatts}W`);
    BleManager.setTargetPower(newWatts);
    state.targetWatts = newWatts;
    setElText("manual-slope-label", `${newWatts} W`);
  }

  function adjustManualSlope(delta) {
    // Los botones ajustan la pendiente base del terreno; la marcha se aplica al enviar.
    const newSlope = state.manualBaseSlope + delta;
    console.log(`[Manual Slope] Ajustando manualmente: ${state.manualBaseSlope} -> ${newSlope}`);
    updateTrainerSlope(newSlope, true);
  }

  function applySlopeTrendStyle(slope, slopeLabel, arrowLabel) {
    if (!slopeLabel || !arrowLabel) return;

    slopeLabel.textContent = `${slope >= 0 ? "+" : ""}${slope.toFixed(1)}%`;

    if (slope > 1.0) {
      arrowLabel.textContent = "🔺";
      slopeLabel.style.color = "#ef4444";
    } else if (slope > 0.2) {
      arrowLabel.textContent = "↗️";
      slopeLabel.style.color = "#f97316";
    } else if (slope < -1.0) {
      arrowLabel.textContent = "🔻";
      slopeLabel.style.color = "#10b981";
    } else if (slope < -0.2) {
      arrowLabel.textContent = "↘️";
      slopeLabel.style.color = "#10b981";
    } else {
      arrowLabel.textContent = "➡️";
      slopeLabel.style.color = "#9ca3af";
    }
  }

  return {
    applyTrainerSlope,
    syncSlopeDisplayLabels,
    updateTrainerSlope,
    stepSlopeRamp,
    adjustManualPower,
    adjustManualSlope,
    applySlopeTrendStyle,
  };
}
