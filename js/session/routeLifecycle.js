// js/session/routeLifecycle.js
// Ciclo de vida de la ruta: calentamiento llano, enfriamiento y final de sesión.
import { setElDisplay, setElText } from "../modules/ui.js";
import { showToast } from "../modules/toast.js";
import { t } from "../core/i18n.js";

export function createRouteLifecycle({
  state,
  routeSimulation,
  applyTrainerSlope,
  syncSlopeDisplayLabels,
  stopSessionFlow,
}) {
  function finishWarmup() {
    if (!state.routeWarmupActive) return;
    state.routeWarmupActive = false;
    state.routeWarmupDistanceKm = state.totalDistance;
    setElDisplay("workout-warmup-banner", "none");

    if (state.currentMode === "ROUTE") {
      routeSimulation.setTargetSlope(0);
      state.currentSlope = 0;
      state.realRouteSlope = 0;
      state.lastSlopeRampTime = Date.now();
      syncSlopeDisplayLabels();
    }
    showToast(t("workout.warmupFinished"), "success");
  }

  /** Activa el enfriamiento llano (0%) al cruzar la meta de la ruta. */
  function maybeStartCooldown(routeDistKm) {
    if (
      !state.routeCooldownEnabled ||
      state.routeCooldownStarted ||
      state.routeWarmupActive
    ) {
      return;
    }
    const totalKm =
      state.routeDistances.length > 0
        ? state.routeDistances[state.routeDistances.length - 1]
        : 0;
    if (totalKm <= 0 || routeDistKm < totalKm - 0.05) return;

    state.routeCooldownStarted = true;
    state.routeCooldownActive = true;
    state.routeCooldownRemainingSeconds =
      state.routeCooldownDurationSeconds || 300;
    state.targetSlope = 0;
    state.currentSlope = 0;
    state.realRouteSlope = 0;
    state.lastSlopeRampTime = Date.now();
    applyTrainerSlope(0);
    setElDisplay("workout-cooldown-banner", "flex");
    setElText(
      "cooldown-timer-text",
      `${String(Math.floor(state.routeCooldownRemainingSeconds / 60)).padStart(2, "0")}:${String(state.routeCooldownRemainingSeconds % 60).padStart(2, "0")} restantes`
    );
    syncSlopeDisplayLabels();
    showToast(
      t("workout.routeCompleted"),
      "info"
    );
  }

  /** Termina el enfriamiento (por tiempo o por el boton de omitir) y guarda la sesion. */
  function finishCooldown() {
    if (!state.routeCooldownActive) return;
    state.routeCooldownActive = false;
    state.routeCooldownRemainingSeconds = 0;
    setElDisplay("workout-cooldown-banner", "none");
    state.targetSlope = 0;
    state.currentSlope = 0;
    state.realRouteSlope = 0;
    state.lastSlopeRampTime = Date.now();
    applyTrainerSlope(0);
    syncSlopeDisplayLabels();
    showToast(t("workout.cooldownCompleted"), "success");
    void stopSessionFlow({ skipConfirm: true });
  }

  window.finishWarmup = finishWarmup;
  window.finishCooldown = finishCooldown;

  return { finishWarmup, maybeStartCooldown, finishCooldown };
}
