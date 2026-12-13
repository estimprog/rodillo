// js/ui/workoutHudWiring.js
// Cableado del HUD del entrenamiento: layouts, paneles compactos, escalado de
// fuente y observadores de tamaño. Extraído de app.js.

import { state, saveStateToLocalStorage } from "../modules/state.js";
import { setElDisplay, isMobilePortrait } from "../modules/ui.js";
import { t } from "../core/i18n.js";
import { applyWorkoutLayout } from "./workoutHud.js";
import { positionMapNavigationControls } from "./mapEngine.js";

let workoutHudResizeObserver = null;

export function cycleWorkoutLayout() {
  const layouts = ["auto", "horizontal-1", "horizontal-2", "vertical-1", "vertical-2"];
  const currentIndex = layouts.indexOf(state.workoutLayout);
  state.workoutLayout = layouts[(currentIndex + 1) % layouts.length];
  saveStateToLocalStorage();
  applyWorkoutLayout();
}

export function toggleCompactWorkoutPanels(force) {
  const viewport = document.querySelector(".workout-viewport");
  const drawer = document.getElementById("workout-compact-drawer");
  const button = document.getElementById("btn-compact-panels");
  if (!viewport || !drawer) return;

  const currentlyOpen = viewport.classList.contains("compact-panels-open");
  const shouldOpen =
    typeof force === "boolean" ? force : !currentlyOpen;

  viewport.classList.toggle("compact-panels-open", shouldOpen);
  if (shouldOpen) {
    drawer.removeAttribute("hidden");
    drawer.setAttribute("aria-hidden", "false");
  } else {
    drawer.setAttribute("hidden", "");
    drawer.setAttribute("aria-hidden", "true");
  }
  if (button) {
    button.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
    button.textContent = shouldOpen ? t("hudLessData") : t("hudMoreDataShort");
  }
}

window.cycleWorkoutLayout = cycleWorkoutLayout;
window.toggleCompactWorkoutPanels = toggleCompactWorkoutPanels;
window.addEventListener("resize", () => {
  const viewport = document.querySelector(".workout-viewport");
  if (viewport) viewport.classList.toggle("workout-compact", isMobilePortrait());
  const ergPanel = document.getElementById("workout-erg-panel");
  if (ergPanel && viewport) ergPanel.classList.toggle("workout-compact", viewport.classList.contains("workout-compact"));  if (state.workoutLayout === "auto") applyWorkoutLayout();
  else positionMapNavigationControls();
});

export function formatWorkoutTimer(totalSeconds) {
  const safeSeconds = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function syncErgViewportState(active) {
  const on = !!active;
  const vp = document.querySelector(".workout-viewport");
  const panel = document.getElementById("workout-erg-panel");
  vp?.classList.toggle("erg-active", on);
  panel?.classList.toggle("erg-active", on);
  document.getElementById("screen-workout")?.classList.toggle("erg-active", on);
  if (panel) panel.classList.toggle("workout-compact", !!vp?.classList.contains("workout-compact"));
}

export function configureWorkoutHudForMode() {
  const isRoute = state.currentMode === "ROUTE";
  const isManual = state.currentMode === "MANUAL";
  const isErg = state.currentMode === "ERG";
  const routeNameElement = document.getElementById("workout-route-name");
  if (routeNameElement) {
    const routeName = (
      state.routeName ||
      state.gpxFilename?.replace(/\.(gpx|tcx)$/i, "") ||
      ""
    ).trim();
    routeNameElement.textContent = routeName;
    routeNameElement.title = routeName;
    routeNameElement.hidden = !isRoute || !routeName;
  }

  setElDisplay("route-side-stack", isRoute ? "flex" : "none");
  setElDisplay("hud-progress", isRoute ? "block" : "none");
  setElDisplay("hud-profile", isRoute ? "flex" : "none");
  setElDisplay("hud-elevation-footer", isRoute ? "block" : "none");
  setElDisplay("workout-map", isRoute ? "block" : "none");
  setElDisplay("workout-erg-panel", isErg ? "flex" : "none");
  syncErgViewportState(isErg);

  setElDisplay("btn-toggle-3d", isRoute ? "block" : "none");
  setElDisplay("btn-orient-toggle", isRoute ? "block" : "none");
  setElDisplay("metrics-slope", isRoute ? "flex" : "none");
  setElDisplay("upcoming-profile-chart", isRoute ? "block" : "none");

  setElDisplay("manual-mode-panel", isManual ? "flex" : "none");
  if (isManual) {
    const label = document.getElementById("manual-slope-label");
    const modeText = document.getElementById("manual-mode-label-text");
    const btn = document.getElementById("btn-toggle-manual-mode");
    if (state.manualMode === "ERG") {
      if (modeText) modeText.textContent = t("hud.powerTarget");
      if (label) label.textContent = `${state.targetWatts || 150} W`;
      if (btn) btn.textContent = t("hud.changeToPending");
    } else {
      if (modeText) modeText.textContent = t("hud.pending");
      if (label) label.textContent = `${(state.currentSlope || 0).toFixed(1)}%`;
      if (btn) btn.textContent = t("hud.changeToErg");
    }
  }

  const ghostBanner = document.getElementById("ghost-banner");
  if (ghostBanner) {
    ghostBanner.classList.toggle(
      "visible",
      isRoute && state.ghostEnabled && (state.ghostPoints?.length || 0) > 0,
    );
  }

  if (isErg) {
    const workoutTitle = document.getElementById("workout-timeline-name");
    if (workoutTitle) {
      workoutTitle.textContent = state.currentWorkout?.name || "Entrenamiento";
    }
  }
}

export function setWorkoutFontScale(increment) {
  const viewport = document.querySelector(".workout-viewport");
  if (!viewport) return;

  // Obtener valor actual o default 1.0
  let currentScale = parseFloat(
    getComputedStyle(viewport).getPropertyValue("--workout-text-multiplier") ||
      1.0,
  );

  // Calcular nuevo valor: incrementar o decrementar
  let newScale = currentScale + increment;

  // Límite: entre 0.5 y 2.5
  newScale = Math.min(Math.max(newScale, 0.5), 2.5);

  // Aplicar
  viewport.style.setProperty("--workout-text-multiplier", newScale);
  localStorage.setItem("rodilloint_fontSize", newScale);
  syncWorkoutSlopePosition();
}

export function syncWorkoutSlopePosition() {
  const viewport = document.querySelector(".workout-viewport");
  const hud = document.getElementById("hud-top-bar");
  if (!viewport || !hud) return;

  viewport.style.setProperty(
    "--workout-hud-height",
    `${Math.ceil(hud.getBoundingClientRect().height)}px`,
  );
}

export function observeWorkoutHudSize() {
  workoutHudResizeObserver?.disconnect();
  const hud = document.getElementById("hud-top-bar");
  if (!hud) return;

  syncWorkoutSlopePosition();
  if (typeof ResizeObserver === "undefined") return;

  workoutHudResizeObserver = new ResizeObserver(() => {
    syncWorkoutSlopePosition();
  });
  workoutHudResizeObserver.observe(hud);
}
