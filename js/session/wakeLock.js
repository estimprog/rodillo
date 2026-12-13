// js/session/wakeLock.js
// Mantiene la pantalla activa durante la sesión (Screen Wake Lock API).
// Extraído de app.js.

import { state } from "../modules/state.js";

// --- SCREEN WAKE LOCK (evita que la pantalla se apague en sesiones activas) ---
let workoutWakeLock = null;

export async function requestWorkoutWakeLock() {
  if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
  try {
    if (!workoutWakeLock) {
      workoutWakeLock = await navigator.wakeLock.request("screen");
      workoutWakeLock.addEventListener("release", () => {
        workoutWakeLock = null;
      });
      console.log("[WakeLock] Pantalla activa fijada para el entrenamiento");
    }
  } catch (err) {
    console.warn("[WakeLock] No se pudo activar WakeLock:", err);
  }
}

export async function releaseWorkoutWakeLock() {
  if (workoutWakeLock) {
    try {
      await workoutWakeLock.release();
    } catch (error) {
      console.warn("[WakeLock] No se pudo liberar WakeLock:", error);
    }
    workoutWakeLock = null;
    console.log("[WakeLock] Pantalla liberada");
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && state.isSessionActive && !state.isPaused) {
    void requestWorkoutWakeLock();
  }
});
