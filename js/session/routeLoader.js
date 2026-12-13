// js/session/routeLoader.js
// Carga de rutas GPX/TCX y fantasma (ghost rider) de la mejor sesión previa.
// Extraído de app.js como fábrica con dependencias inyectadas.

import { t } from "../core/i18n.js";
import { showToast } from "../modules/toast.js";
import { sanitizeName } from "../utils/sanitize.js";
import { calculateTotalRouteAscent } from "../modules/routeOverview.js";
import { drawRouteOnMap } from "../ui/mapEngine.js";

export function createRouteLoader({
  state,
  initConfiguredMap,
  refreshUpcomingPreview,
  updateRouteProgressHud,
  showFullscreenRecovery,
}) {
async function handleGpxUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  state.fullscreenFilePickerActive = false;
  const shouldRecoverFullscreen = state.fullscreenPreference && !document.fullscreenElement;

  // Validación de extensión
  const fileName = file.name.toLowerCase();
  if (!fileName.endsWith(".gpx") && !fileName.endsWith(".tcx")) {
    showToast(t("toast.fileInvalidType"), "warning");
    return;
  }

  state.gpxFilename = file.name;
  state.routeName = sanitizeName(file.name.replace(/\.(gpx|tcx)$/i, ""), 120);
  state.routeLoadedFromHistory = false;
  const label = document.getElementById("gpx-filename-label");
  const btnPick = document.getElementById("btn-trigger-gpx-pick");

  if (label) label.textContent = `${file.name} (Procesando...)`;
  if (btnPick) {
    btnPick.disabled = true;
    btnPick.textContent = "Procesando...";
  }

  try {
    const text = await file.text();
    if (!text || text.trim().length === 0) throw new Error("Archivo vacío");

    const routeData = await GpxManager.parseRouteAsync(text);

    if (routeData) {
      state.originalRoute = {
        points: routeData.points,
        elevations: routeData.elevations,
        distances: routeData.distances,
        name: state.routeName,
      };
      state.routePoints = routeData.points;
      state.routeElevations = routeData.elevations;
      state.routeDistances = routeData.distances;
      state.currentRouteIndex = 0;
      state.routeTotalAscent = calculateTotalRouteAscent(state.routeElevations);
      state.routeSegmentOffsetKm = 0;
      state.routeOriginalTotalKm = null;

      initConfiguredMap();
      drawRouteOnMap();
      refreshUpcomingPreview(0);
      updateRouteProgressHud(state);

      setElDisplay("hud-elevation-footer", "block");
      window.ChartsManager.initElevationChart(
        "elevation-chart",
        state.routeDistances,
        state.routeElevations,
      );

      if (label) label.textContent = file.name;
      if (typeof window.updateRouteSegmentControls === "function") {
        window.updateRouteSegmentControls();
      }
      if (typeof window.updateRouteModalConfirmState === "function") {
        window.updateRouteModalConfirmState();
      }
      if (shouldRecoverFullscreen) showFullscreenRecovery();
    } else {
      throw new Error("No se encontraron puntos de ruta válidos.");
    }
  } catch (err) {
    console.error("Error al procesar el archivo GPX:", err);
    showToast(t("toast.fileInvalid"), "error");
    if (label) label.textContent = "Error al cargar archivo.";
  } finally {
    if (btnPick) {
      btnPick.disabled = false;
      btnPick.textContent = "Seleccionar Archivo GPX";
    }
  }
}

async function loadGhostRiderSession() {
  const ghostBanner = document.getElementById("ghost-banner");
  if (!state.currentUser || !state.ghostEnabled || !state.gpxFilename) {
    state.ghostPoints = [];
    ghostBanner?.classList.remove("visible");
    return;
  }
  try {
    const best = await DbManager.getBestSessionForRoute(
      state.currentUser.id,
      state.gpxFilename,
    );
    if (best) {
      state.ghostStartTime = best.startTime;
      state.ghostPoints = await DbManager.getSensorDataForSession(best.id);

      // Filter valid coordinates
      state.ghostPoints = state.ghostPoints.filter(
        (point) =>
          point.latitude !== null &&
          point.latitude !== undefined &&
          point.longitude !== null &&
          point.longitude !== undefined &&
          point.distance !== null &&
          point.distance !== undefined &&
          point.timestamp !== null &&
          point.timestamp !== undefined &&
          Number.isFinite(Number(point.latitude)) &&
          Number.isFinite(Number(point.longitude)) &&
          Number.isFinite(Number(point.distance)) &&
          Number.isFinite(Number(point.timestamp)),
      );

      // Filtrar puntos del ghost que estén muy lejos de los límites de la ruta
      // actual (evita dibujar el fantasma a 15-20 km por coordenadas corruptas
      // de una sesión antigua).
      if (state.routePoints && state.routePoints.length > 0) {
        const lats = state.routePoints.map((p) => Number(p.lat));
        const lons = state.routePoints.map((p) => Number(p.lon));
        const minLat = Math.min(...lats) - 0.05; // ~5 km de margen
        const maxLat = Math.max(...lats) + 0.05;
        const minLon = Math.min(...lons) - 0.05;
        const maxLon = Math.max(...lons) + 0.05;
        state.ghostPoints = state.ghostPoints.filter(
          (point) => {
            const la = Number(point.latitude);
            const lo = Number(point.longitude);
            return (
              la >= minLat &&
              la <= maxLat &&
              lo >= minLon &&
              lo <= maxLon
            );
          },
        );
      }

      if (state.ghostPoints.length > 0) {
        ghostBanner?.classList.add("visible");
        document.getElementById("ghost-time-gap").textContent = "-0:00";
        document.getElementById("ghost-time-gap").className =
          "ghost-value ahead";
        console.log(
          `Ghost Rider loaded from session: ${best.id}. Points count: ${state.ghostPoints.length}`,
        );
      }
    } else {
      state.ghostPoints = [];
      ghostBanner?.classList.remove("visible");
    }
  } catch (e) {
    state.ghostPoints = [];
    ghostBanner?.classList.remove("visible");
    console.error("Failed to load ghost session", e);
  }
}
  return {
    handleGpxUpload,
    loadGhostRiderSession,
  };
}
