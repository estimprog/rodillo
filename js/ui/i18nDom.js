// js/ui/i18nDom.js
// Traducción del DOM estático de la app (mapa de claves i18n por selector).
// Extraído de app.js para reducir el tamaño del monolito.

export function translateDashboardUi({ t, updateFullscreenButton }) {
    const textTargets = {
      "app-title": t("appTitle"),
      "modo-route": t("modeTitleRoute"),
      "modo-manual": t("modeTitleManual"),
      "modo-erg": t("modeTitleErg"),
      "modo-traditional": t("modeTitleTraditional"),
      "dashboard-stats-heading": t("dashboardStatsHeading"),
      "dashboard-training-heading": t("trainingHeading"),
      "btn-dashboard-sensors": t("sensors"),
      "btn-dashboard-settings": t("settingsBtn"),
      "btn-open-help": t("infoBtn"),
      "btn-open-info-start": t("infoBtn"),
      "btn-show-add-user": t("addUser"),
      "btn-show-import-user": t("importProfile"),
      "btn-trigger-import-backup": t("restoreBackup"),
      "btn-logout": t("logout"),
      "mode-route-start": t("startLabel"),
      "mode-manual-start": t("startLabel"),
      "mode-erg-start": t("chooseWorkoutLabel"),
      "mode-traditional-start": t("startLabel"),
      "btn-open-saved-routes": t("savedRoutesLabel"),
      "route-segment-title": t("segmentTitle"),
      "route-segment-hint": t("segmentDragHint"),
      "segment-full-label": t("segmentFullLabel"),
      "segment-elev-label": t("elevationLabel"),
      "btn-route-segment-reset": t("fullRouteBtn"),
      "route-warmup-title": t("warmupToggleTitle"),
      "route-warmup-desc": t("warmupToggleDesc"),
      "route-cooldown-title": t("cooldownToggleTitle"),
      "route-cooldown-desc": t("cooldownToggleDesc"),
      "start-info-line": t("startInfoLine"),
      "visit-counter-label": t("visitCounterVisits"),
      "mode-route-desc": t("modeRouteDesc"),
      "mode-manual-desc": t("modeManualDesc"),
      "mode-erg-desc": t("modeErgDesc"),
      "mode-traditional-desc": t("modeTraditionalDesc"),
      "shortcut-history-label": t("shortcutHistory"),
      "shortcut-progress-label": t("shortcutProgress"),
      "routes-heading": t("routesHeading"),
      "routes-intro": t("routesIntro"),
      "routes-filter-label": t("filterShow"),
      "route-filter-all": t("routeFilterAll"),
      "route-filter-app": t("routeFilterApp"),
      "route-filter-user": t("routeFilterUser"),
      "btn-add-saved-route": t("addSavedRoute"),
      "workouts-heading": t("workoutsHeading"),
      "workouts-intro": t("workoutsIntro"),
      "workouts-filter-label": t("filterShow"),
      "workout-filter-all": t("workoutFilterAll"),
      "workout-filter-presets": t("workoutFilterPresets"),
      "workout-filter-user": t("workoutFilterUser"),
      "btn-import-workout": t("importWorkout"),
      "btn-create-workout": t("createWorkout"),
      "help-heading": t("helpHeading"),
      "btn-routes-back": t("backBtn"),
      "btn-workouts-back": t("backBtn"),
      "btn-help-back": t("backBtn"),
      "btn-history-back-top": t("backBtn"),
      "history-heading": t("historyHeading"),
      "settings-title": t("settingsTitle"),
      "btn-close-settings": t("closeBtn"),
      "setting-language-label": t("languageLabel"),
      "setting-language-desc": t("languageDesc"),
      "setting-audio-label": t("radioLabel"),
      "setting-audio-desc": t("radioDesc"),
      "setting-pinganillo-label": t("pinganilloLabel"),
      "setting-voice-label": t("voiceLabel"),
      "btn-save-settings": t("saveChanges"),
      "btn-settings-help": t("infoBtn"),
      "btn-settings-privacy": t("privacyBtn"),
      "backup-advanced-summary": t("backupAdvanced"),
      "btn-backup-profiles": t("backupProfilesBtn"),
      "btn-backup-history": t("backupHistoryBtn"),
      "btn-backup-csv": t("backupCsvBtn"),
      "btn-backup-session": t("backupSessionBtn"),
      "summary-heading": t("summaryHeading"),
      "summary-intro": t("summaryIntro"),
      "summary-zones-heading": t("summaryZonesHeading"),
      "summary-hr-zones-heading": t("summaryHrZonesHeading"),
      "btn-export-gpx": t("exportGpx"),
      "btn-export-csv": t("exportCsv"),
      "btn-export-fit": t("exportFit"),
      "btn-summary-close": t("backBtn"),
      "summary-altitude-heading": t("summaryAltitudeProfile"),
      "summary-track-heading": t("summaryRouteTrack"),
      "summary-download-heading": t("summaryDownloadData"),
      "summary-download-desc": t("summaryDownloadDesc"),
      "btn-summary-backup": t("downloadFullBackup"),
      "summary-route-note": t("summaryRouteNote"),
    };
    for (const [id, text] of Object.entries(textTargets)) {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    }
    // Modales de perfil: labels por atributo "for" (se repiten en varios modales)
    const profileFields = {
      "new-user-name": t("fieldName"),
      "edit-user-name": t("fieldName"),
      "new-user-weight": t("fieldWeight"),
      "edit-user-weight": t("fieldWeight"),
      "new-user-ftp": t("fieldFtpLong"),
      "edit-user-ftp": t("fieldFtp"),
      "new-user-maxhr": t("fieldMaxHr"),
      "edit-user-maxhr": t("fieldMaxHr"),
      "new-user-restinghr": t("fieldRestingHr"),
      "edit-user-restinghr": t("fieldRestingHr"),
      "new-user-age": t("fieldAge"),
      "edit-user-age": t("fieldAge"),
      "new-user-height": t("fieldHeight"),
      "edit-user-height": t("fieldHeight"),
      "import-json-data": t("importJsonLabel"),
    };
    for (const [forAttr, text] of Object.entries(profileFields)) {
      const label = document.querySelector(`label[for="${forAttr}"]`);
      if (label) label.textContent = text;
    }
    const profileButtons = {
      "new-user-avatar-remove": t("removeBtn"),
      "edit-user-avatar-remove": t("removePhotoBtn"),
      "btn-submit-import-user": t("importProfile"),
      "btn-link-google-profile": t("linkGoogle"),
      "btn-unlink-google-profile": t("unlinkGoogle"),
      "btn-delete-profile": t("deleteBtn"),
      "btn-export-profile": t("exportBtn"),
    };
    for (const [id, text] of Object.entries(profileButtons)) {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    }
    const profileTitles = [
      ["#modal-add-user h3", t("createCyclistProfile")],
      ["#modal-import-user h3", t("importCyclistProfile")],
      ["#modal-edit-user h3", t("profileSettings")],
      ["#modal-add-user .avatar-btn-upload", t("chooseAvatar")],
      ["#modal-edit-user .avatar-btn-upload", t("changeAvatar")],
      ["#modal-add-user .avatar-help-text", t("avatarHelp")],
      ["#modal-edit-user .avatar-help-text", t("avatarHelp")],
      ["#form-add-user button[type='submit']", t("createProfileBtn")],
      ["#form-edit-user button[type='submit']", t("saveBtn")],
    ];
    for (const [selector, text] of profileTitles) {
      const el = document.querySelector(selector);
      if (el) el.textContent = text;
    }
    // Editor de entrenamientos (labels que envuelven inputs: se cambia solo el nodo de texto)
    const setWrappingLabel = (inputId, text) => {
      const input = document.getElementById(inputId);
      const label = input?.closest("label");
      if (label && label.childNodes[0]) label.childNodes[0].nodeValue = text + " ";
    };
    setWrappingLabel("workout-editor-name", t("fieldName"));
    setWrappingLabel("workout-editor-description", t("fieldDescription"));
    setWrappingLabel("workout-editor-unit", t("powerUnitLabel"));
    const placeholderTargets = {
      "workout-editor-name": t("weNamePlaceholder"),
      "workout-editor-description": t("weDescPlaceholder"),
    };
    for (const [id, placeholder] of Object.entries(placeholderTargets)) {
      const el = document.getElementById(id);
      if (el) el.placeholder = placeholder;
    }
    const editorSelectors = [
      ["btn-add-workout-step", t("addBlockBtn")],
      ["btn-add-workout-repeat", t("addRepeatBtn")],
      ["btn-cancel-workout-editor", t("cancelBtn")],
      ["btn-save-created-workout", t("saveWorkoutBtn")],
    ];
    for (const [id, text] of editorSelectors) {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    }
    const editorQueries = [
      ["#workout-editor h4", t("weBlocks")],
      ["#workout-editor .workout-editor-header p", t("weSubtitle")],
      ["#workout-editor .workout-editor-preview-heading strong", t("weProfile")],
      ["#workout-editor-unit option[value='watts']", t("wattsOption")],
    ];
    for (const [selector, text] of editorQueries) {
      const el = document.querySelector(selector);
      if (el) el.textContent = text;
    }
    // Pantalla de conexiones Bluetooth
    const connectionTargets = {
      "connections-heading": t("connectionsHeading"),
      "connections-intro": t("connectionsIntro"),
      "virtual-mode-title": t("virtualModeTitle"),
      "virtual-mode-desc": t("virtualModeDesc"),
      "btn-connections-back": t("backShort"),
      "btn-connections-continue": t("continueSession"),
    };
    for (const [id, text] of Object.entries(connectionTargets)) {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    }
    const sensorNames = {
      "#sensor-TRAINER .sensor-name": t("sensorTrainer"),
      "#sensor-HRM .sensor-name": t("sensorHrm"),
      "#sensor-POWER .sensor-name": t("sensorPower"),
      "#sensor-CSC .sensor-name": t("sensorCsc"),
      "#sensor-ZWIFT-LEFT .sensor-name": t("sensorZwiftLeft"),
      "#sensor-ZWIFT-RIGHT .sensor-name": t("sensorZwiftRight"),
    };
    for (const [selector, text] of Object.entries(sensorNames)) {
      const el = document.querySelector(selector);
      if (el) el.textContent = text;
    }
    const diagSummary = document.querySelector("#ble-diagnostics summary");
    if (diagSummary) diagSummary.textContent = t("bleDiagTitle");
    const diagTerms = [
      t("bleBrowser"),
      t("bleSecureConn"),
      t("bleWebBt"),
      t("blePermission"),
      t("bleSensors"),
      t("bleLastError"),
    ];
    document.querySelectorAll("#ble-diagnostics dt").forEach((el, i) => {
      if (diagTerms[i]) el.textContent = diagTerms[i];
    });
    // Modal de configuración del Zwift Click
    const zwiftQueries = [
      ["#modal-zwift-click h3", t("zwiftModalTitle")],
      ["#modal-zwift-click .modal-header p", t("zwiftModalDesc")],
      ["#btn-close-zwift-click", t("closeBtn")],
      ["#modal-zwift-click .zwift-click-tab[data-side='LEFT']", t("leftTab")],
      ["#modal-zwift-click .zwift-click-tab[data-side='RIGHT']", t("rightTab")],
      ["#modal-zwift-click .zwift-click-panel[data-side='LEFT'] .zwift-click-title", t("leftRemoteTitle")],
      ["#modal-zwift-click .zwift-click-panel[data-side='RIGHT'] .zwift-click-title", t("rightRemoteTitle")],
      ["#btn-zwift-restore-LEFT", t("restoreThisRemote")],
      ["#btn-zwift-restore-RIGHT", t("restoreThisRemote")],
      ["#btn-zwift-restore-all", t("restoreBothRemotes")],
      ["#modal-zwift-click .modal-footer span", t("zwiftFooterHint")],
    ];
    for (const [selector, text] of zwiftQueries) {
      const el = document.querySelector(selector);
      if (el) el.textContent = text;
    }
    const pressLabels = [t("shortPress"), t("longPress"), t("shortPress"), t("longPress")];
    document.querySelectorAll("#modal-zwift-click .zwift-click-press-label").forEach((el, i) => {
      if (pressLabels[i]) el.textContent = pressLabels[i];
    });
    // Botón del Rodillo Virtual (conserva el estado activo/inactivo)
    const simBtn = document.getElementById("btn-toggle-sim");
    if (simBtn) {
      const isActive = simBtn.className.includes("btn-danger");
      simBtn.textContent = isActive ? t("deactivateVirtualRoller") : t("activateVirtualRoller");
    }
    // Modal de configuración de sesión de ruta
    const routeModalQueries = [
      ["#route-modal .route-modal-title", t("configureNewSession")],
      ["#route-load-title", t("loadRouteFromDevice")],
      ["#route-saved-title", t("orChooseSavedRoute")],
      ["#route-hardness-title", t("hardnessAdjust")],
      ["#btn-trigger-gpx-pick", t("selectGpxFile")],
      ["#route-modal label[for='realism-slider']", t("realismFactorLabel")],
      ["#route-modal label[for='route-segment-start']", t("kmStartLabel")],
      ["#route-modal label[for='route-segment-end']", t("kmEndLabel")],
      ["#btn-modal-cancel", t("cancelBtn")],
      ["#btn-modal-confirm", t("startSessionBtn")],
    ];
    for (const [selector, text] of routeModalQueries) {
      const el = document.querySelector(selector);
      if (el) el.textContent = text;
    }
    // El nombre de archivo solo se traduce si no hay archivo elegido
    const gpxLabel = document.getElementById("gpx-filename-label");
    if (gpxLabel) {
      const current = (gpxLabel.textContent || "").trim();
      const noFileTexts = [
        "Ningún archivo seleccionado.",
        "No file selected.",
        "Aucun fichier sélectionné.",
        "Nenhum arquivo selecionado.",
      ];
      if (noFileTexts.includes(current)) gpxLabel.textContent = t("noFileSelected");
    }
    // Saludo, nota de Zwift, diagnóstico BLE y footer
    const miscTargets = {
      "dashboard-greeting": t("greetingHello"),
      "btn-copy-ble-diag": t("copyReport"),
      "footer-apps-link": t("footerApps"),
    };
    for (const [id, text] of Object.entries(miscTargets)) {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    }
    const showAllDevicesSpan = document.querySelector("#ble-diagnostics .ble-diag-toggle span");
    if (showAllDevicesSpan) showAllDevicesSpan.textContent = t("showAllDevices");
    // Explorador de radio/podcasts: textos estáticos
    const audioExplorerTargets = {
      "audio-explorer-fav-filter": t("audioFavOnly"),
      "audio-explorer-search-btn": t("audioSearchBtn"),
    };
    for (const [id, text] of Object.entries(audioExplorerTargets)) {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    }
    const audioSearchInput = document.getElementById("audio-explorer-search-input");
    if (audioSearchInput) {
      audioSearchInput.placeholder = t("audioSearchPlaceholder");
      audioSearchInput.setAttribute("aria-label", t("audioSearchAria"));
    }
    const audioExplorerTitle = document.getElementById("audio-explorer-title");
    if (audioExplorerTitle) audioExplorerTitle.textContent = t("hudExploreRadio");
    const audioWidgetBtn = document.getElementById("audio-widget-explorer");
    if (audioWidgetBtn) audioWidgetBtn.setAttribute("aria-label", t("hudExploreRadio"));
    // Estados iniciales de los mandos Zwift (solo si aún muestran el texto por defecto)
    const defaultStatusTexts = ["Desconectado", "Disconnected", "Déconnecté"];
    for (const id of ["status-label-ZWIFT-LEFT", "status-label-ZWIFT-RIGHT", "status-label-ZWIFT-CLICK"]) {
      const el = document.getElementById(id);
      if (el && defaultStatusTexts.includes((el.textContent || "").trim())) {
        el.textContent = t("disconnectedStatus");
      }
    }
    // Botones "Conectar" iniciales de las tarjetas de sensores (sin pisar estados conectados)
    const defaultConnectTexts = ["Conectar", "Connect", "Connecter"];
    document.querySelectorAll("#screen-connections [id^='btn-connect-']").forEach((btn) => {
      if (defaultConnectTexts.includes((btn.textContent || "").trim())) {
        btn.textContent = t("connectBtn");
      }
    });
    // La nota de los mandos conserva negrita y salto de línea
    const zwiftNote = document.getElementById("zwift-note");
    if (zwiftNote) zwiftNote.innerHTML = t("zwiftNoteHtml");
    // HUD de entrenamiento: claves estables por texto (sin tocar contenedores)
    const workoutRoot = document.getElementById("screen-workout");
    if (workoutRoot) {
      const hudTargets = [
        ["VISTA GENERAL", "hudOverview"],
        ["PROGRESO RUTA", "hudRouteProgress"],
        ["Recorrido", "hudDistance"],
        ["Restante", "hudRemaining"],
        ["Km Real", "hudRealKm"],
        ["Desnivel +", "hudElevation"],
        ["MANDO MÓVIL", "hudRemoteTitle"],
        ["PERFIL ALTITUD RUTA", "hudAltitudeProfile"],
        ["RODILLO", "hudRoller"],
        ["RUTA REAL", "hudRealRoute"],
        ["Más datos de la sesión", "hudMoreData"],
        ["PERFIL DEL ENTRENAMIENTO", "hudTrainingProfile"],
        ["Calentamiento", "hudWarmup"],
        ["Restante bloque", "hudBlockRemaining"],
        ["Potencia Objetivo", "hudTargetPower"],
        ["Tu potencia", "hudYourPower"],
        ["Esperando potenciómetro", "hudWaitingPower"],
        ["Siguiente Bloque", "hudNextBlock"],
        ["Ajuste de Intensidad", "hudIntensity"],
        ["🎛️ Consola del Rodillo Virtual", "hudVirtualConsole"],
        ["Pedaleo Virtual: Potencia", "hudVirtualPower"],
        ["Pedaleo Virtual: Cadencia", "hudVirtualCadence"],
        ["Ritmo Cardíaco Ficticio", "hudFakeHr"],
        ["Explorar emisoras y podcasts", "hudExploreRadio"],
        ["Subir Marcha", "hudGearUp"],
        ["Bajar Marcha", "hudGearDown"],
        ["Sesión finalizada", "sessionFinished"],
        ["Tiempo", "hudTime"],
        ["Distancia", "hudSummaryDistance"],
        ["Velocidad media", "hudAvgSpeed"],
        ["Velocidad máxima", "hudMaxSpeed"],
        ["Potencia media", "hudAvgPower"],
        ["Potencia máxima", "hudMaxPower"],
        ["Pulso medio", "hudAvgHr"],
        ["Pulso máximo", "hudMaxHr"],
        ["Desnivel", "hudElevationTotal"],
        ["Calorías", "hudCalories"],
        ["Prox 500m", "hudNext500"],
        ["Faltan", "hudToGo"],
        ["⏹ Finalizar", "hudFinishBtn"],
        ["− Marcha", "gearMinus"],
        ["+ Marcha", "gearPlus"],
      ];
      const hudCandidates = [...workoutRoot.querySelectorAll("span, label, h3, h4, h5, summary, button")];
      const hudNorm = (node) => (node.textContent || "").replace(/\s+/g, " ").trim();
      for (const [source, key] of hudTargets) {
        const el =
          hudCandidates.find((node) => node.dataset.i18nKey === key) ||
          hudCandidates.find((node) => hudNorm(node) === source) ||
          hudCandidates.find((node) => hudNorm(node).startsWith(source));
        if (el) {
          el.dataset.i18nKey = key;
          el.textContent = t(key);
        }
      }
    }
    // Títulos y leyenda de la línea de tiempo (divs y spans con hijos)
    const timelineTitles = [
      ["#screen-workout .workout-next-title", t("hudNextBlock")],
      ["#screen-workout .workout-bias-title", t("hudIntensity")],
    ];
    for (const [selector, text] of timelineTitles) {
      const el = document.querySelector(selector);
      if (el) el.textContent = text;
    }
    const timelineLegend = document.querySelector("#screen-workout .workout-timeline-legend");
    if (timelineLegend) {
      timelineLegend.setAttribute("aria-label", t("chartLegendAria"));
      timelineLegend.querySelectorAll(":scope > span").forEach((span, i) => {
        const textNode = [...span.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim());
        if (textNode) textNode.nodeValue = i === 0 ? t("hudTarget") : t("hudRealPower");
      });
    }
    // Etiquetas del reloj y títulos de los botones de marcha
    document.querySelectorAll("#screen-workout .clock-label").forEach((el) => {
      const cur = (el.textContent || "").trim();
      if (!el.dataset.i18nKey) {
        if (cur === "HORA") el.dataset.i18nKey = "hudClockHour";
        else if (cur === "SESIÓN") el.dataset.i18nKey = "hudSessionLabel";
      }
      if (el.dataset.i18nKey) el.textContent = t(el.dataset.i18nKey);
    });
    const gearDownBtn = document.getElementById("btn-gear-down");
    if (gearDownBtn) gearDownBtn.title = t("hudGearDown");
    const gearUpBtn = document.getElementById("btn-gear-up");
    if (gearUpBtn) gearUpBtn.title = t("hudGearUp");
    // Ventana de Ajustes: labels con atributo "for"
    const settingsFieldLabels = {
      "setting-map-orientation": t("mapOrientationLabel"),
      "setting-workout-layout": t("workoutLayoutLabel"),
      "setting-start-on-movement": t("startOnMovement"),
      "setting-session-safety-notice": t("safetyNoticeLabel"),
      "setting-ghost-enabled": t("ghostLabel"),
      "setting-virtual-gears-enabled": t("virtualGearsLabel"),
      "setting-initial-virtual-gear": t("initialGearLabel"),
      "setting-virtual-chainring": t("chainringLabel"),
      "setting-virtual-cog": t("cogLabel"),
      "setting-virtual-slope-min": t("slopeMinLabel"),
      "setting-virtual-slope-max": t("slopeMaxLabel"),
      "setting-descent-sim-threshold": t("descentThresholdLabel"),
    };
    for (const [forAttr, text] of Object.entries(settingsFieldLabels)) {
      const label = document.querySelector(`#modal-settings label[for="${forAttr}"]`);
      if (label) label.textContent = text;
    }
    // Labels sin "for" que preceden a su control
    const setPrevLabel = (inputId, text) => {
      const input = document.getElementById(inputId);
      const label = input?.previousElementSibling;
      if (label && label.tagName === "LABEL") label.textContent = text;
    };
    setPrevLabel("setting-map-type", t("mapDefaultLabel"));
    setPrevLabel("setting-font-scale", t("hudFontLabel"));
    setPrevLabel("btn-group-smoothing", t("smoothingLabel"));
    setPrevLabel("setting-power-zones", t("zonesLabel"));
    setPrevLabel("setting-hr-zones", t("hrZonesLabel"));
    setPrevLabel("setting-countdown-duration", t("countdownLabel"));
    // Label del factor de realismo (contiene el valor en un span)
    const realismLabelEl = document.getElementById("setting-realism")?.previousElementSibling;
    if (realismLabelEl && realismLabelEl.childNodes[0]) {
      realismLabelEl.childNodes[0].nodeValue = t("realismLabel") + " (";
    }
    // Opciones de los selects de Ajustes
    const settingsOptions = [
      ["#setting-map-orientation option[value='NORTE']", t("mapNorth")],
      ["#setting-map-orientation option[value='RUTA']", t("mapRoute")],
      ["#setting-workout-layout option[value='auto']", t("layoutAuto")],
      ["#setting-workout-layout option[value='horizontal-1']", t("layoutH1")],
      ["#setting-workout-layout option[value='horizontal-2']", t("layoutH2")],
      ["#setting-workout-layout option[value='vertical-1']", t("layoutV1")],
      ["#setting-workout-layout option[value='vertical-2']", t("layoutV2")],
    ];
    for (const [selector, text] of settingsOptions) {
      const el = document.querySelector(selector);
      if (el) el.textContent = text;
    }
    // Nota de referencia del Zwift Cog
    const cogRef = [...document.querySelectorAll("#modal-settings small")].find(
      (el) =>
        el.dataset.i18nKey === "cogReference" ||
        (el.textContent || "").trim().startsWith("Referencia real")
    );
    if (cogRef) {
      cogRef.dataset.i18nKey = "cogReference";
      cogRef.textContent = t("cogReference");
    }
    // Avisos de compatibilidad (Conexiones)
    const warningQueries = [
      ["#bluetooth-support-warning h3", t("webbleWarningTitle")],
      ["#bluetooth-support-warning p", t("webbleWarningText")],
      ["#ios-webble-warning p", t("iosWarningText")],
      ["#ios-webble-warning a", t("downloadBluefy")],
    ];
    for (const [selector, text] of warningQueries) {
      const el = document.querySelector(selector);
      if (el) el.textContent = text;
    }
    // Modal de privacidad y aviso de seguridad antes de la sesión
    const privacyQueries = [
      ["#modal-privacy .privacy-content h3:nth-of-type(1)", t("privacyStoredDataTitle")],
      ["#modal-privacy .privacy-content h3:nth-of-type(2)", t("privacyExternalTitle")],
      ["#modal-privacy .privacy-content h3:nth-of-type(3)", t("privacyUsageTitle")],
      ["#modal-privacy .privacy-content h3:nth-of-type(4)", t("privacyTermsTitle")],
      ["label[for='privacy-analytics-consent'] span", t("privacyAnalyticsLabel")],
      ["label[for='privacy-ads-consent'] span", t("privacyAdsLabel")],
      ["#btn-privacy-reject", t("privacyRejectAll")],
      ["#btn-privacy-save", t("privacySaveChoice")],
      ["#btn-privacy-accept", t("privacyAcceptAll")],
      ["#modal-session-safety .privacy-eyebrow", t("safetyEyebrow")],
      ["#session-safety-title", t("safetyTitle")],
      ["label[for='session-safety-acknowledgement'] span", t("safetyAck")],
      ["label[for='session-safety-skip-future'] span", t("safetySkip")],
      ["#btn-session-safety-confirm", t("safetyContinue")],
      ["#btn-session-safety-cancel", t("cancelBtn")],
    ];
    for (const [selector, text] of privacyQueries) {
      const el = document.querySelector(selector);
      if (el) el.textContent = text;
    }
    // Párrafos del modal de privacidad y del aviso de seguridad
    const paragraphTargets = [
      ["#modal-privacy .privacy-content p:nth-of-type(1)", t("privacyIntro")],
      ["#modal-privacy .privacy-content p:nth-of-type(2)", t("privacyStoredDataBody")],
      ["#modal-privacy .privacy-content p:nth-of-type(3)", t("privacyUsageBody")],
      ["#modal-session-safety .privacy-content p:nth-of-type(1)", t("safetyBody1")],
      ["#modal-session-safety .privacy-content p:nth-of-type(2)", t("safetyBody2")],
    ];
    for (const [selector, text] of paragraphTargets) {
      const el = document.querySelector(selector);
      if (el) el.textContent = text;
    }
    const privacyExt = [t("privacyExt1"), t("privacyExt2"), t("privacyExt3"), t("privacyExt4")];
    document.querySelectorAll("#modal-privacy .privacy-content ul li").forEach((el, i) => {
      if (privacyExt[i]) el.textContent = privacyExt[i];
    });
    const safetyList = [t("safetyLi1"), t("safetyLi2"), t("safetyLi3")];
    document.querySelectorAll("#modal-session-safety .privacy-content ul li").forEach((el, i) => {
      if (safetyList[i]) el.textContent = safetyList[i];
    });
    // Párrafos con enlaces: se usa innerHTML con traducciones estáticas propias
    const htmlTargets = [
      ["#modal-privacy .privacy-content p:nth-of-type(4)", t("privacyTermsBody")],
      ["#modal-privacy .privacy-content p:nth-of-type(5)", t("privacyFootnote")],
      ["#modal-session-safety .privacy-content p:nth-of-type(3)", t("safetyFootnote")],
    ];
    for (const [selector, html] of htmlTargets) {
      const el = document.querySelector(selector);
      if (el) el.innerHTML = html;
    }
    // Modal de configuración de marchas virtuales
    const vgQueries = [
      ["#modal-virtual-gear-setup .privacy-eyebrow", t("vgEyebrow")],
      ["#virtual-gear-setup-title", t("vgTitle")],
      ["#modal-virtual-gear-setup .privacy-content > p:nth-of-type(1)", t("vgBody")],
      ["#vg-setup-error", t("vgError")],
      ["#btn-vg-setup-cancel", t("cancelBtn")],
      ["#btn-vg-setup-confirm", t("safetyContinue")],
    ];
    for (const [selector, text] of vgQueries) {
      const el = document.querySelector(selector);
      if (el) el.textContent = text;
    }
    const vgList = [t("vgLi1"), t("vgLi2"), t("vgLi3")];
    document.querySelectorAll("#modal-virtual-gear-setup .privacy-content ul li").forEach((el, i) => {
      if (vgList[i]) el.textContent = vgList[i];
    });
    const vgLabels = [
      ["vg-setup-chainring", t("vgChainringLabel")],
      ["vg-setup-cog", t("vgCogLabel")],
    ];
    for (const [id, text] of vgLabels) {
      const input = document.getElementById(id);
      const label = input?.closest("label");
      if (label && label.childNodes[0]) label.childNodes[0].nodeValue = text + " ";
    }
    const vgPlaceholders = [
      ["vg-setup-chainring", t("vgChainringPlaceholder")],
      ["vg-setup-cog", t("vgCogPlaceholder")],
    ];
    for (const [id, placeholder] of vgPlaceholders) {
      const el = document.getElementById(id);
      if (el) el.placeholder = placeholder;
    }
    // Ayuda: cabecera, intro, TOC y barra de herramientas
    const helpChrome = {
      "help-intro": t("helpIntro"),
      "help-meta": t("helpMeta"),
      "btn-help-check": t("helpCheckAgain"),
      "btn-help-open-diagnostics": t("helpOpenDiag"),
      "btn-help-expand-all": t("helpExpandAll"),
      "btn-help-collapse-all": t("helpCollapseAll"),
    };
    for (const [id, text] of Object.entries(helpChrome)) {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    }
    const helpStatusSub = document.querySelector(".help-status-subtitle");
    if (helpStatusSub) helpStatusSub.textContent = t("helpStatusSubtitle");
    const helpTocLabel = document.querySelector(".help-toc-label");
    if (helpTocLabel) helpTocLabel.textContent = t("helpTocLabel");
    const helpTocLinks = {
      "#help-requisitos": t("helpTocReqs"),
      "#help-primeros-pasos": t("helpTocStart"),
      "#help-sensores": t("helpTocSensors"),
      "#help-modos": t("helpTocModes"),
      "#help-sesion": t("helpTocSession"),
      "#help-datos": t("helpTocData"),
      "#help-problemas": t("helpTocProblems"),
      "#help-novedades": t("helpTocNews"),
    };
    for (const [href, text] of Object.entries(helpTocLinks)) {
      const el = document.querySelector(`.help-toc a[href='${href}']`);
      if (el) el.textContent = text;
    }
    const helpDtTerms = [t("bleBrowser"), t("bleSecureConn"), t("bleWebBt")];
    document.querySelectorAll("#screen-help .help-status-list dt").forEach((el, i) => {
      if (helpDtTerms[i]) el.textContent = helpDtTerms[i];
    });
    // Ayuda: headings y summaries con clave i18n estable en data-i18n-key
    const helpRoot = document.getElementById("screen-help");
    if (helpRoot) {
      const helpTargets = [
        ["Comprueba tu navegador", "helpCheckBrowser"],
        ["✅ Qué es y qué necesitas", "helpWhatIs"],
        ["🚀 Primeros pasos", "helpGettingStarted"],
        ["📡 Sensores y mandos", "helpSensors"],
        ["🚴 Modos y marchas", "helpModes"],
        ["🎧 Durante la sesión", "helpDuringSession"],
        ["💾 Datos, historial y copias", "helpData"],
        ["🛠️ Si algo no funciona", "helpTroubleshooting"],
        ["✨ Novedades de esta versión", "helpChangelog"],
        ["RodilloInt registra velocidad", "helpWhatIsBody"],
        ["Compatibilidad con Bluetooth", "helpBtCompat"],
        ["* En Linux, Web Bluetooth", "helpLinuxNote"],
        ["HTTPS es obligatorio para los sensores", "helpHttpsNote"],
        ["Requisitos y conexión a Internet", "helpReqs"],
        ["Navegador compatible y actualizado", "helpReq1"],
        ["Bluetooth activado y permisos concedidos", "helpReq2"],
        ["Internet solo para mapas", "helpReq3"],
        ["No hace falta cuenta", "helpReq4"],
        ["Puedes instalarla como app", "helpReq5"],
        ["Abre la app con HTTPS", "helpStep1"],
        ["Crea o selecciona un perfil", "helpStep2"],
        ["Entra en Sensores", "helpStep3"],
        ["Elige un modo de entrenamiento", "helpStep4"],
        ["Ajusta cuenta atrás", "helpStep5"],
        ["Inicia la sesión y mantén la pestaña abierta", "helpStep6"],
        ["Al terminar, revisa el resumen", "helpStep7"],
        ["Consejo:", "helpStartTip"],
        ["Sensores compatibles", "helpSensorCompat"],
        ["Sensor", "helpSensorColSensor"],
        ["Estándar", "helpSensorColStd"],
        ["Qué aporta", "helpSensorColWhat"],
        ["Rodillo controlable", "sensorTrainer"],
        ["Pulsómetro", "sensorHrm"],
        ["Potenciómetro", "sensorPower"],
        ["Velocidad / cadencia", "sensorCsc"],
        ["Resistencia, potencia, cadencia y velocidad", "helpSensorTrainerWhat"],
        ["Pulso en tiempo real", "helpSensorHrmWhat"],
        ["Potencia y cadencia", "helpSensorPowerWhat"],
        ["Velocidad y cadencia", "helpSensorCscWhat"],
        ["Consejos de conexión", "helpSensorTips"],
        ["Conecta los sensores de uno en uno", "helpSensorTip1"],
        ["Acepta los permisos del navegador", "helpSensorTip2"],
        ["Despierta el sensor", "helpSensorTip3"],
        ["Cierra Zwift u otras apps", "helpSensorTip4"],
        ["El contorno naranja de un indicador", "helpSensorTip5"],
        ["En Bluefy/WebBLE se muestran todos", "helpSensorTip6"],
        ["Si el rodillo no aparece:", "helpRollerNotFound"],
        ["Nueva sesión (ruta)", "helpModeRouteTitle"],
        ["Carga un GPX/TCX o elige una ruta guardada", "helpModeRouteBody"],
        ["Sesión manual", "helpModeManualTitle"],
        ["Entrena sin ruta y ajusta la pendiente", "helpModeManualBody"],
        ["Entrenamiento ERG", "helpModeErgTitle"],
        ["Sigue bloques estructurados por potencia", "helpModeErgBody"],
        ["Rodillo tradicional", "helpModeTradTitle"],
        ["Registra los sensores externos sin controlar", "helpModeTradBody"],
        ["Rodillo Virtual", "helpModeVirtualTitle"],
        ["Simula la sesión sin sensores físicos", "helpModeVirtualBody"],
        ["Marchas virtuales", "helpGears"],
        ["Hay 22 marchas", "helpGearsBody"],
        ["En simulación de ruta, la marcha modifica", "helpGear1"],
        ["En ERG manda la potencia objetivo", "helpGear2"],
        ["Cambia de marcha con los botones", "helpGear3"],
        ["Los desarrollos van del 30x38", "helpGear4"],
        ["Pantalla y datos", "helpHudData"],
        ["La ficha Progreso Ruta muestra", "helpHud1"],
        ["Puedes pausar, reanudar, finalizar", "helpHud2"],
        ["La distancia y la velocidad media se calculan", "helpHud3"],
        ["Los indicadores superiores muestran conexión", "helpHud4"],
        ["Puedes cambiar el diseño (horizontal/vertical", "helpHud5"],
        ["En navegadores compatibles se mantiene la pantalla activa", "helpHud6"],
        ["Pinganillo (guía por voz)", "helpPingTitle"],
        ["El Pinganillo usa la voz del navegador", "helpPingBody"],
        ["Actívalo o desactívalo en", "helpPing1"],
        ["Durante la sesión, el botón", "helpPing2"],
        ["Las voces disponibles dependen", "helpPing3"],
        ["Cazador de récords", "helpRecordsTitle"],
        ["La app detecta tus mejores potencias", "helpRecordsBody"],
        ["Radio y podcasts", "helpRadioTitle"],
        ["Durante la sesión tienes un reproductor flotante", "helpRadioBody"],
        ["Mando remoto (móvil)", "helpRemoteTitle"],
        ["Abre el mando con el botón", "helpRemoteBody"],
        ["Ambos dispositivos deben abrir la misma URL", "helpRemote1"],
        ["La sala usa un token", "helpRemote2"],
        ["Mantén abierta la pestaña de la sesión", "helpRemote3"],
        ["Seguridad:", "helpSafety"],
        ["Entrenamientos ERG", "helpErgWorkouts"],
        ["Puedes usar entrenamientos predefinidos", "helpErg1"],
        ["El editor permite añadir bloques", "helpErg2"],
        ["Los personalizados se pueden editar", "helpErg3"],
        ["Durante la sesión puedes ajustar el", "helpErg4"],
        ["El resumen muestra la adherencia", "helpErg5"],
        ["Métricas del resumen", "helpMetrics"],
        ["NP:", "helpMetricNp"],
        ["TSS:", "helpMetricTss"],
        ["IF:", "helpMetricIf"],
        ["kJ:", "helpMetricKj"],
        ["Dónde se guardan los datos", "helpWhereTitle"],
        ["Perfiles, sesiones, telemetría", "helpWhereBody"],
        ["Historial, progreso y calendario", "helpHistoryTitle"],
        ["En el Historial puedes consultar", "helpHistory1"],
        ["Progreso muestra la evolución", "helpHistory2"],
        ["El calendario muestra las sesiones", "helpHistory3"],
        ["En Rutas guardadas puedes añadir", "helpHistory4"],
        ["Exportaciones", "helpExportsTitle"],
        ["GPX:", "helpExportGpx"],
        ["CSV:", "helpExportCsv"],
        ["FIT:", "helpExportFit"],
        ["También puedes exportar una sesión concreta", "helpExportMore"],
        ["Backups y recuperación", "helpBackupTitle"],
        ["El backup completo (JSON) incluye", "helpBackupBody"],
        ["Los backups no están cifrados", "helpBackup1"],
        ["Al restaurar, los registros con el mismo", "helpBackup2"],
        ["Antes de restaurar se ofrece descargar", "helpBackup3"],
        ["No aparece Web Bluetooth", "helpProbBtTitle"],
        ["Comprueba que la URL empieza por", "helpProbBt1"],
        ["Usa Chrome/Edge en Android", "helpProbBt2"],
        ["Revisa los permisos de Bluetooth", "helpProbBt3"],
        ["Si estás en Safari de iOS", "helpProbBt4"],
        ["No aparece el rodillo", "helpProbRollerTitle"],
        ["Activa “Mostrar todos los dispositivos” en el diagnóstico.", "helpProbRoller1"],
        ["Pedalea unos segundos para despertarlo.", "helpProbRoller2"],
        ["Cierra Zwift u otra app que lo tenga conectado.", "helpProbRoller3"],
        ["Apaga y enciende el Bluetooth", "helpProbRoller4"],
        ["Conecta pero no responde", "helpProbNoRespTitle"],
        ["Comprueba la batería del sensor", "helpProbNoResp1"],
        ["Si es un Zwift Click v2, ábrelo una vez", "helpProbNoResp2"],
        ["Si el indicador está naranja", "helpProbNoResp3"],
        ["Desconecta y vuelve a conectar el sensor.", "helpProbNoResp4"],
        ["El mando remoto no responde", "helpProbRemoteTitle"],
        ["Comprueba que ambos dispositivos tienen Internet", "helpProbRemote1"],
        ["Mantén abierta la pestaña de la sesión.", "helpProbRemote2"],
        ["Pulsa ↻ para reconectar.", "helpProbRemote3"],
        ["Si sigue igual, abre una sala nueva", "helpProbRemote4"],
        ["Se sale de pantalla completa", "helpProbFsTitle"],
        ["El navegador puede pedir reactivarla", "helpProbFs1"],
        ["Vuelve a pulsar el botón de pantalla completa.", "helpProbFs2"],
        ["Evita cambiar de pestaña", "helpProbFs3"],
        ["Sesión incompleta", "helpProbIncompleteTitle"],
        ["Al volver a abrir la app se ofrece", "helpProbIncomplete1"],
        ["Si no la necesitas, puedes descartarla.", "helpProbIncomplete2"],
        ["Mapas o radio no cargan", "helpProbMapTitle"],
        ["Necesitan conexión a Internet.", "helpProbMap1"],
        ["Comprueba que el navegador no bloquea", "helpProbMap2"],
        ["La sesión y los sensores pueden seguir", "helpProbMap3"],
        ["Han desaparecido datos", "helpProbDataTitle"],
        ["Abre la app en el mismo navegador", "helpProbData1"],
        ["No borres los datos del sitio", "helpProbData2"],
        ["Restaura el último backup completo.", "helpProbData3"],
        ["¿Sigue sin funcionar?", "helpProbStill"],
        ["Privacidad y datos", "helpPrivacyTitle"],
        ["La analítica es opcional", "helpPrivacyBody"],
        ["🔒 Ver privacidad y preferencias", "helpPrivacyBtn"],
        ["Política de privacidad", "helpPrivacyPolicy"],
        ["Consultas de privacidad:", "helpPrivacyContact"],
        ["Diagnóstico Bluetooth con estado", "helpNews1"],
        ["iPhone/iPad: aviso específico", "helpNews2"],
        ["Mandos Zwift Click v2: mapeo", "helpNews3"],
        ["22 marchas virtuales", "helpNews4"],
        ["Exportación FIT, calendario", "helpNews5"],
        ["PWA: instalación como app", "helpNews6"],
        ["Cambiar de cuenta Google a usuario local", "helpSwitchTitle"],
        ["Haz un backup", "helpSwitch1"],
        ["Pulsa “Eliminar datos Drive”", "helpSwitch2"],
        ["Vuelve a abrir la app:", "helpSwitch3"],
        ["Si quieres recuperar los datos", "helpSwitch4"],
        ["Si eliminas los datos de Drive sin backup", "helpSwitchWarning"],
      ];
      const candidates = [
        ...helpRoot.querySelectorAll("h2, h3, h4, h5, summary, p, li, td, th, .help-callout"),
      ];
      const normalize = (node) => (node.textContent || "").replace(/\s+/g, " ").trim();
      for (const [source, key] of helpTargets) {
        const el =
          candidates.find((node) => node.dataset.i18nKey === key) ||
          candidates.find((node) => normalize(node) === source) ||
          candidates.find((node) => normalize(node).startsWith(source));
        if (el) {
          el.dataset.i18nKey = key;
          el.textContent = t(key);
        }
      }
    }
    // Tarjetas de métricas del resumen (mismo orden que en el HTML)
    const summaryTitles = [
      t("sumActivityTime"),
      t("sumTotalTime"),
      t("sumDistance"),
      t("sumNP"),
      t("sumTss"),
      t("sumIF"),
      t("sumCalories"),
      t("sumWork"),
      t("sumPowerAvgMax"),
      t("sumErgAdherence"),
      t("sumSpeedAvgMax"),
      t("sumHrAvgMax"),
    ];
    document.querySelectorAll("#screen-summary .summary-num-title").forEach((el, i) => {
      if (summaryTitles[i]) el.textContent = summaryTitles[i];
    });
    // Pantallas de Historial y Progreso (textos estáticos del HTML)
    const setText = (selector, key) => {
      const el = document.querySelector(selector);
      if (el) el.textContent = t(key);
    };
    setText("#screen-history .page-heading-row + p", "historyIntro");
    setText("#history-empty-placeholder", "historyEmpty");
    setText("#btn-history-back", "backToHome");
    setText("#screen-stats .page-heading-row h2", "statsHeading");
    setText("#screen-stats .page-heading-row + p", "statsIntro");
    setText("#btn-stats-back-top", "backBtn");
    setText("#training-calendar-heading", "calendarTitle");
    setText("#training-calendar-heading + p", "calendarDesc");
    setText("#btn-calendar-today", "calendarToday");
    setText("#btn-stats-back", "backToHome");
    const monthHeading = document.querySelector("#training-month-summary")?.closest("article")?.querySelector("h4");
    if (monthHeading) monthHeading.textContent = t("monthSummaryHeading");
    const statsLabels = [
      "statsLabelSessions",
      "statsLabelDistance",
      "statsLabelTime",
      "statsLabelAvgSpeed",
      "statsLabelAscent",
      "statsLabelAvgPower",
      "statsLabelMaxPowerYear",
      "statsLabelMaxPower",
    ];
    document.querySelectorAll("#screen-stats .glass-card > span").forEach((el, i) => {
      if (statsLabels[i]) el.textContent = t(statsLabels[i]);
    });
    const statsBottomCard = document.getElementById("stats-performance-card");
    if (statsBottomCard) {
      const bottomTitle = statsBottomCard.querySelector("h3");
      const bottomBody = statsBottomCard.querySelector("p");
      if (bottomTitle) bottomTitle.textContent = t("performanceProgressHeading");
      if (bottomBody) bottomBody.textContent = t("performanceProgressBody");
    }
    const prevMonthBtn = document.getElementById("btn-calendar-previous");
    if (prevMonthBtn) prevMonthBtn.setAttribute("aria-label", t("calendarPreviousAria"));
    const nextMonthBtn = document.getElementById("btn-calendar-next");
    if (nextMonthBtn) nextMonthBtn.setAttribute("aria-label", t("calendarNextAria"));
    const calendarGrid = document.getElementById("training-calendar-grid");
    if (calendarGrid) calendarGrid.setAttribute("aria-label", t("calendarGridAria"));

    // El botón de pantalla completa tiene texto dinámico según el estado
    updateFullscreenButton();
}
