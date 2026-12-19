import L from "leaflet";
import "leaflet/dist/leaflet.css";

import {
  showModal,
  hideModal,
  setElDisplay,
  setElText,
  safeSetText,
  isMobilePortrait,
} from "./modules/ui.js";
import {
  state,
  saveStateToLocalStorage,
  loadStateFromLocalStorage,
  loadWorkoutLayoutForUser,
  rememberVirtualGearSetup,
} from "./modules/state.js";
import { initNavigation } from "./ui/navigation.js";
import { loadDashboardHeader } from "./ui/dashboard.js";
import { updateClock, updatePauseButton } from "./ui/uiHelpers.js";
import { updateRouteProgressHud } from "./ui/routeProgressHud.js";
import { createWorkoutErgHud } from "./ui/workoutErgHud.js";
import { createRouteModal } from "./ui/routeModal.js";
import { createTrainerSlopeController } from "./session/trainerSlope.js";
import { createRouteLifecycle } from "./session/routeLifecycle.js";
import { createGhostRiderController } from "./session/ghostRider.js";
import { createGearResistance } from "./session/gearResistance.js";
import { createVirtualGearPanel } from "./ui/virtualGearPanel.js";
import { createMapViewController } from "./ui/mapViewController.js";
import { createAppBoot } from "./boot/appBoot.js";
import { applyWorkoutPanels, applyWorkoutLayout } from "./ui/workoutHud.js";
import { drawRouteOnMap } from "./ui/mapEngine.js";
import { bindEvents } from "./modules/events.js";
import { initPrivacyConsent } from "./modules/privacyConsent.js";
import { initVisitCounter } from "./modules/visitCounter.js";
import { initAudioSettings } from "./modules/settingsAudio.js";
import { initLanguageSettings, initUserLanguageSelector } from "./modules/settingsLanguage.js";
import { initI18n, t, subscribeLanguageChange } from "./core/i18n.js";
import { initHelpView, refreshHelpStatus } from "./modules/helpView.js";
import { initGoogleSync, autoPushIfConnected } from "./modules/googleSync.js";
import { showToast, showConfirm } from "./modules/toast.js";
import { audioPlayer } from "./modules/audioPlayer.js";
import {
  RemoteRoomClient,
  buildQrUrl,
  buildRemoteUrl,
  createRemoteRoom,
  createRoomId,
  getRemoteRoomId,
  isRemoteRoute,
  isRemoteAuthConfigured,
} from "./modules/remoteRoom.js";
import {
  clampVirtualGear,
  DEFAULT_VIRTUAL_GEAR,
} from "./modules/virtualGears.js";
import { exportAllData, getBackupStatus } from "./db.js";
import { initZwiftClick } from "./modules/zwiftClick.js";
import { initZwiftClickConfig } from "./ui/zwiftClickConfig.js";
import { sanitizeName } from "./utils/sanitize.js";
import { distanceBetweenCoordsKm } from "./utils/geo.js";
import { extractMainAssetUrl } from "./utils/appVersion.js";
import {
  calculateNormalizedPowerFromValues,
  calculateIntensityFactor,
  calculateTSS,
  calculateKilojoulesStep,
  calculateDescentTerminalSpeed,
  calculatePhysicsSpeedKph,
} from "./core/physics.js";
import {
  loadProfilesGrid,
  selectUser,
  handleLogout,
  handleAddUserSubmit,
  handleEditUserSubmit,
  handleImportUserSubmit,
  handleDeleteProfile,
  handleExportProfile,
} from "./core/userProfile.js";
import {
  loadHistoryList,
  openHistoricalSessionSummary,
  checkPendingSessions,
  downloadSpecificHistoryCsv,
  downloadSpecificHistoryFit,
  loadProgressStats,
  repeatRouteFromHistory,
  deleteHistorySession,
  changeTrainingCalendarMonth,
  selectTrainingCalendarDate,
  goToTrainingCalendarToday,
} from "./core/history.js";
import {
  renderRouteLibrary,
  setRouteLibraryFilter,
  saveUserRoute,
  populateSessionSavedRoutes,
  loadSavedRouteInSessionModal,
} from "./core/routeLibrary.js";
import { renderWorkoutLibrary } from "./core/workoutLibrary.js";
import { createWorkoutEditorController } from "./core/workoutEditor.js";
import { initializeRemoteController } from "./modules/remoteController.js";
import { createSensorConnectionsController } from "./modules/sensorConnections.js";
import { createMapCameraController } from "./modules/mapCamera.js";
import {
  calculateTotalRouteAscent,
  createRouteOverviewController,
} from "./modules/routeOverview.js";
import { createRouteSimulationController } from "./modules/routeSimulation.js";
import { createSessionTimerController } from "./modules/sessionTimer.js";
import {
  flushTelemetryBuffer,
  recoverTelemetryBackup,
  saveTelemetryPoint,
} from "./modules/telemetryStorage.js";
import {
  getWorkoutPowerAdherence,
  renderSummaryMetrics,
  renderSummaryRoute,
  setSessionSaveStatus,
} from "./core/sessionSummary.js";
import { createSessionExportController } from "./core/sessionExport.js";
import {
  initWorkoutEngine,
  resetWorkoutEngine,
  tickWorkout,
  adjustWorkoutBias,
  resetWorkoutBias,
  getWorkoutBias,
  calculateRampTestFtpEstimate,
} from "./core/workoutEngine.js";
import { initUserView } from "./ui/userView.js";
import { translateDashboardUi } from "./ui/i18nDom.js";
import "./pwa/updateManager.js";
import { updateFullscreenButton, showFullscreenRecovery } from "./ui/fullscreen.js";
import { logPhysicsDebug } from "./session/physicsDebug.js";
import { requestWorkoutWakeLock, releaseWorkoutWakeLock } from "./session/wakeLock.js";
import {
  setWorkoutFontScale,
  observeWorkoutHudSize,
  configureWorkoutHudForMode,
} from "./ui/workoutHudWiring.js";
import { createTelemetryHandlers } from "./session/telemetry.js";
import { createRemoteRoomPanelController } from "./session/remoteRoomPanel.js";
import { createRouteLoader } from "./session/routeLoader.js";
import { createSessionController } from "./session/sessionController.js";
import { recordHunter } from "./modules/recordHunter.js";

window.adjustWorkoutBias = adjustWorkoutBias;
window.resetWorkoutBias = resetWorkoutBias;
globalThis.L = L;
let activeRemoteRoomClient = null;
let remoteRoomInitialization = 0;
let lastFpvDebugState = "";
let workoutHudResizeObserver = null;
let mapControlsResizeObserver = null;
let observedMapControls = null;
let observedMapHudGroup = null;
let countdownTimer = null;
let countdownFinishTimer = null;
let lastPowerReceivedAt = 0;
let lastCadenceReceivedAt = 0;
let workoutPowerSamples = [];
let telemetry = null;
let kilojuliosAcumulados = 0;

function logFpvDebug(message, details = {}) {
  const stateKey = `${message}:${JSON.stringify(details)}`;
  if (stateKey === lastFpvDebugState) return;
  lastFpvDebugState = stateKey;
  console.debug(`[FPV] ${message}`, details);
}


const mapViewController = createMapViewController({
  state,
  t,
  showToast,
  saveStateToLocalStorage,
  logFpvDebug,
  getMapCamera: () => mapCamera,
});
const {
  getMapSdk,
  isMapReady,
  initConfiguredMap,
  createOrientationToggleButton,
} = mapViewController;
const mapCamera = createMapCameraController({
  state,
  getMapSdk,
  isMapReady,
});
const { updateGhostProgress } = createGhostRiderController({
  state,
  mapCamera,
  isMapReady,
});
const routeOverview = createRouteOverviewController(state);
const routeSimulation = createRouteSimulationController(state);
const gearResistance = createGearResistance({ state, routeSimulation });
const { getGearAdjustedSlope } = gearResistance;
const sessionTimer = createSessionTimerController(state);
const { updateWorkoutErgHud } = createWorkoutErgHud({
  state,
  t,
  getWorkoutPowerSamples: () => workoutPowerSamples,
  getLastPowerReceivedAt: () => lastPowerReceivedAt,
  getLastCadenceReceivedAt: () => lastCadenceReceivedAt,
});
const { showRouteModal, hideRouteModal } = createRouteModal({
  state,
  saveStateToLocalStorage,
  getRouteModal: () => UI.routeModal,
});
const trainerSlope = createTrainerSlopeController({
  state,
  routeSimulation,
  getGearAdjustedSlope,
});
const {
  applyTrainerSlope,
  syncSlopeDisplayLabels,
  stepSlopeRamp,
  adjustManualPower,
  adjustManualSlope,
} = trainerSlope;
const { finishWarmup, maybeStartCooldown, finishCooldown } = createRouteLifecycle({
  state,
  routeSimulation,
  applyTrainerSlope,
  syncSlopeDisplayLabels,
  stopSessionFlow: (...args) => stopSessionFlow(...args),
});
let sessionController = null;
const virtualGearPanel = createVirtualGearPanel({
  state,
  saveStateToLocalStorage,
  routeSimulation,
  applyTrainerSlope,
  getGearAdjustedSlope,
});
const {
  changeVirtualGear,
  updateVirtualGearDisplay,
  updateVirtualGearVisibility,
  initVirtualGearControl,
} = virtualGearPanel;
const remoteRoomPanel = createRemoteRoomPanelController({
  changeVirtualGear,
  togglePause: (...args) => sessionController.togglePause(...args),
  pauseTimer: (...args) => sessionController.pauseTimer(...args),
  stopSessionFlow,
});

const routeLoader = createRouteLoader({
  state,
  initConfiguredMap,
  refreshUpcomingPreview,
  updateRouteProgressHud,
  showFullscreenRecovery,
});

window.applyWorkoutLayout = applyWorkoutLayout;





function loadWorkoutsScreen(filter = "all") {
  const filterElement = document.getElementById("workout-library-filter");
  if (filterElement) filterElement.value = filter;

  renderWorkoutLibrary(filter, (workout) => {
    state.currentWorkout = workout;
    state.currentMode = "ERG";
    state.connectionsReturnScreen = "workouts";
    saveStateToLocalStorage();
    showToast(t("toast.workoutLoaded", { name: workout.name }), "success");
    navigateTo("connections");
  }, undefined, (workout) => {
    workoutEditor.openWorkoutEditor(workout, "copy");
  }, (workout) => {
    workoutEditor.openWorkoutEditor(workout, "edit");
  }, (workout) => workoutEditor.exportWorkoutAsZwo(workout));
}

// Global Navigation function (injected)
let navigateTo;
const sensorConnections = createSensorConnectionsController();
sessionController = createSessionController({
  state,
  sessionTimer,
  showRouteModal,
  applyTrainerSlope,
  updateVirtualGearDisplay,
  toggleRemoteRoomPanel: (...args) => remoteRoomPanel.toggleRemoteRoomPanel(...args),
  navigateTo: (...args) => navigateTo(...args),
  updateWorkoutErgHud,
  routeSimulation,
  routeOverview,
  refreshUpcomingPreview,
  sensorConnections,
  setKilojulios: (value) => { kilojuliosAcumulados = value; },
  getKilojulios: () => kilojuliosAcumulados,
  stepSlopeRamp,
  finishWarmup,
  finishCooldown,
  maybeStartCooldown,
  updateRouteSimulation,
  updateRouteProgressHud,
  syncSlopeDisplayLabels,
  updateGhostProgress,
  getLastPowerReceivedAt: () => lastPowerReceivedAt,
  getWorkoutPowerSamples: () => workoutPowerSamples,
  getTelemetry: () => telemetry,
});
const workoutEditor = createWorkoutEditorController({
  refreshLibrary: (filter) => loadWorkoutsScreen(filter),
});
const sessionExport = createSessionExportController({ state, t, showToast });

// UI Elements references
const UI = {
  screens: {},
  buttons: {},
  inputs: {},
  labels: {},
  modals: {},
};

const appBoot = createAppBoot({
  state,
  isRemoteRoute,
  initializeRemoteController,
  loadStateFromLocalStorage,
  ui: UI,
  initNavigation,
  initUserView,
  loadDashboardHeader,
  sensorConnections,
  enterWorkoutScreen,
  loadHistoryList,
  loadProgressStats,
  renderRouteLibrary,
  loadWorkoutsScreen,
  refreshHelpStatus,
  renderSummaryMetrics,
  renderSummaryRoute,
  updateRouteProgressHud,
  refreshUpcomingPreview,
  cacheUiElements,
  bindEvents,
  workoutEditor,
  sessionController,
  routeLoader,
  startModeFlow,
  adjustManualSlope,
  adjustManualPower,
  setWorkoutFontScale,
  changeVirtualGear,
  saveUserRoute,
  setRouteLibraryFilter,
  populateSessionSavedRoutes,
  loadSavedRouteInSessionModal,
  changeTrainingCalendarMonth,
  selectTrainingCalendarDate,
  goToTrainingCalendarToday,
  handleAddUserSubmit,
  handleEditUserSubmit,
  handleImportUserSubmit,
  handleDeleteProfile,
  handleExportProfile,
  handleLogout,
  stopSessionFlow,
  initPrivacyConsent,
  initAudioSettings,
  initI18n,
  initLanguageSettings,
  initUserLanguageSelector,
  translateDashboardUi,
  updateFullscreenButton,
  subscribeLanguageChange,
  initGoogleSync,
  initZwiftClick,
  initZwiftClickConfig,
  initVirtualGearControl,
  recoverTelemetryBackup,
  loadProfilesGrid,
  flushTelemetryBuffer,
  releaseWorkoutWakeLock,
  selectUser,
  checkPendingSessions,
  initVisitCounter,
  setElText,
  recordHunter,
  updatePauseButton,
  t,
  createTelemetryHandlers,
  initHelpView,
  markPowerReceived: () => { lastPowerReceivedAt = Date.now(); },
  markCadenceReceived: () => { lastCadenceReceivedAt = Date.now(); },
  setNavigateTo: (value) => { navigateTo = value; },
  setTelemetry: (value) => { telemetry = value; },
});

// --- INITIALIZATION ---
document.addEventListener("DOMContentLoaded", () => {
  void appBoot.boot();
});
function cacheUiElements() {
  // Screens
  [
    "user-select",
    "dashboard",
    "connections",
    "workouts",
    "workout",
    "remote",
    "summary",
    "history",
    "stats",
    "help",
    "routes",
  ].forEach((s) => {
    UI.screens[s] = document.getElementById(`screen-${s}`);
  });

  // Modals
  ["add-user", "import-user", "edit-user", "scan-overlay"].forEach((m) => {
    UI.modals[m] = document.getElementById(`modal-${m}`);
  });
  if (!UI.modals.scanOverlay)
    UI.modals.scanOverlay = document.getElementById("radar-scan-overlay");

  // Forms
  UI.formAddUser = document.getElementById("form-add-user");
  UI.formEditUser = document.getElementById("form-edit-user");

  // Inputs
  UI.inputs.gpxFileInput = document.getElementById("gpx-file-input");
  UI.routeModal = document.getElementById("route-modal");
}

// UI Update throttling to prevent DOM congestion
// UI Update throttling to prevent DOM congestion (ahora importado desde modules/ui.js)

// --- Funciones persistencia movidas a modules/state.js ---
// --- Funciones UI movidas a modules/ui.js ---

// NOTA: Las funciones showModal, hideModal, setElDisplay, setElText,
// y safeSetText han sido eliminadas de este archivo.
// Ahora se utilizan las versiones importadas.

// --- ROUTE LIBRARY --- (migrado a js/core/routeLibrary.js)
// renderRouteLibrary, buildRouteCardEl, loadRouteCardData, setRouteLibraryFilter,
// saveUserRoute, populateSessionSavedRoutes, loadSavedRouteInSessionModal, escapeHtml

// --- Eventos movidos a modules/events.js ---
// Se ha importado la función bindEvents al inicio del archivo.

/*
   La función original bindEvents ha sido eliminada para evitar duplicidad.
*/

// --- NAVIGATION ENGINE ---




// --- USER PROFILE LOGIC --- (migrado a js/core/userProfile.js)
// loadProfilesGrid, selectUser, handleLogout, handleAddUserSubmit,
// handleEditUserSubmit, handleImportUserSubmit, handleDeleteProfile,
// handleExportProfile, deleteProfileFromSelectScreen


// --- WORKOUT LAUNCH MODAL/FLOW ---
function startModeFlow(mode) {
  state.currentMode = mode;

  // Check sensor setup
  const hasControllable = BleManager.connections.TRAINER.status === "CONECTADO";
  const hasPower = BleManager.connections.POWER.status === "CONECTADO";
  const hasSpeed = BleManager.connections.CSC.status === "CONECTADO";
  const isVirtual = BleManager.simulator.isActive;

  if (mode === "ROUTE" || mode === "MANUAL" || mode === "ERG") {
    // Requires a controllable trainer, speed or power sensors to calculate virtual metrics
    if (!hasControllable && !hasPower && !hasSpeed && !isVirtual) {
      showToast(t("toast.needSensor"), "warning");
      navigateTo("connections");
      return;
    }
  }

  if (mode === "ERG" && !state.currentWorkout) {
    showToast(t("toast.noWorkoutSelected"), "warning");
    navigateTo("workouts");
    return;
  }

  navigateTo("workout");
}

// --- TELEMETRY RX & CALCULATIONS ---



// --- CYCLING PHYSICS / TSS / IF MATH ---
function calculateNormalizedPower() {
  return calculateNormalizedPowerFromValues(state.powerHistory);
}

// --- Countdown Timer ---


// --- WORKOUT SCREEN ACTIVATION ---
function enterWorkoutScreen() {
  remoteRoomPanel.initializeRemoteRoomPanel();
  remoteRoomPanel.toggleRemoteRoomPanel(true);
  applyWorkoutLayout();
  setElDisplay("hud-top-bar", "flex");
  observeWorkoutHudSize();
  setElDisplay("hud-bottom-left", "flex");
  setElDisplay("hud-bottom-right-group", "flex");
  setElDisplay("elevation-chart-cursor", "none");
  state.powerBuffer = [];
  state.powerHistory = [];
  state.hrHistory = [];
  state.speedHistory = [];
  state._lastRealSpeed = 0;
  state._lastRealSpeedTime = 0;
  state._descentSpeedSmoothed = null;
  state._speedSimulated = false;
  state._descentSimToastShown = false;
  state.elapsedSeconds = 0;
  workoutPowerSamples = [];
  state.totalDistance = 0.0;
  state.totalAscent = 0.0;
  state.currentRouteIndex = 0;
  state.isMapFollowingRoute = state.mapInitialOrientation === "RUTA";
  state.currentSlope = 0.0;
  state.targetSlope = 0.0;
  state.virtualGear = state.virtualGearsEnabled
    ? clampVirtualGear(state.initialVirtualGear || DEFAULT_VIRTUAL_GEAR)
    : DEFAULT_VIRTUAL_GEAR;
  updateVirtualGearDisplay();
  updateVirtualGearVisibility();
  state.lastSlopeRampTime = 0;
  state.timeInPowerZones = [0, 0, 0, 0, 0, 0];
  state.timeInHrZones = [0, 0, 0, 0, 0];
  state.isPaused = false;
  state.isAutoPaused = false;
  state.isSessionActive = false;
  state.routeCooldownActive = false;
  state.routeCooldownRemainingSeconds = 0;
  state.routeCooldownStarted = false;
  setElDisplay("workout-cooldown-banner", "none");
  state.routeTotalAscent = 0;
  kilojuliosAcumulados = 0;
  state.kilojoules = 0;

  setElText("workout-timer", "00:00:00");
  setElText("metrics-power", "0");
  setElText("metrics-kj", "0");
  setElText("metrics-hr", "0");
  setElText("metrics-cadence", "0");
  setElText("metrics-speed", "0.0");
  setElText("metrics-power-avg", "0 Ø");
  setElText("metrics-hr-avg", "0 Ø");
  setElText("metrics-speed-avg", "0.0 Ø");
  setElText("submetrics-distance", "0.00 km");
  setElText("submetrics-ascent", "0 m");
  setElText("submetrics-remaining", "--");
  setElText("submetrics-remaining-ascent", "--");
  setElDisplay("workout-autopause-label", "none");

  updateClock();
  if (state.clockInterval) clearInterval(state.clockInterval);
  state.clockInterval = setInterval(updateClock, 30000);

  sensorConnections.onStatusChanged("TRAINER", BleManager.connections.TRAINER.status);
  sensorConnections.onStatusChanged("HRM", BleManager.connections.HRM.status);
  sensorConnections.onStatusChanged("POWER", BleManager.connections.POWER.status);
  sensorConnections.onStatusChanged("CSC", BleManager.connections.CSC.status);
  sensorConnections.resetMetricQuality();

  if (BleManager.simulator.isActive) {
    setElDisplay("virtual-trainer-panel", "block");

    // Lógica para el slider de realismo en sesión
    const realismSliderSession = document.getElementById("realism-slider-session");
    const realismValueSession = document.getElementById("realism-value-session");

    if (realismSliderSession && realismValueSession) {
      realismSliderSession.value = Math.round((state.realismFactor || 1.0) * 100);
      realismValueSession.textContent = `${realismSliderSession.value}%`;

      realismSliderSession.oninput = (e) => {
        const value = e.target.value;
        realismValueSession.textContent = `${value}%`;
        state.realismFactor = parseFloat(value) / 100;
        saveStateToLocalStorage();
      };
    }

  } else {
    setElDisplay("virtual-trainer-panel", "none");
  }

  configureWorkoutHudForMode();
  applyWorkoutPanels();

  // Aplicar tamaño de fuente guardado
  const viewport = document.querySelector(".workout-viewport");
  if (viewport) {
    const savedScale = localStorage.getItem("rodilloint_fontSize");
    if (savedScale) {
      viewport.style.setProperty("--workout-text-multiplier", savedScale);
    }
  }

  const isRouteMode = state.currentMode === "ROUTE";
  const ghostBanner = document.getElementById("ghost-banner");
  if (ghostBanner) ghostBanner.classList.remove("visible");

  if (isRouteMode && state.routeWarmupEnabled) {
    state.routeWarmupActive = true;
    state.routeWarmupRemainingSeconds = state.routeWarmupDurationSeconds || 300;
    state.routeWarmupDistanceKm = 0;
    setElDisplay("workout-warmup-banner", "flex");
    setElText("warmup-timer-text", "05:00 restantes");
    showToast(t("workout.warmupActivated"), "info");
  } else {
    state.routeWarmupActive = false;
    state.routeWarmupRemainingSeconds = 0;
    state.routeWarmupDistanceKm = 0;
    setElDisplay("workout-warmup-banner", "none");
  }

  if (isRouteMode) {
    if (state.ghostEnabled && state.gpxFilename) {
      void routeLoader.loadGhostRiderSession();
    }
    initConfiguredMap();
    window.ChartsManager.initUpcomingChart("upcoming-chart-inner");

    // Mostrar footer de elevación y cargar gráfico si hay puntos
    if (state.routePoints.length > 0) {
      if (!state.routeTotalAscent) {
        state.routeTotalAscent = calculateTotalRouteAscent(state.routeElevations);
      }
      setElDisplay("hud-elevation-footer", "block");
      window.ChartsManager.initElevationChart(
        "elevation-chart",
        state.routeDistances,
        state.routeElevations,
      );
      // Inicializar el SVG de vista general con la traza completa
      routeOverview.init();
      updateRouteProgressHud();
    }

    setTimeout(() => {
      if (state.map) {
          if (typeof state.map.resize === 'function') {
              state.map.resize();
          } else if (typeof state.map.invalidateSize === 'function') {
              state.map.invalidateSize();
          }
      }
      // Botón para alternar modo mapa (Norte/Ruta)
      createOrientationToggleButton();

      if (state.routePoints.length > 0) {
          drawRouteOnMap();
          refreshUpcomingPreview(0);
          updateRouteProgressHud();
      }
    }, 150);
  }

  updatePauseButton(t("hudStart"));
}

// --- GPX ROUTE LOADER & PARSER ---
// --- LEAFLET MAPS ENGINE (movido a ui/mapEngine.js) ---






async function stopSessionFlow(options = {}) {
  recordHunter.stopSession();
  sessionController.cancelCountdown();
  setElDisplay("workout-warmup-banner", "none");
  setElDisplay("workout-cooldown-banner", "none");
  state.routeWarmupActive = false;
  state.routeCooldownActive = false;
  state.routeCooldownRemainingSeconds = 0;
  if (!state.isSessionActive) {
    remoteRoomPanel.disconnectRemoteRoom();
    setElDisplay("manual-mode-panel", "none");
    setElDisplay("workout-erg-panel", "none");
    setElDisplay("virtual-trainer-panel", "none");
    document.getElementById("ghost-banner")?.classList.remove("visible");
    navigateTo("dashboard");
    return;
  }

  if (!options.skipConfirm) {
    const confirmStop = await showConfirm(
      t("confirmFinishWorkout"),
    );
    if (!confirmStop) return;
  }

  BleManager.stopAutoReconnect();
  void releaseWorkoutWakeLock();
  sessionTimer.stop();

  state.isSessionActive = false;
  // Resetear resistencia del rodillo al finalizar para evitar que quede bloqueado
  state.currentSlope = 0;
  state.targetSlope = 0;
  state.realRouteSlope = 0;
  state.lastSlopeRampTime = Date.now();
  applyTrainerSlope(0);
  sensorConnections.stopMetricQualityMonitoring();
  // Detectar si la sesión actual es un test de rampa FTP (para estimar FTP al finalizar)
  const isRampFtpTest = state.currentMode === "ERG" && !!state.currentWorkout?.id?.startsWith("preset-ftp-ramp-test");
  let rampFtpEstimate = null;
  if (isRampFtpTest) {
    rampFtpEstimate = calculateRampTestFtpEstimate(state.currentWorkout, state.elapsedSeconds, state.currentUser?.ftp || 200);
  }
  if (state.currentMode === "ERG") {
    // Liberar el modo ERG del rodillo inmediatamente (evita la "espiral de la muerte")
    window.BleManager?.releaseErg?.();
    resetWorkoutEngine();
    updateWorkoutErgHud(null);
  }
  state.lastSavedSessionId = state.currentSessionId;
  state.summaryReturnScreen = "dashboard";

  // Calculate average telemetry fields
  const avgPower =
    state.powerHistory.length > 0
      ? Math.round(
          state.powerHistory.reduce((a, b) => a + b, 0) /
            state.powerHistory.length,
        )
      : 0;
  const maxPower =
    state.powerHistory.length > 0 ? Math.max(...state.powerHistory) : 0;
  const maxSpeed =
    state.speedHistory.length > 0
      ? Math.max(...state.speedHistory)
      : state.currentSpeed || 0;

  const avgHr =
    state.hrHistory.length > 0
      ? Math.round(
          state.hrHistory.reduce((a, b) => a + b, 0) / state.hrHistory.length,
        )
      : 0;
  const maxHr = state.hrHistory.length > 0 ? Math.max(...state.hrHistory) : 0;

  // Normalized Power, TSS, IF calculations
  const ftp = state.currentUser ? state.currentUser.ftp : 200;
  const np = Math.round(calculateNormalizedPower());
  const intensityFactor = calculateIntensityFactor(np, ftp);
  const tss = calculateTSS(state.elapsedSeconds, np, intensityFactor, ftp);

  // Distance / Speed averages
  const duration = document.getElementById("workout-timer").textContent;
  let finalDistance = state.totalDistance; // km

  try {
    setSessionSaveStatus("Guardando sesión...", "var(--accent-blue)");
    // Guardar los puntos pendientes en el búfer
    await flushTelemetryBuffer();

    // Use the live state.totalDistance as canonical finalDistance to keep HUD and summary consistent
    try {
      await DbManager.getSensorDataForSession(state.currentSessionId); // ensure telemetry flushed/accessible
    } catch (e) {
      console.warn('Failed to access telemetry for finalization:', e);
    }
    finalDistance = state.totalDistance;

    const currentSession = await DbManager.getSessionById(
      state.currentSessionId,
    );
    const endTime = Date.now();
    const totalDurationSeconds = currentSession
        ? Math.max(0, (endTime - currentSession.startTime) / 1000)
        : state.elapsedSeconds;
    const totalDuration = new Date(totalDurationSeconds * 1000)
        .toISOString()
        .substr(11, 8);

    const avgSpeed =
        finalDistance > 0 && state.elapsedSeconds > 0
        ? finalDistance / (state.elapsedSeconds / 3600.0)
        : 0.0;

    // Update DB Session headers
    if (currentSession) {
      await DbManager.updateSession({
        ...currentSession,
        endTime,
        totalDistance: finalDistance,
        totalAscent: state.totalAscent,
        activeDuration: state.elapsedSeconds,
        totalDuration: totalDurationSeconds,
        normalizedPower: np,
        tss,
        intensityFactor,
        calories: state.calories,
        kilojoules: Math.round(kilojuliosAcumulados),
        maxSpeed,
        maxHeartRate: maxHr,
        averageSpeed: avgSpeed,
        averagePower: avgPower,
        averageHeartRate: avgHr,
      });
    }
    let backupStatusMessage = t("sessionSavedOk");
    let backupStatusColor = "var(--accent-green)";
    if (state.autoBackupOnSessionEnd) {
      try {
        await exportAllData({ automatic: true });
        backupStatusMessage = t("sessionSavedBackupStarted");
      } catch (backupError) {
        console.error("No se pudo descargar el backup automático:", backupError);
        backupStatusMessage = t("sessionSavedBackupFailed");
        backupStatusColor = "var(--accent-orange)";
      }
    }
    setSessionSaveStatus(backupStatusMessage, backupStatusColor);

    // Sincronizar con Google Drive si hay cuenta conectada (silencioso)
    void autoPushIfConnected();

    // Si el usuario es LOCAL (sin Google Drive) y no tiene auto-backup a disco, comprobar sesiones sin respaldo
    if (!state.currentUser?.googleEmail && !state.autoBackupOnSessionEnd) {
      void (async () => {
        try {
          const userSessions = await DbManager.getAllSessions(state.currentUser?.id);
          const lastBackup = localStorage.getItem("rodilloint_last_backup");
          // Si acumula 3 o más sesiones y no hay backup reciente o nunca lo hubo
          if (userSessions.length >= 3 && !lastBackup) {
            setTimeout(async () => {
              const wantBackup = await showConfirm(
                "🛡️ SEGURIDAD DE DATOS: Llevas varias sesiones completadas en modo local y aún no tienes copia de seguridad en Google Drive ni en disco.\n\n¿Deseas descargar un backup en archivo .json ahora para no perder tu historial?",
                "Descargar Backup ahora",
                "primary"
              );
              if (wantBackup) {
                try {
                  await exportAllData({ automatic: false });
                  showToast(t("backup.downloadSuccess"), "success");
                } catch (e) {
                  console.error("Error al exportar backup:", e);
                }
              }
            }, 1200);
          }
        } catch (e) {
          console.warn("No se pudo comprobar sesiones para aviso de backup:", e);
        }
      })();
    }

    renderSummaryMetrics({
      duration,
      totalDuration,
      distance: finalDistance,
      np,
      tss,
      intensityFactor,
      calories: state.calories,
      kilojoules: Math.round(kilojuliosAcumulados),
      avgPower,
      maxPower,
      avgSpeed,
      maxSpeed,
      avgHr,
      maxHr,
      timeInPowerZones: state.timeInPowerZones,
      timeInHrZones: state.timeInHrZones,
      workoutAdherence: state.currentMode === "ERG" ? getWorkoutPowerAdherence(workoutPowerSamples) : null,
    });

    const remoteClient = remoteRoomPanel.getActiveClient();
    if (remoteClient) {
      try {
        await remoteClient.emit("SESSION_SUMMARY", {
          duration,
          distance: finalDistance,
          avgSpeed,
          maxSpeed,
          avgPower,
          maxPower,
          avgHr,
          maxHr,
          ascent: state.totalAscent,
          calories: state.calories,
          kilojoules: Math.round(kilojuliosAcumulados),
          np,
          tss,
        });
      } catch (remoteError) {
        console.warn(
          "La sesión se guardó, pero no se pudo enviar el resumen al mando remoto:",
          remoteError,
        );
      }
    }
    remoteRoomPanel.disconnectRemoteRoom();

    // Ocultar elementos de la UI del entrenamiento
    document
      .getElementById("hud-top-bar")
      ?.style.setProperty("display", "none");
    document
      .getElementById("hud-bottom-left")
      ?.style.setProperty("display", "none");
    document
      .getElementById("hud-bottom-right-group")
      ?.style.setProperty("display", "none");
    document
      .getElementById("manual-mode-panel")
      ?.style.setProperty("display", "none");
    document
      .getElementById("virtual-trainer-panel")
      ?.style.setProperty("display", "none");
    document
      .getElementById("elevation-chart-cursor")
      ?.style.setProperty("display", "none");
    document
      .getElementById("ghost-banner")
      ?.style.setProperty("display", "none");

    // Si la sesión fue un test de rampa FTP, proponer actualizar el FTP del perfil
    if (rampFtpEstimate) {
      try {
        const currentFtp = state.currentUser?.ftp || 200;
        const msg =
          `¡Test de Rampa completado!\n\n` +
          `Potencia máxima alcanzada (MAP): ${rampFtpEstimate.mapWatts} W\n` +
          `Tu FTP actual: ${currentFtp} W\n` +
          `🚀 Nuevo FTP estimado: ${rampFtpEstimate.estimatedFtp} W\n\n` +
          `¿Actualizar tu perfil con el nuevo FTP?`;
        const updateFtp = await showConfirm(msg, "Actualizar FTP", "primary");
        if (updateFtp && state.currentUser) {
          const updatedUser = { ...state.currentUser, ftp: rampFtpEstimate.estimatedFtp };
          await DbManager.updateUser(updatedUser);
          state.currentUser = updatedUser;
          saveStateToLocalStorage();
          if (window._loadDashboardHeader) window._loadDashboardHeader(state);
          showToast(t("toast.ftpUpdated", { ftp: rampFtpEstimate.estimatedFtp }), "success");
        } else {
          showToast(t("toast.ftpKept"), "info");
        }
      } catch (ftpError) {
        console.warn("No se pudo actualizar el FTP tras el ramp test:", ftpError);
      }
    }

    navigateTo("summary");
    renderSummaryRoute(
      currentSession || {
        routePoints: state.currentMode === "ROUTE" ? state.routePoints : null,
        routeDistances: state.currentMode === "ROUTE" ? state.routeDistances : null,
        routeElevations: state.currentMode === "ROUTE" ? state.routeElevations : null,
      },
      finalDistance,
    );
  } catch (e) {
    remoteRoomPanel.disconnectRemoteRoom();
    setSessionSaveStatus("Error al guardar la sesión", "var(--accent-red)");
    console.error("Failed to close session", e);
    navigateTo("dashboard");
  }
}

// --- GPX ROUTE SIMULATION UPDATES ---
function updateRouteSimulation(currentDistKm) {
  if (state.currentMode !== "ROUTE" || state.routePoints.length === 0) return;

  // Find closest point indexes along distances array
  let index = state.routeDistances.findIndex((d) => d >= currentDistKm);
  if (index === -1) index = state.routeDistances.length - 1;
  index = Math.max(0, Math.min(state.routePoints.length - 1, index));

  if (index !== state.currentRouteIndex) {
      const previousIndex = state.currentRouteIndex;
      state.currentRouteIndex = index;
      const point = state.routePoints[index];

      // 1. Mover Marcador/Posición
      // ... (código existente de posición)

      // 2. Actualizar el gráfico "Prox 500m" y el desnivel
      refreshUpcomingPreview(currentDistKm);

      // Suma todo el desnivel positivo recorrido entre el índice anterior y el nuevo
      let ascentAdded = 0;
      const lastElevationIndex = Math.min(index, state.routeElevations.length - 1);
      for (let i = Math.max(0, previousIndex); i < lastElevationIndex; i++) {
          const elevationDiffMeters = state.routeElevations[i + 1] - state.routeElevations[i];
          if (elevationDiffMeters > 0) ascentAdded += elevationDiffMeters;
      }
      if (ascentAdded > 0) {
          state.totalAscent += ascentAdded;
          setElText("submetrics-ascent", `${Math.round(state.totalAscent)} m`);
          updateRouteProgressHud();
      }
  }

  // 2. Sync elevation chart cursor (always for smooth movement)
  const totalDistKm =
    state.routeDistances[state.routeDistances.length - 1] || 0.1;
  window.ChartsManager.setElevationCursor(currentDistKm, totalDistKm);

    // Lógica para banner de alerta de distancia restante
    const remaining = (state.routeDistances[state.routeDistances.length - 1] - currentDistKm);
    const thresholds = [20, 10, 5, 4, 3, 2, 1];
    const trigger = thresholds.find(t => Math.abs(remaining - t) < 0.05);

    if (trigger && state.lastAlertedThreshold !== trigger) {
        state.lastAlertedThreshold = trigger;
        const banner = document.getElementById("route-alert-banner");
        if (banner) {
            banner.textContent = `¡Quedan ${trigger} km para el final!`;
            banner.style.display = "block";
            setTimeout(() => { banner.style.display = "none"; }, 3000);
        }
    }

    // Actualizar posición del usuario en el mapa según el motor
    const point = state.routePoints[state.currentRouteIndex];
    if (!point) return;
    if (state.map && typeof state.map.addSource === "function") {
        if (!isMapReady(state.map)) return;
        const posicionCiclistaActual = mapCamera.normalizeLngLat({
            lon: point.lon,
            lat: point.lat,
        });
        if (!posicionCiclistaActual) return;
        const puntoSiguienteData = state.routePoints[
            Math.min(state.currentRouteIndex + 5, state.routePoints.length - 1)
        ] || point;
        const posicionCiclistaSiguiente = mapCamera.normalizeLngLat({
            lon: puntoSiguienteData.lon,
            lat: puntoSiguienteData.lat,
        }) || posicionCiclistaActual;

        // Motor 3D (MapLibre)
        if (state.map && !state.map.getSource('user-location')) {
            state.map.addSource('user-location', {
                type: 'geojson',
                data: { type: 'Point', coordinates: posicionCiclistaActual },
            });
            state.map.addLayer({
                id: 'user-location',
                type: 'circle',
                source: 'user-location',
                paint: { 'circle-radius': 8, 'circle-color': '#4264fb', 'circle-stroke-width': 2, 'circle-stroke-color': '#ffffff' }
            });
        } else {
            state.map.getSource('user-location').setData({
                type: 'Point',
                coordinates: posicionCiclistaActual,
            });
        }
        if (state.map.getLayer("user-location")) {
            state.map.setLayoutProperty(
                "user-location",
                "visibility",
                "visible",
            );
        }
        // Seguimiento suave de cámara y rotación según rumbo
        const center = posicionCiclistaActual;
        const options = {
          center,
          pitch: 60,
          essential: true,
          zoom: state.map && typeof state.map.getZoom === "function" ? state.map.getZoom() : undefined,
        };

        if (state.mapViewMode === "3D_FPV") {
            logFpvDebug("Actualizando desde telemetría", {
                routeIndex: state.currentRouteIndex,
                position: posicionCiclistaActual,
                nextPosition: posicionCiclistaSiguiente,
            });
            mapCamera.updateFpvCamera(
                posicionCiclistaActual,
                posicionCiclistaSiguiente,
                state.isMapFollowingRoute,
            );
            if (!mapCamera.isAnimationFrameActive()) mapCamera.startFpvCameraLoop();
        } else if (state.isMapFollowingRoute) {
            // Calcular el rumbo (bearing) del movimiento actual
            const dx = posicionCiclistaSiguiente[0] - posicionCiclistaActual[0];
            const dy = posicionCiclistaSiguiente[1] - posicionCiclistaActual[1];
            const bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
            options.bearing = bearing;
        } else {
            // Resetear la orientación al Norte
            options.bearing = 0;
        }

        if (
            state.mapViewMode !== "3D_FPV" &&
            mapCamera.isValidLngLat(options.center) &&
            Number.isFinite(options.bearing)
        ) {
            try {
                state.map.flyTo(options);
            } catch (mapUpdateError) {
                console.error("Error controlado actualizando el mapa:", mapUpdateError);
            }
        }
    } else {
        // Motor 2D (Leaflet) - Actualizar marcador
        if (state.userMarker) {
            state.userMarker.setLatLng([point.lat, point.lon]);

            if (state.isMapFollowingRoute) {
                // Leaflet no tiene rotación nativa integrada de mapa de la misma manera que 3D,
                // pero podemos orientar el marcador o rotar el mapa si se usara un plugin.
                // Lo más estándar sin plugins pesados es ajustar la vista para seguir la dirección (Rumbo)
                // calculando un ángulo. Como mínimo, panteamos al marcador para mantenerlo centrado.
                state.map.panTo([point.lat, point.lon]);
            } else {
                // Modo Norte estándar (mantener centrado)
                state.map.panTo([point.lat, point.lon]);
            }
        }
    }
  }

window.togglePause = sessionController.togglePause;
window.stopSessionFlow = stopSessionFlow;

function refreshUpcomingPreview(currentDistKm = null) {
  const distKm =
    currentDistKm !== null
      ? currentDistKm
      : state.routeDistances[state.currentRouteIndex] || 0;

  const preview = routeSimulation.getUpcoming(500, distKm);
  if (!preview) return;

  const slope = preview.avgSlope;
  const upcomingSlopeLabel = document.getElementById("upcoming-slope-label");
  if (upcomingSlopeLabel) {
    upcomingSlopeLabel.textContent =
      `⛰️ ${slope >= 0 ? "+" : ""}${slope.toFixed(1)}%`;
  }

  window.ChartsManager.updateUpcomingChart(
    preview.distances,
    preview.elevations,
    slope,
  );
}

// --- GHOST RIDER GAP AND METRICS UPDATE ---


// --- HISTORY AND STATISTICS SCREENS --- (migrado a js/core/history.js)
// loadHistoryList, deleteHistorySession, openHistoricalSessionSummary,
// checkPendingSessions, downloadSpecificHistoryCsv, downloadSpecificHistoryFit,
// repeatRouteFromHistory, loadProgressStats, renderTrainingCalendar,
// changeTrainingCalendarMonth, selectTrainingCalendarDate, goToTrainingCalendarToday


window.changeFpvZoom = mapCamera.changeZoom;

// Puentes usados por las acciones configurables de los Zwift Click.
window.rotateMapView = (delta) => mapCamera.rotateView(delta);
window.cycleMapEngineFromZwift = () => {
  const btn = document.getElementById("btn-toggle-3d");
  if (btn && typeof window.toggleMapEngine === "function") {
    void window.toggleMapEngine(btn);
  }
};
window.toggleMapOrientation = () => {
  const btn = document.getElementById("btn-orient-toggle");
  if (btn) {
    // Reutiliza el manejador real (app.js o mapEngine.js) para no duplicar lógica.
    btn.click();
    return;
  }
  state.isMapFollowingRoute = !state.isMapFollowingRoute;
};

function adjustRadioVolume(delta) {
  const current = Number(audioPlayer.getState().volume) || 0;
  audioPlayer.setVolume(Math.max(0, Math.min(1, current + delta)));
}

window.radioTogglePlay = () => audioPlayer.togglePlay();
window.radioToggleMute = () => {
  const current = Number(audioPlayer.getState().volume) || 0;
  if (current > 0) {
    window.__remoteMutedPrevVolume = current;
    audioPlayer.setVolume(0);
  } else {
    const previous = Number(window.__remoteMutedPrevVolume);
    audioPlayer.setVolume(Number.isFinite(previous) && previous > 0 ? previous : 0.8);
  }
};
window.radioNext = () => audioPlayer.stepCurrent(1);
window.radioPrev = () => audioPlayer.stepCurrent(-1);
window.radioVolumeUp = () => adjustRadioVolume(0.05);
window.radioVolumeDown = () => adjustRadioVolume(-0.05);

window.addEventListener("keydown", (event) => {
  if (event.key === "+") {
    mapCamera.changeZoom(1);
  } else if (event.key === "-") {
    mapCamera.changeZoom(-1);
  }
});

