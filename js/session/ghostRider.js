// js/session/ghostRider.js
// Fantasma (ghost) de una sesión previa: marcador en el mapa y diferencia de tiempo.
import L from "leaflet";
import { distanceBetweenCoordsKm } from "../utils/geo.js";

export function createGhostRiderController({ state, mapCamera, isMapReady }) {
  function updateGhostProgress() {
    if (
      !state.ghostPoints ||
      state.ghostPoints.length === 0 ||
      !state.isSessionActive ||
      state.isPaused
    )
      return;

    const currentElapsedMillis = state.elapsedSeconds * 1000;
    const currentDist = state.totalDistance;

    // Find closest point by distance in ghost rider list
    let closest = state.ghostPoints[0];
    let minDist = Math.abs(closest.distance - currentDist);

    for (let i = 1; i < state.ghostPoints.length; i++) {
      const d = Math.abs(state.ghostPoints[i].distance - currentDist);
      if (d < minDist) {
        minDist = d;
        closest = state.ghostPoints[i];
      }
    }

    if (closest && closest.latitude !== null && closest.longitude !== null) {
      // No pintar el fantasma si está demasiado lejos de la posición actual
      // del usuario (coordenadas corruptas de una sesión antigua).
      const currentPoint = state.routePoints?.[state.currentRouteIndex];
      if (currentPoint) {
        const distKm = distanceBetweenCoordsKm(
          Number(currentPoint.lat),
          Number(currentPoint.lon),
          Number(closest.latitude),
          Number(closest.longitude),
        );
        if (!Number.isFinite(distKm) || distKm > 2) {
          // Ocultar capa del fantasma si estaba pintada
          if (state.map && typeof state.map.getSource === "function") {
            const src = state.map.getSource("ghost-location");
            if (src) {
              try {
                state.map.getLayer("ghost-location")?.setVisibility("none");
              } catch {}
            }
          } else if (state.ghostMarker) {
            try { state.ghostMarker.setLatLng([0, 0]); } catch {}
          }
          return;
        }
      }

      // Draw/Move ghost marker
      if (state.map) {
        if (typeof state.map.addSource === "function") {
          if (!isMapReady(state.map)) {
            return;
          }
          const ghostCoordinates = [Number(closest.longitude), Number(closest.latitude)];
          if (!mapCamera.isValidLngLat(ghostCoordinates)) return;

          const ghostData = {
            type: "Feature",
            geometry: { type: "Point", coordinates: ghostCoordinates },
            properties: {},
          };
          if (!state.map.getSource("ghost-location")) {
            state.map.addSource("ghost-location", {
              type: "geojson",
              data: ghostData,
            });
            state.map.addLayer({
              id: "ghost-location",
              type: "circle",
              source: "ghost-location",
              paint: {
                "circle-radius": 7,
                "circle-color": "#39ff88",
                "circle-stroke-width": 2,
                "circle-stroke-color": "#123d28",
              },
            });
          } else {
            state.map.getSource("ghost-location").setData(ghostData);
          }
        } else if (!state.ghostMarker) {
          // Create green neon icon or marker for rival ghost in Leaflet.
          const ghostIcon = L.divIcon({
            className: "custom-ghost-marker",
            html: '<div class="ghost-marker-core"></div>',
            iconSize: [12, 12],
          });
          state.ghostMarker = L.marker([closest.latitude, closest.longitude], {
            icon: ghostIcon,
          }).addTo(state.map);
        } else {
          state.ghostMarker.setLatLng([closest.latitude, closest.longitude]);
        }
      }

      // Compute Time Gap
      const ghostElapsedMillis = closest.timestamp - state.ghostStartTime;
      const gapSeconds = Math.round(
        (ghostElapsedMillis - currentElapsedMillis) / 1000,
      );

      state.ghostTimeGap = gapSeconds;

      const prefix = gapSeconds >= 0 ? "-" : "+"; // (-) means user is ahead, (+) means behind
      const absSeconds = Math.abs(gapSeconds);
      const m = Math.floor(absSeconds / 60);
      const s = absSeconds % 60;

      const formatted = `${prefix}${m}:${String(s).padStart(2, "0")}`;
      const valueLabel = document.getElementById("ghost-time-gap");
      valueLabel.textContent = formatted;

      if (gapSeconds >= 0) {
        valueLabel.className = "ghost-value ahead";
      } else {
        valueLabel.className = "ghost-value behind";
      }
    }
  }

  return { updateGhostProgress };
}
