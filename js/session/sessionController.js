// js/session/sessionController.js
// Controles de sesión: cuenta atrás, pausa/reanudación y modales previos
// (aviso de seguridad y configuración de marchas virtuales).
// Extraído de app.js como fábrica con dependencias inyectadas.

import { t } from "../core/i18n.js";
import { setElDisplay, setElText, showModal, hideModal } from "../modules/ui.js";
import { updatePauseButton } from "../ui/uiHelpers.js";
import { saveStateToLocalStorage, rememberVirtualGearSetup } from "../modules/state.js";
import { audioPlayer } from "../modules/audioPlayer.js";
import { requestWorkoutWakeLock, releaseWorkoutWakeLock } from "./wakeLock.js";
import { getVirtualGearRatio } from "../modules/virtualGears.js";
import { initWorkoutEngine, tickWorkout } from "../core/workoutEngine.js";
import { recordHunter } from "../modules/recordHunter.js";
import { showToast } from "../modules/toast.js";
export function createSessionController({
  state,
  sessionTimer,
  showRouteModal,
  startSession,
  applyTrainerSlope,
  updateVirtualGearDisplay,
  toggleRemoteRoomPanel,
  navigateTo,
  updateWorkoutErgHud,
  routeSimulation,
  refreshUpcomingPreview,
  sensorConnections,
  startTimerInterval,
  setKilojulios,
}) {
  let countdownTimer = null;
  let countdownFinishTimer = null;
  let movementWaitTimer = null;
  let sessionSafetyAcknowledged = false;

  function clearMovementWait() {
    if (movementWaitTimer !== null) {
      clearTimeout(movementWaitTimer);
      movementWaitTimer = null;
    }
  }

function confirmSessionSafety() {
  const acknowledgement = document.getElementById(
    "session-safety-acknowledgement",
  );
  if (!acknowledgement?.checked) return;

  const skipFutureNotice = document.getElementById(
    "session-safety-skip-future",
  );
  if (skipFutureNotice?.checked) {
    state.sessionSafetyNoticeEnabled = false;
    saveStateToLocalStorage();
  }
  hideModal("session-safety");
  sessionSafetyAcknowledged = true;
  void startSession();
}

/** Con marchas virtuales activas, el plato y el piñón son obligatorios. */
function needsVirtualGearSetup() {
  return (
    state.virtualGearsEnabled &&
    (!state.virtualGearChainring || !state.virtualGearCog)
  );
}

/**
 * Tarjeta previa a la sesion: pide plato y piñon cuando faltan y recuerda
 * que la cadena debe ir lo mas recta posible.
 */
function openVirtualGearSetupModal() {
  const chainringInput = document.getElementById("vg-setup-chainring");
  const cogInput = document.getElementById("vg-setup-cog");
  const confirmBtn = document.getElementById("btn-vg-setup-confirm");
  const errorEl = document.getElementById("vg-setup-error");
  const cancelBtn = document.getElementById("btn-vg-setup-cancel");

  if (chainringInput) chainringInput.value = state.virtualGearChainring ?? "";
  if (cogInput) cogInput.value = state.virtualGearCog ?? "";

  const readValues = () => {
    const chainring = Number(chainringInput?.value);
    const cog = Number(cogInput?.value);
    const chainringOk =
      Number.isFinite(chainring) && chainring >= 20 && chainring <= 60;
    const cogOk = Number.isFinite(cog) && cog >= 10 && cog <= 24;
    return { chainring, cog, valid: chainringOk && cogOk };
  };

  const validate = () => {
    const { valid } = readValues();
    if (confirmBtn) confirmBtn.disabled = !valid;
    if (errorEl) errorEl.style.display = valid ? "none" : "block";
    return valid;
  };

  if (chainringInput) chainringInput.oninput = validate;
  if (cogInput) cogInput.oninput = validate;
  if (confirmBtn) {
    confirmBtn.onclick = () => {
      const { chainring, cog, valid } = readValues();
      if (!valid) return;
      state.virtualGearChainring = Math.round(chainring);
      state.virtualGearCog = Math.round(cog);
      rememberVirtualGearSetup();
      saveStateToLocalStorage();
      updateVirtualGearDisplay();
      hideModal("virtual-gear-setup");
      void startSession();
    };
  }
  if (cancelBtn) {
    cancelBtn.onclick = () => hideModal("virtual-gear-setup");
  }

  validate();
  showModal("virtual-gear-setup");
}

function togglePause() {
  if (!state.isSessionActive) {
    if (state.currentMode === "ROUTE" && state.routePoints.length === 0) {
      showRouteModal();
      return;
    }
    startSession();
  } else {
    // Toggle Pause Action
    if (state.isPaused) {
      resumeTimer();
    } else {
      pauseTimer();
    }
  }
}

function pauseTimer() {
  sessionTimer.pause();
  void releaseWorkoutWakeLock();
  // Reducir resistencia a 0 mientras está pausado para evitar bloqueo
  state.currentSlope = 0;
  applyTrainerSlope(0);
  state.lastSlopeRampTime = Date.now();
  state.lastTelemetryTimestamp = Date.now();
  state.lastTelemetrySpeed = state.currentSpeed || 0;

  updatePauseButton(t("hudResume"), "resume");
  if (state.isAutoPaused) {
    setElDisplay("workout-autopause-label", "block");
  }
}

function resumeTimer() {
  sessionTimer.resume();
  void requestWorkoutWakeLock();

  state.lastSpeedUpdateTime = Date.now();
  state.lastMovementTime = Date.now();
  state.lastSlopeRampTime = Date.now();
  state.lastTelemetryTimestamp = Date.now();
  state.lastTelemetrySpeed = state.currentSpeed || 0;

  updatePauseButton(t("hudPause"));
  setElDisplay("workout-autopause-label", "none");
}

// --- Countdown Timer ---
function startCountdown(onComplete, duration) {
  cancelCountdown();
  // Reset forzado antes de empezar para evitar bloqueos
  state.isCountdownActive = true;
  remoteRoomPanel.toggleRemoteRoomPanel(true);

  const countdownOverlay = document.getElementById("workout-countdown-overlay");
  const countdownText = document.getElementById("countdown-text");

  if (!countdownOverlay || !countdownText) {
    remoteRoomPanel.toggleRemoteRoomPanel(false);
    if (onComplete) onComplete();
    state.isCountdownActive = false;
    return;
  }

  // Fuerza la visibilidad de la capa
  countdownOverlay.style.display = "flex";
  countdownOverlay.style.visibility = "visible";
  countdownOverlay.style.opacity = "1";

  let count = duration || state.countdownDuration || 3;
  countdownText.textContent = count;

  // Audio context se inicializa una vez
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  let _beepDuckTimer = null;
  const playBeep = (freq = 880) => {
    // Audio Ducking: bajar el volumen del reproductor online durante el pitido
    const player = audioPlayer;
    const prevVolume = player.getState().volume;
    player.setVolume(0.2);
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.1);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
    if (_beepDuckTimer) clearTimeout(_beepDuckTimer);
    _beepDuckTimer = setTimeout(() => {
      try { audioPlayer.setVolume(prevVolume); } catch (e) { /* noop */ }
    }, 1200);
  };

  // Intervalo solo para actualizar la UI
  countdownTimer = setInterval(() => {
    count--;
    if (count > 0) {
      countdownText.textContent = count;
      // Pitido para 3, 2, 1
      if (count <= 3) playBeep(880);
    } else {
      clearInterval(countdownTimer);
      countdownTimer = null;
      countdownText.textContent = "¡Listo!";
      // Pitido final
      playBeep(1200);
      countdownFinishTimer = setTimeout(() => {
        countdownFinishTimer = null;
        countdownOverlay.style.display = "none";
        remoteRoomPanel.toggleRemoteRoomPanel(false);
        state.isCountdownActive = false;
        audioCtx.close();
        if (onComplete) onComplete();
      }, 1000);
    }

  }, 1000);
}

function cancelCountdown() {
  if (countdownTimer !== null) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
  if (countdownFinishTimer !== null) {
    clearTimeout(countdownFinishTimer);
    countdownFinishTimer = null;
  }
  if (movementWaitTimer !== null) {
    clearTimeout(movementWaitTimer);
    movementWaitTimer = null;
  }
  state.isCountdownActive = false;
  const overlay = document.getElementById("workout-countdown-overlay");
  if (overlay) overlay.style.display = "none";
  remoteRoomPanel.toggleRemoteRoomPanel(false);
}
async function startSession() {
  if (!state.currentUser) return;
  recordHunter.startSession(state.currentUser.id);
  if (needsVirtualGearSetup()) {
    openVirtualGearSetupModal();
    return;
  }
  if (!sessionSafetyAcknowledged && state.sessionSafetyNoticeEnabled) {
    const acknowledgement = document.getElementById(
      "session-safety-acknowledgement",
    );
    const confirmButton = document.getElementById(
      "btn-session-safety-confirm",
    );
    const skipFutureNotice = document.getElementById(
      "session-safety-skip-future",
    );
    if (acknowledgement) acknowledgement.checked = false;
    if (confirmButton) confirmButton.disabled = true;
    if (skipFutureNotice) skipFutureNotice.checked = false;
    showModal("session-safety");
    return;
  }
  sessionSafetyAcknowledged = false;

  try {
    const sessId = await DbManager.insertSession({
      userId: state.currentUser.id,
      userUuid: state.currentUser.uuid || null,
      startTime: Date.now(),
      mode: state.currentMode,
      gpxPath: state.currentMode === "ROUTE" ? state.gpxFilename : null,
      routePoints: state.currentMode === "ROUTE"
        ? state.routePoints.map((point) => ({
            lat: Number(point.lat),
            lon: Number(point.lon),
          }))
        : null,
      routeElevations: state.currentMode === "ROUTE"
        ? [...state.routeElevations]
        : null,
      routeDistances: state.currentMode === "ROUTE"
        ? [...state.routeDistances]
        : null,
      routeTotalAscent: state.currentMode === "ROUTE"
        ? state.routeTotalAscent
        : 0,
      routeName: state.currentMode === "ROUTE"
        ? (state.routeName || state.gpxFilename || "Ruta")
        : null,
      virtualGear: state.virtualGear,
      gearRatio: getVirtualGearRatio(state.virtualGear),
    });

    state.currentSessionId = sessId;
    state.isSessionActive = true;
    state.isPaused = false;
    state.isAutoPaused = false;
    state.sessionStartTime = Date.now();
    state.lastSpeedUpdateTime = Date.now();
    state.lastMovementTime = Date.now();
    state.lastWheelRevolutionTime = Date.now();
    state.lastTelemetryTimestamp = Date.now(); // for centralized distance accumulation
    state.lastTelemetrySpeed = state.currentSpeed || 0.0;

    // Clean history array values
    state.powerHistory = [];
    state.hrHistory = [];
    state.speedHistory = [];
    state._lastRealSpeed = 0;
    state._lastRealSpeedTime = 0;
    state._descentSpeedSmoothed = null;
    state._speedSimulated = false;
    state._descentSimToastShown = false;
    state.elevationHistory = [];
    state.totalDistance = 0.0;
    state.totalAscent = 0.0;
    setKilojulios(0);
    state.kilojoules = 0;
    setElText("metrics-kj", "0");
    state.currentSlope = 0.0;
    state.targetSlope = 0.0;
    state.realRouteSlope = 0;
    state.manualBaseSlope = 0.0;
    state.lastSlopeRampTime = Date.now();

    // Forzamos el estado inicial en el rodillo
    state.currentSlope = 0;
    state.targetSlope = 0;
    state.realRouteSlope = 0;
    applyTrainerSlope(0);

    if (state.currentMode === "ERG") {
      if (!state.currentWorkout) {
        showToast(t("toast.noWorkoutSelectedErg"), "warning");
        navigateTo("workouts");
        state.isSessionActive = false;
        return;
      }
      initWorkoutEngine(state.currentWorkout, state.currentUser?.ftp || 200);
      const initialStatus = tickWorkout(0);
      updateWorkoutErgHud(initialStatus);
      const pills = document.getElementById("workout-erg-panel");
      if (pills) pills.style.display = "block";
    }

    if (state.currentMode === "ROUTE" && state.routePoints.length > 0) {
      routeSimulation.setTargetSlope(0);
      refreshUpcomingPreview(0);
    }

    // Inicializar gráficos manuales si estamos en modo manual
    if (state.currentMode === "MANUAL") {
      window.window.ChartsManager.initManualTrainingCharts("manual-power-chart", "manual-hr-chart");
      if (state.manualMode === "ERG" && typeof BleManager !== "undefined" && BleManager.connections.TRAINER.status === "CONECTADO") {
        BleManager.setTargetPower(state.targetWatts || 150);
      }
    }

    sensorConnections.startMetricQualityMonitoring();

    // Iniciar cuenta atrás condicional
    const startLogic = () => {
      const runCountdown = () => {
        startCountdown(() => {
          startTimerInterval();
          updatePauseButton(t("hudPause"));
          console.log(`Active training session started: ${sessId}`);
        }, state.countdownDuration || 3);
      };

      if (state.startOnMovement) {
        // Esperar a que haya movimiento
        console.log("Esperando movimiento para iniciar...");

        // Usamos una función para comprobar el estado
        const checkMovement = () => {
          movementWaitTimer = null;
          if (state.currentPower > 5 || state.currentSpeed > 0.5) {
            runCountdown();
          } else {
            // Reintentar en 1 segundo si aún no hay movimiento
            movementWaitTimer = setTimeout(checkMovement, 1000);
          }
        };

        checkMovement();
      } else {
        runCountdown();
      }
    };

    startLogic();


  } catch (e) {
    console.error(e);
    showToast(t("toast.dbError"), "error");
  }
}

  return {
    startSession,
    startCountdown,
    cancelCountdown,
    togglePause,
    confirmSessionSafety,
    needsVirtualGearSetup,
    openVirtualGearSetupModal,
    pauseTimer,
    resumeTimer,
  };
}
