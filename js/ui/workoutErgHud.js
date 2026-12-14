// js/ui/workoutErgHud.js
// HUD del entrenamiento ERG: bloque actual, objetivo, potencia real, bias y timeline.
import { setElDisplay } from "../modules/ui.js";
import {
  formatWorkoutTimer,
  syncErgViewportState,
} from "./workoutHudWiring.js";
import { renderActiveWorkoutHudSvg } from "../core/workoutEngine.js";

export function createWorkoutErgHud({
  state,
  t,
  getWorkoutPowerSamples,
  getLastPowerReceivedAt,
  getLastCadenceReceivedAt,
}) {
  function updateWorkoutErgHud(workoutStatus) {
    if (!workoutStatus || !state.currentWorkout) {
      setElDisplay("workout-erg-panel", "none");
      syncErgViewportState(false);
      return;
    }

    syncErgViewportState(true);

    const step = workoutStatus.step || {};
    const stepTypeLabel = {
      warmup: t("hudWarmup"),
      steady: t("stepSteady"),
      interval: t("stepInterval"),
      ramp: t("stepRamp"),
      cooldown: t("stepRecovery"),
    }[step.type] || t("stepBlock");

    const stepTag = document.getElementById("workout-step-tag");
    const stepCounter = document.getElementById("workout-step-counter");
    const countdown = document.getElementById("workout-step-countdown");
    const progressBar = document.getElementById("workout-step-progress-bar");
    const powerLabel = document.getElementById("workout-target-power-val");
    const actualPowerLabel = document.getElementById("workout-current-power-val");
    const actualPowerDelta = document.getElementById("workout-power-delta");
    const cadenceLabel = document.getElementById("workout-target-cadence-val");
    const actualCadenceLabel = document.getElementById("workout-current-cadence-val");
    const actualPowerPill = document.getElementById("workout-current-power-pill");
    const messageBanner = document.getElementById("workout-message-banner");
    const nextName = document.getElementById("workout-next-step-name");
    const nextMeta = document.getElementById("workout-next-step-meta");
    const biasLabel = document.getElementById("workout-bias-label");
    const timelineProgress = document.getElementById("workout-timeline-progress");
    const timelineContainer = document.getElementById("workout-timeline-container");

    if (stepTag) stepTag.textContent = stepTypeLabel;
    if (stepCounter) stepCounter.textContent = t("blockCounter", { current: workoutStatus.stepIndex || 1, total: workoutStatus.totalSteps || 1 });
    if (countdown) countdown.textContent = formatWorkoutTimer(workoutStatus.stepRemaining || 0);

    const progressValue = step.durationSeconds > 0 ? Math.min(100, Math.max(0, ((step.durationSeconds - (workoutStatus.stepRemaining || 0)) / step.durationSeconds) * 100)) : 0;
    if (progressBar) progressBar.style.width = `${progressValue}%`;
    if (powerLabel) powerLabel.textContent = `${Math.round(workoutStatus.targetWatts || 0)} W`;
    if (cadenceLabel) cadenceLabel.textContent = `${workoutStatus.targetCadence ?? "--"} rpm`;
    const hasRecentPower = Date.now() - getLastPowerReceivedAt() < 5000;
    const hasRecentCadence = Date.now() - getLastCadenceReceivedAt() < 5000;
    const currentPower = hasRecentPower ? Math.round(Number(state.currentPower) || 0) : null;
    const currentCadence = hasRecentCadence ? Math.round(Number(state.currentCadence) || 0) : null;
    if (actualPowerLabel) actualPowerLabel.textContent = currentPower === null ? "-- W" : `${currentPower} W`;
    if (actualCadenceLabel) actualCadenceLabel.textContent = currentCadence === null ? "-- rpm" : `${currentCadence} rpm`;
    if (actualPowerDelta && actualPowerPill) {
      const delta = currentPower === null ? null : currentPower - workoutStatus.targetWatts;
      const tolerance = Math.max(5, workoutStatus.targetWatts * 0.05);
      actualPowerDelta.textContent = delta === null
        ? "Esperando potenciómetro"
        : `${delta > tolerance ? "Por encima" : delta < -tolerance ? "Por debajo" : "En objetivo"} · ${delta > 0 ? "+" : ""}${delta} W`;
      actualPowerPill.classList.toggle("is-above", delta !== null && delta > tolerance);
      actualPowerPill.classList.toggle("is-below", delta !== null && delta < -tolerance);
      actualPowerPill.classList.toggle("is-on-target", delta !== null && Math.abs(delta) <= tolerance);
      actualPowerPill.classList.toggle("is-waiting", delta === null);
    }
    if (messageBanner) {
      const msg = workoutStatus.textMessage || step.text || "";
      messageBanner.textContent = msg;
      messageBanner.classList.toggle("visible", Boolean(msg));
    }

    if (nextName) {
      nextName.textContent = workoutStatus.nextStep ? (workoutStatus.nextStep.text || stepTypeLabel) : "Fin del entrenamiento";
    }
    if (nextMeta) {
      nextMeta.textContent = workoutStatus.nextStep
        ? `${formatWorkoutTimer(workoutStatus.nextStep.durationSeconds)} · ${Math.round(workoutStatus.nextStepWatts || 0)} W`
        : "Sesión completa";
    }
    if (biasLabel) {
      const bias = Math.round(workoutStatus.biasWatts || 0);
      const base = Math.round(workoutStatus.baseTargetWatts || workoutStatus.targetWatts || 0);
      const effective = Math.round(workoutStatus.targetWatts || 0);
      biasLabel.textContent = bias === 0
        ? "Bias: 0 W"
        : `Bias: ${bias > 0 ? "+" : ""}${bias} W · Objetivo ${effective} W`;
      biasLabel.title = bias === 0 ? "Sin ajuste de intensidad" : `Base ${base} W, ajuste ${bias > 0 ? "+" : ""}${bias} W`;
    }
    if (timelineProgress) {
      const total = Math.max(1, state.currentWorkout.totalDurationSeconds || 1);
      timelineProgress.textContent = `${formatWorkoutTimer(state.elapsedSeconds || 0)} / ${formatWorkoutTimer(total)}`;
    }

    if (timelineContainer) {
      const svg = renderActiveWorkoutHudSvg(
        state.currentWorkout,
        state.elapsedSeconds || 0,
        state.currentUser?.ftp || 200,
        640,
        110,
        getWorkoutPowerSamples(),
      );
      timelineContainer.innerHTML = svg || "";
    }
  }

  return { updateWorkoutErgHud };
}
