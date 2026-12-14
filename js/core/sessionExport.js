// js/core/sessionExport.js
// Exportación de la sesión actual (o última guardada) a GPX, FIT y CSV.

export function createSessionExportController({ state, t, showToast }) {
  async function handleSessionExport() {
    if (!state.currentSessionId && !state.lastSavedSessionId) return;
    const sId = state.lastSavedSessionId || state.currentSessionId;

    try {
      const session = await DbManager.getSessionById(sId);
      const data = await DbManager.getSensorDataForSession(sId);

      if (session && data.length > 0) {
        const uName = state.currentUser ? state.currentUser.name : "Usuario";
        if (!session.gpxPath) {
          showToast(t("toast.exportManualNoRoute"), "info");
          return;
        }
        if (!GpxManager.exportSession(session, data, uName)) {
          showToast(t("toast.exportNoValidRoute"), "warning");
        }
      } else {
        showToast(t("toast.exportNoTelemetryError"), "error");
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function handleSessionFitExport() {
    if (!state.currentSessionId && !state.lastSavedSessionId) return;
    const sessionId = state.lastSavedSessionId || state.currentSessionId;

    try {
      const session = await DbManager.getSessionById(sessionId);
      const data = await DbManager.getSensorDataForSession(sessionId);

      if (!session || data.length === 0) {
        showToast(t("toast.exportNoTelemetryError"), "error");
        return;
      }

      const userName = state.currentUser ? state.currentUser.name : "Usuario";
      if (!GpxManager.exportSessionFit(session, data, userName)) {
        showToast(t("toast.exportFitFailed"), "error");
      }
    } catch (error) {
      console.error("Error exportando FIT de la sesión:", error);
      showToast(t("toast.exportFitFailed"), "error");
    }
  }

  async function handleSessionCsvExport() {
    if (!state.currentSessionId && !state.lastSavedSessionId) return;
    const sessionId = state.lastSavedSessionId || state.currentSessionId;

    try {
      const session = await DbManager.getSessionById(sessionId);
      const data = await DbManager.getSensorDataForSession(sessionId);

      if (!session || data.length === 0) {
        showToast(t("toast.exportNoTelemetryError"), "error");
        return;
      }

      const userName = state.currentUser ? state.currentUser.name : "Usuario";
      if (!GpxManager.exportSessionCsv(session, data, userName)) {
        showToast(t("toast.exportCsvFailed"), "error");
      }
    } catch (error) {
      console.error("Error exportando CSV de la sesión:", error);
      showToast(t("toast.exportCsvFailed"), "error");
    }
  }

  // Puentes usados por las acciones de la UI.
  window.handleSessionExport = handleSessionExport;
  window.handleSessionFitExport = handleSessionFitExport;
  window.handleSessionCsvExport = handleSessionCsvExport;

  return { handleSessionExport, handleSessionFitExport, handleSessionCsvExport };
}
