// js/session/physicsDebug.js
// Registro de depuración de física y marchas (activar con ?debug en la URL).
// Extraído de app.js.

import { state } from "../modules/state.js";
import { DEFAULT_VIRTUAL_GEAR, calculateVirtualSpeedFactor } from "../modules/virtualGears.js";

// --- DEPURACION DE FISICA Y MARCHAS (local: abrir la app con ?debug en la URL) ---
const physicsDebugLog = [];

export function isPhysicsDebugEnabled() {
  try {
    return (
      new URLSearchParams(window.location.search).has("debug") ||
      localStorage.getItem("rodilloint_debug") === "1"
    );
  } catch (e) {
    return false;
  }
}

export function logPhysicsDebug(context = "") {
  const gear = state.virtualGearsEnabled ? state.virtualGear : DEFAULT_VIRTUAL_GEAR;
  const realism = Number.isFinite(Number(state.realismFactor))
    ? Number(state.realismFactor)
    : 1;
  const sentSlope = Number(state.currentSlope) || 0;
  const entry = {
    t: new Date().toISOString(),
    context,
    mode: state.currentMode,
    gear,
    k: Number(calculateVirtualSpeedFactor(gear).toFixed(3)),
    realSlope: Number((Number(state.realRouteSlope) || 0).toFixed(2)),
    sentSlope: Number(sentSlope.toFixed(2)),
    trainerGrade: Number(Math.max(-15, Math.min(20, sentSlope * realism)).toFixed(2)),
    targetSlope: Number((Number(state.targetSlope) || 0).toFixed(2)),
    power: Math.round(Number(state.currentPower) || 0),
    cadence: Math.round(Number(state.currentCadence) || 0),
    flywheelKph: Number((Number(state._lastRealSpeed) || 0).toFixed(1)),
    speedKph: Number((Number(state.currentSpeed) || 0).toFixed(1)),
  };
  physicsDebugLog.push(entry);
  if (physicsDebugLog.length > 1800) physicsDebugLog.shift();
  if (!isPhysicsDebugEnabled()) return;
  console.log(
    `[Física] ${context} · pendiente real ${entry.realSlope}% · marcha ${entry.gear} (k ${entry.k}) · enviada ${entry.sentSlope}% (rodillo ${entry.trainerGrade}%) · potencia ${entry.power} W · cadencia ${entry.cadence} rpm · volante ${entry.flywheelKph} km/h · velocidad ${entry.speedKph} km/h`,
  );
}

window.getPhysicsLog = () => physicsDebugLog;
