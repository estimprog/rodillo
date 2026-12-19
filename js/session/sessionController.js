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
import { calculateKilojoulesStep, calculatePhysicsSpeedKph } from "../core/physics.js";
import { logPhysicsDebug } from "./physicsDebug.js";
import { saveTelemetryPoint, flushTelemetryBuffer } from "../modules/telemetryStorage.js";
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
  routeOverview,
  refreshUpcomingPreview,
  sensorConnections,
  setKilojulios,
  getKilojulios,
  stepSlopeRamp,
  finishWarmup,
  finishCooldown,
  maybeStartCooldown,
  updateRouteSimulation,
  updateRouteProgressHud,
  syncSlopeDisplayLabels,
  updateGhostProgress,
  getLastPowerReceivedAt,
  getWorkoutPowerSamples,
  getTelemetry,
}) {
  let countdownTimer = null;
  let countdownFinishTimer = null;
  const WHEEL_INACTIVITY_TIMEOUT_MS = 10000;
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
  toggleRemoteRoomPanel(true);

  const countdownOverlay = document.getElementById("workout-countdown-overlay");
  const countdownText = document.getElementById("countdown-text");

  if (!countdownOverlay || !countdownText) {
    toggleRemoteRoomPanel(false);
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
        toggleRemoteRoomPanel(false);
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
  toggleRemoteRoomPanel(false);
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
    state.timeInHrZones = [0, 0, 0, 0, 0];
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

function startTimerInterval() {
  void requestWorkoutWakeLock();
  sessionTimer.start((now) => {

      // Acumulación de Kilojulios (kJ) segundo a segundo
      const currentWatts = Number(state.currentPower) || 0;
      setKilojulios(getKilojulios() + calculateKilojoulesStep(currentWatts, 1));
      state.kilojoules = getKilojulios();
      setElText("metrics-kj", String(Math.round(getKilojulios())));

      // 1. Cálculos de velocidad (física): Potencia + Pendiente real del terreno.
      //    Unifica freewheeling (P=0 en descenso) y pedaleo en bajada (P>0) via physics.
      if (state.currentMode === "ROUTE") {
        const realSlope = Number(state.realRouteSlope) || 0;
        const recentMovement =
          !!state._lastRealSpeedTime &&
          now - state._lastRealSpeedTime < 5000;
        const realSpeed = Number(state._lastRealSpeed) || 0;
        // Movimiento activo: velocidad medida, potencia o cadencia detectables
        const recentRealMovement =
          recentMovement &&
          (realSpeed > 1.5 || state.currentPower > 15 || state.currentCadence > 15);
        let simulated = false;

        // Fisica unificada: potencia + pendiente real (freewheeling o pedaleo en bajada).
        // Usa la potencia suavizada (3 s) para que la velocidad no salte con cada muestra.
        state.currentSpeed = calculatePhysicsSpeedKph({
          powerWatts: state.power3s || state.currentPower,
          realSlopePercent: realSlope,
          userWeight: state.currentUser ? state.currentUser.weight : 75.0,
          currentSpeedKph: state.currentSpeed,
          dtSeconds: 1.0,
        });

        const descentThreshold = Number(state.descentSimThreshold);
        const threshold = Number.isFinite(descentThreshold) ? descentThreshold : -3;
        simulated = realSlope < threshold && (state.currentPower || 0) <= 0;
        state._speedSimulated = simulated;
        if (simulated) {
          // Evitar auto-pause mientras se simula movimiento en descenso
          state.lastWheelRevolutionTime = now;
          state.lastMovementTime = now;
          const badge = document.getElementById("metrics-speed-sim-badge");
          if (badge) badge.style.display = "inline-block";
          if (!state._descentSimToastShown) {
            state._descentSimToastShown = true;
            if (typeof showToast === "function") {
              showToast(t("workout.freewheeling"), "info", 3000);
            }
          }
        } else {
          const badge = document.getElementById("metrics-speed-sim-badge");
          if (badge) badge.style.display = "none";
        }

        setElText("metrics-speed", state.currentSpeed.toFixed(1));
        const speedEl = document.getElementById("metrics-speed");
        if (speedEl) {
          speedEl.style.color = simulated ? "#06b6d4" : "";
          speedEl.title = simulated
            ? "Velocidad simulada en descenso (freewheeling)"
            : "";
        }

        if (!state.isPaused && state.currentSpeed > 0) {
          state.speedHistory.push(state.currentSpeed);
        }

        // Auto-pause is based on the last detected wheel revolution, not on
        // residual speed values reported by a trainer or its motor.
        // Strong pedaling (power/cadence) also counts as movement: a very short
        // gear on a steep ramp can spin the flywheel below the speed threshold.
        if (
          state.lastWheelRevolutionTime &&
          now - state.lastWheelRevolutionTime >= WHEEL_INACTIVITY_TIMEOUT_MS &&
          !(state.currentPower > 15) &&
          !(state.currentCadence > 15)
        ) {
          state.currentSpeed = 0;
          state._descentSpeedSmoothed = null;
          state._speedSimulated = false;
          const badge = document.getElementById("metrics-speed-sim-badge");
          if (badge) badge.style.display = "none";
          setElText("metrics-speed", "0.0");
          const speedEl2 = document.getElementById("metrics-speed");
          if (speedEl2) speedEl2.style.color = "";
          if (!state.isPaused && !state.isAutoPaused) {
            state.isAutoPaused = true;
            pauseTimer();
          }
        }
        logPhysicsDebug("ROUTE");
      }

      // Modos controlados por pendiente o potencia (MANUAL/ERG): la velocidad se calcula con fisica
      if (state.currentMode === "MANUAL" || state.currentMode === "ERG") {
        const manualSlope =
          state.currentMode === "MANUAL"
            ? Number(state.manualBaseSlope) || 0
            : 0;
        state.currentSpeed = calculatePhysicsSpeedKph({
          powerWatts: state.power3s || state.currentPower,
          realSlopePercent: manualSlope,
          userWeight: state.currentUser ? state.currentUser.weight : 75.0,
          currentSpeedKph: state.currentSpeed,
          dtSeconds: 1.0,
        });
        setElText("metrics-speed", state.currentSpeed.toFixed(1));
        logPhysicsDebug(state.currentMode);
      }

      // 2. Rampa de pendiente y Simulador (respetando calentamiento/enfriamiento planos)
      if (state.routeWarmupActive || state.routeCooldownActive) {
        state.targetSlope = 0.0;
        state.currentSlope = 0.0;
        state.realRouteSlope = 0.0;
        applyTrainerSlope(0.0);
        if (BleManager.simulator.isActive) {
          BleManager.simulator.slope = 0.0;
        }
      } else {
        stepSlopeRamp();
        if (BleManager.simulator.isActive && state.currentMode === "ROUTE") {
          BleManager.simulator.slope = state.currentSlope;
        }
      }

      // Calentamiento plano: actualizar temporizador restante
      if (state.routeWarmupActive) {
        if (state.routeWarmupRemainingSeconds > 0) {
          state.routeWarmupRemainingSeconds -= 1;
          const wm = Math.floor(state.routeWarmupRemainingSeconds / 60);
          const ws = state.routeWarmupRemainingSeconds % 60;
          setElText(
            "warmup-timer-text",
            `${String(wm).padStart(2, "0")}:${String(ws).padStart(2, "0")} restantes`
          );
        }
        if (state.routeWarmupRemainingSeconds <= 0) {
          finishWarmup();
        }
      }

      // Enfriamiento plano: actualizar temporizador restante
      if (state.routeCooldownActive) {
        if (state.routeCooldownRemainingSeconds > 0) {
          state.routeCooldownRemainingSeconds -= 1;
          const cm = Math.floor(state.routeCooldownRemainingSeconds / 60);
          const cs = state.routeCooldownRemainingSeconds % 60;
          setElText(
            "cooldown-timer-text",
            `${String(cm).padStart(2, "0")}:${String(cs).padStart(2, "0")} restantes`
          );
        }
        if (state.routeCooldownRemainingSeconds <= 0) {
          finishCooldown();
        }
      }

      // 3. Actualizar UI de tiempo y métricas
      const h = Math.floor(state.elapsedSeconds / 3600);
      const m = Math.floor((state.elapsedSeconds % 3600) / 60);
      const s = state.elapsedSeconds % 60;
      const formatted = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      setElText("workout-timer", formatted);

      if (state.currentMode === "ERG") {
        const workoutStatus = tickWorkout(state.elapsedSeconds);
        if (workoutStatus) {
          if (Date.now() - getLastPowerReceivedAt() < 5000) {
            const lastSample = getWorkoutPowerSamples()[getWorkoutPowerSamples().length - 1];
            if (lastSample?.elapsedSeconds !== state.elapsedSeconds) {
              getWorkoutPowerSamples().push({
                elapsedSeconds: state.elapsedSeconds,
                watts: Math.max(0, Number(state.currentPower) || 0),
                targetWatts: workoutStatus.targetWatts,
              });
            }
          }
          updateWorkoutErgHud(workoutStatus);
        }
      }

      if (state.currentMode === "MANUAL") {
        window.window.ChartsManager.updateManualTrainingCharts(state.currentPower, state.currentHr);
      }

      // Update distance before refreshing averages, HUD, and map position.
      saveTelemetryPoint();

      if (state.currentMode === "ROUTE") {
        const routeDist = state.routeWarmupActive
          ? 0
          : Math.max(0, state.totalDistance - (state.routeWarmupDistanceKm || 0));

        maybeStartCooldown(routeDist);

        if (window.ChartsManager) {
          window.window.ChartsManager.setElevationCursor(routeDist, state.routeTotalDistance);
        }
        setElText("submetrics-distance", `${state.totalDistance.toFixed(2)} km`);
        updateRouteProgressHud(state);
        updateRouteSimulation(routeDist);
        if (!state.routeWarmupActive && !state.routeCooldownActive) {
          routeSimulation.setTargetSlope(routeDist);
        } else {
          state.targetSlope = 0.0;
        }
        syncSlopeDisplayLabels();
        // Actualizar posición en el mini-mapa de vista general
        routeOverview.updatePosition(state.currentRouteIndex);
      }

      getTelemetry()?.updateSessionAverages();

      const avgPower =
        state.powerHistory.length > 0
          ? Math.round(
              state.powerHistory.reduce((a, b) => a + b, 0) /
                state.powerHistory.length,
            )
          : 0;
      state.calories = Math.round(
        avgPower * (state.elapsedSeconds / 3600.0) * 3.6,
      );

      updateGhostProgress();

      if (state.elapsedSeconds % 30 === 0) {
        flushTelemetryBuffer();
      }
      sensorConnections.refreshMetricQuality();
  });
}

  return {
    startTimerInterval,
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
