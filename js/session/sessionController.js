// js/session/sessionController.js
// Controles de sesión: cuenta atrás, pausa/reanudación y modales previos
// (aviso de seguridad y configuración de marchas virtuales).
// Extraído de app.js como fábrica con dependencias inyectadas.

import { t } from "../core/i18n.js";
import { setElDisplay, showModal, hideModal } from "../modules/ui.js";
import { updatePauseButton } from "../ui/uiHelpers.js";
import { saveStateToLocalStorage, rememberVirtualGearSetup } from "../modules/state.js";
import { audioPlayer } from "../modules/audioPlayer.js";
import { requestWorkoutWakeLock, releaseWorkoutWakeLock } from "./wakeLock.js";
export function createSessionController({
  state,
  sessionTimer,
  showRouteModal,
  startSession,
  applyTrainerSlope,
  updateVirtualGearDisplay,
  toggleRemoteRoomPanel,
  clearMovementWait,
  setSessionSafetyAcknowledged,
}) {
  let countdownTimer = null;
  let countdownFinishTimer = null;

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
  setSessionSafetyAcknowledged(true);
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
  return {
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
