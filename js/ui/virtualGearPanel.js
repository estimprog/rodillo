// js/ui/virtualGearPanel.js
// Tarjeta flotante y arrastrable de marchas virtuales, más el cambio de marcha.
import { showToast } from "../modules/toast.js";
import { t } from "../core/i18n.js";
import {
  clampVirtualGear,
  formatVirtualGearLines,
  getVirtualGearRatio,
  calculateVirtualSpeedFactor,
} from "../modules/virtualGears.js";
import { isPhysicsDebugEnabled } from "../session/physicsDebug.js";

export function createVirtualGearPanel({
  state,
  saveStateToLocalStorage,
  routeSimulation,
  applyTrainerSlope,
  getGearAdjustedSlope,
}) {
  function updateVirtualGearDisplay() {
    const gearLines = formatVirtualGearLines(state.virtualGear, state.virtualGearChainring, state.virtualGearCog);
    const gearNumEl = document.getElementById("metrics-gear-number");
    const gearRatioEl = document.getElementById("metrics-gear-ratio");
    if (gearNumEl) gearNumEl.textContent = gearLines.number;
    if (gearRatioEl) {
      gearRatioEl.textContent = gearLines.ratio;
      gearRatioEl.style.display = gearLines.ratio ? "" : "none";
    }
  }

  function updateVirtualGearVisibility() {
    const control = document.getElementById("virtual-gear-control");
    if (control) control.style.display = state.virtualGearsEnabled ? "flex" : "none";
  }

  // --- Tarjeta de marchas virtuales flotante y arrastrable ---
  let vgDrag = { active: false, startX: 0, startY: 0, initialX: 0, initialY: 0 };
  let vgEl = null;

  function initVirtualGearControl() {
    vgEl = document.getElementById("virtual-gear-control");
    if (!vgEl) return;

    // Aplicar posición y estado minimizado guardados
    const { x, y, minimized } = state.virtualGearControl || { x: null, y: null, minimized: false };
    if (x !== null && y !== null) {
      vgEl.style.left = `${x}px`;
      vgEl.style.top = `${y}px`;
      vgEl.style.bottom = "auto";
      vgEl.style.transform = "none";
    }
    if (minimized) {
      vgEl.classList.add("is-minimized");
    }

    const minimizeBtn = document.getElementById("btn-virtual-gear-minimize");
    if (minimizeBtn) {
      minimizeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        toggleVirtualGearMinimize();
      });
      minimizeBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
      minimizeBtn.textContent = minimized ? "↥" : "─";
      minimizeBtn.title = minimized
        ? "Restaurar tarjeta de marchas"
        : "Minimizar tarjeta de marchas";
    }

    // Los botones internos no inician arrastre al hacer clic
    vgEl.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("pointerdown", (e) => e.stopPropagation());
    });

    vgEl.addEventListener("pointerdown", (e) => {
      if (vgEl.classList.contains("is-minimized")) return;
      if (e.target.closest("button")) return;
      startDrag(e, vgEl);
    });

    window.addEventListener("pointermove", onDragMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  }

  function startDrag(e, el) {
    vgDrag.active = true;
    el.classList.add("is-dragging");
    const rect = el.getBoundingClientRect();
    vgDrag.startX = e.clientX;
    vgDrag.startY = e.clientY;
    vgDrag.initialX = rect.left;
    vgDrag.initialY = rect.top;
  }

  function onDragMove(e) {
    if (!vgDrag.active || !vgEl) return;
    e.preventDefault();
    const dx = e.clientX - vgDrag.startX;
    const dy = e.clientY - vgDrag.startY;
    let newX = vgDrag.initialX + dx;
    let newY = vgDrag.initialY + dy;

    // Límites: no salir de la pantalla
    const rect = vgEl.getBoundingClientRect();
    const maxX = window.innerWidth - rect.width;
    const maxY = window.innerHeight - rect.height;
    newX = Math.max(0, Math.min(maxX, newX));
    newY = Math.max(0, Math.min(maxY, newY));

    vgEl.style.left = `${newX}px`;
    vgEl.style.top = `${newY}px`;
    vgEl.style.bottom = "auto";
    vgEl.style.transform = "none";
  }

  function endDrag() {
    if (!vgDrag.active) return;
    vgDrag.active = false;
    if (vgEl) {
      vgEl.classList.remove("is-dragging");
      const rect = vgEl.getBoundingClientRect();
      state.virtualGearControl = state.virtualGearControl || {};
      state.virtualGearControl.x = Math.round(rect.left);
      state.virtualGearControl.y = Math.round(rect.top);
      saveStateToLocalStorage();
    }
  }

  function toggleVirtualGearMinimize() {
    if (!vgEl) return;
    const minimized = vgEl.classList.toggle("is-minimized");
    state.virtualGearControl = state.virtualGearControl || {};
    state.virtualGearControl.minimized = minimized;
    saveStateToLocalStorage();
    const btn = document.getElementById("btn-virtual-gear-minimize");
    if (btn) {
      btn.textContent = minimized ? "↥" : "─";
      btn.title = minimized
        ? "Restaurar tarjeta de marchas"
        : "Minimizar tarjeta de marchas";
    }
  }

  let lastGearDisabledToastAt = 0;
  function changeVirtualGear(delta) {
    if (!state.virtualGearsEnabled) {
      const now = Date.now();
      if (now - lastGearDisabledToastAt > 3000) {
        lastGearDisabledToastAt = now;
        showToast(
          t("toast.virtualGearsDisabled"),
          "warning"
        );
      }
      return;
    }
    const previousGear = state.virtualGear;
    const nextGear = clampVirtualGear(previousGear + delta);
    if (nextGear === previousGear) return;

    state.virtualGear = nextGear;
    if (isPhysicsDebugEnabled()) {
      console.log(
        `[Marcha] ${previousGear} -> ${nextGear} · desarrollo ${getVirtualGearRatio(nextGear).toFixed(2)} · factor ${calculateVirtualSpeedFactor(nextGear).toFixed(3)}`,
      );
    }
    const userKey = state.currentUser?.uuid || state.currentUser?.id;
    if (userKey) state.virtualGearByUser[userKey] = nextGear;
    saveStateToLocalStorage();
    updateVirtualGearDisplay();

    if (state.currentMode === "ROUTE" && state.isSessionActive) {
      if (!state.routeWarmupActive && !state.routeCooldownActive) {
        const routeDist = Math.max(0, state.totalDistance - (state.routeWarmupDistanceKm || 0));
        routeSimulation.setTargetSlope(routeDist);
      }
    }

    if (state.currentMode === "MANUAL" && state.isSessionActive) {
      // En modo manual la marcha virtual ajusta la resistencia sobre la pendiente base
      const resistanceSlope = getGearAdjustedSlope(state.manualBaseSlope, nextGear);
      state.currentSlope = resistanceSlope;
      applyTrainerSlope(resistanceSlope);
    }
  }

  window.initVirtualGearControl = initVirtualGearControl;
  window.toggleVirtualGearMinimize = toggleVirtualGearMinimize;
  window.changeVirtualGear = changeVirtualGear;
  window.updateVirtualGearDisplay = updateVirtualGearDisplay;

  return {
    changeVirtualGear,
    updateVirtualGearDisplay,
    updateVirtualGearVisibility,
    initVirtualGearControl,
    toggleVirtualGearMinimize,
  };
}
