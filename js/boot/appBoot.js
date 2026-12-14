// js/boot/appBoot.js
// Arranque de la SPA: navegación, subsistemas de UI, base de datos y telemetría.
// app.js se limita a cablear dependencias y disparar boot().

export function createAppBoot({
  state,
  isRemoteRoute,
  initializeRemoteController,
  loadStateFromLocalStorage,
  ui,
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
  markPowerReceived,
  markCadenceReceived,
  setNavigateTo,
  setTelemetry,
}) {
  function initNavigationAndUserView() {
    const navigationCallbacks = {
      "user-select": () => {
        const infoLine = document.getElementById("start-info-line");
        if (infoLine) infoLine.style.display = state.currentUser ? "none" : "block";
      },
      dashboard: () => {
        loadDashboardHeader(state);
        sensorConnections.syncDashboardSensorStatus();
        setTimeout(() => {
          if (typeof BleManager.autoReconnectSavedDevices === "function") {
            BleManager.autoReconnectSavedDevices();
          }
        }, 600);
      },
      workout: () => enterWorkoutScreen(),
      history: () => loadHistoryList(),
      stats: () => loadProgressStats(),
      connections: () => sensorConnections.syncBluetoothScreenStatus(),
      routes: () => renderRouteLibrary(),
      workouts: () => loadWorkoutsScreen(),
      help: () => refreshHelpStatus(),
    };

    const navigateTo = initNavigation(ui, state, navigationCallbacks);
    setNavigateTo(navigateTo);

    const initialInfoLine = document.getElementById("start-info-line");
    if (initialInfoLine) initialInfoLine.style.display = state.currentUser ? "none" : "block";
    initUserView({ navigateTo });

    return navigateTo;
  }

  // Exponer bridges para que los módulos core/ puedan acceder a funciones de app.js
  function exposeBridges(navigateTo) {
    window._navigateTo = navigateTo;
    window._renderSummaryMetrics = renderSummaryMetrics;
    window._renderSummaryRoute = renderSummaryRoute;
    window._loadDashboardHeader = loadDashboardHeader;
    window.updateRouteProgressHud = updateRouteProgressHud;
    window.refreshUpcomingPreview = refreshUpcomingPreview;
  }

  function initUiSubsystems(navigateTo) {
    cacheUiElements();
    bindEvents({
      handleAddUserSubmit,
      handleEditUserSubmit,
      handleImportUserSubmit,
      handleDeleteProfile,
      handleExportProfile,
      handleLogout,
      startModeFlow,
      navigateTo,
      triggerBleConnection: sensorConnections.triggerBleConnection,
      togglePause: sessionController.togglePause,
      stopSessionFlow,
      handleGpxUpload: routeLoader.handleGpxUpload,
      adjustManualSlope,
      adjustManualPower,
      setWorkoutFontScale,
      startSession: sessionController.startSession,
      changeVirtualGear,
      confirmSessionSafety: sessionController.confirmSessionSafety,
      saveUserRoute,
      setRouteLibraryFilter,
      populateSessionSavedRoutes,
      loadSavedRouteInSessionModal,
      changeTrainingCalendarMonth,
      selectTrainingCalendarDate,
      goToTrainingCalendarToday,
    });

    workoutEditor.bindEvents();
    loadWorkoutsScreen();
    initPrivacyConsent();
    initAudioSettings();
    initI18n();
    initLanguageSettings();
    initUserLanguageSelector();

    // Actualizar textos de la UI al cargar y al cambiar de idioma
    const translateDashboard = () => translateDashboardUi({ t, updateFullscreenButton });
    // Aplicar inmediatamente y suscribirse a cambios de idioma
    translateDashboard();
    subscribeLanguageChange(translateDashboard);

    // Persistir el idioma elegido dentro del perfil del usuario activo
    // (se incluye automáticamente en el backup/exportación de perfiles)
    subscribeLanguageChange((lang) => {
      if (!state.currentUser) return;
      state.currentUser = { ...state.currentUser, language: lang };
      DbManager.updateUser(state.currentUser).catch((err) =>
        console.warn("[i18n] No se pudo guardar el idioma en el perfil:", err)
      );
    });

    initGoogleSync();
    try { initZwiftClick(); } catch (e) { console.warn("ZwiftClick init failed:", e); }
    try { initZwiftClickConfig(); } catch (e) { console.warn("ZwiftClick config init failed:", e); }
    try { initVirtualGearControl(); } catch (e) { console.warn("Virtual gear control init failed:", e); }
  }

  async function initDatabaseAndStorage() {
    try {
      await DbManager.initDb();
      await recoverTelemetryBackup();
      await loadProfilesGrid();

      state.telemetryBackupInterval = setInterval(() => {
        if (state.isSessionActive && state.currentSessionId) {
          localStorage.setItem("rodilloint_active_session", JSON.stringify({
            sessionId: state.currentSessionId,
            lastUpdated: Date.now(),
            elapsedSeconds: state.elapsedSeconds,
            totalDistance: state.totalDistance
          }));
          if (typeof flushTelemetryBuffer === "function") flushTelemetryBuffer();
        }
      }, 15000);

      window.addEventListener("beforeunload", async () => {
        void releaseWorkoutWakeLock();
        if (state.telemetryBackupInterval) {
          clearInterval(state.telemetryBackupInterval);
          state.telemetryBackupInterval = null;
        }
        if (state.isSessionActive && typeof flushTelemetryBuffer === "function") {
          await flushTelemetryBuffer();
        }
      });

      const savedUserId = localStorage.getItem("rodilloint_userId");
      if (savedUserId) {
        const user = await DbManager.getUserById(savedUserId);
        if (user) selectUser(user);
      }
      // Debe ejecutarse después de resolver el perfil activo desde IndexedDB.
      await checkPendingSessions();
    } catch (e) {
      console.error("Failed to init IndexedDB", e);
      const container = document.getElementById("users-grid-container");
      if (container) {
        container.innerHTML = `
        <div class="glass-card" style="text-align:center;padding:30px;color:var(--accent-red);">
          No se pudieron cargar los perfiles guardados.
        </div>
      `;
      }
    }

    // Contador anónimo de visitas: sin perfil cuenta cada carga; con perfil, una vez por sesión.
    initVisitCounter({ hasUser: Boolean(state.currentUser) });

    // Expose state globally for easier debugging in DevTools console (solo en desarrollo)
    if (import.meta.env?.DEV) {
      try {
        window.state = state;
      } catch {
        // noop if running in restricted environment
      }
    }
  }

  function initTelemetry() {
    const telemetryHandlers = createTelemetryHandlers({
      state,
      setElText,
      sensorConnections,
      BleManager,
      recordHunter,
      resumeTimer: sessionController.resumeTimer,
      startCountdown: sessionController.startCountdown,
      startTimerInterval: sessionController.startTimerInterval,
      updatePauseButton,
      t,
      markPowerReceived,
      markCadenceReceived,
    });
    setTelemetry(telemetryHandlers);

    BleManager.setBleListener({
      onPowerReceived: telemetryHandlers.onPowerReceived,
      onHeartRateReceived: telemetryHandlers.onHeartRateReceived,
      onCadenceReceived: telemetryHandlers.onCadenceReceived,
      onSpeedReceived: telemetryHandlers.onSpeedReceived,
      onStatusChanged: sensorConnections.onStatusChanged,
    });
    sensorConnections.initSensorReconnectControls();
    sensorConnections.initBleDiagnostics();
    initHelpView();
  }

  async function boot() {
    console.log("RodilloInt SPA initializing...");

    if (isRemoteRoute()) {
      initializeRemoteController();
      return;
    }

    // Cargar estado guardado sin bloquear el arranque si existe un valor corrupto.
    try {
      loadStateFromLocalStorage();
    } catch (error) {
      console.error("No se pudo restaurar el estado guardado:", error);
      localStorage.removeItem("rodilloint_state");
    }

    const navigateTo = initNavigationAndUserView();
    exposeBridges(navigateTo);
    initUiSubsystems(navigateTo);
    await initDatabaseAndStorage();
    initTelemetry();
  }

  return { boot };
}
