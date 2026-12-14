// js/ui/routeProgressHud.js
// HUD de progreso de ruta: distancia restante, desnivel pendiente y tramo real.
// Versión canónica (antes duplicada en app.js, workoutHud.js y uiHelpers.js).
import { setElText } from "../modules/ui.js";
import { state } from "../modules/state.js";
import { calculateTotalRouteAscent } from "../modules/routeOverview.js";

export function updateRouteProgressHud() {
  if (!state.routeDistances || state.routeDistances.length === 0) return;

  const totalKm = state.routeDistances[state.routeDistances.length - 1];
  const routeDist = state.routeWarmupActive
    ? 0
    : Math.max(0, state.totalDistance - (state.routeWarmupDistanceKm || 0));
  const remainingKm = Math.max(0, totalKm - routeDist);
  setElText("submetrics-remaining", `${remainingKm.toFixed(2)} km`);

  if (!state.routeTotalAscent) {
    state.routeTotalAscent = calculateTotalRouteAscent(state.routeElevations);
  }
  const remainingAscent = Math.max(
    0,
    state.routeTotalAscent - state.totalAscent,
  );
  setElText("submetrics-remaining-ascent", `${Math.round(remainingAscent)} m+`);

  // Punto real en ruta (si es un tramo recortado o reanudado)
  const isSegment = Boolean(
    (state.routeSegmentOffsetKm && state.routeSegmentOffsetKm > 0.05) ||
    (state.routeOriginalTotalKm && state.routeOriginalTotalKm > totalKm + 0.1)
  );

  const realKmRow = document.getElementById("hud-progress-real-km-row");
  const realKmPoint = document.getElementById("metrics-route-real-point");

  if (isSegment && state.routeOriginalTotalKm) {
    const currentRealKm = (state.routeSegmentOffsetKm || 0) + routeDist;
    const realText = `Km ${currentRealKm.toFixed(1)} / ${state.routeOriginalTotalKm.toFixed(1)}`;

    if (realKmRow) realKmRow.style.display = "flex";
    setElText("submetrics-real-km", realText);

    if (realKmPoint) {
      realKmPoint.style.display = "block";
      realKmPoint.textContent = `📍 ${realText}`;
    }
  } else {
    if (realKmRow) realKmRow.style.display = "none";
    if (realKmPoint) realKmPoint.style.display = "none";
  }
}
