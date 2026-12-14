// js/ui/mapViewController.js
// Motor de mapa (Leaflet 2D / MapLibre 3D): inicialización, cambio de motor y orientación.
import mapLibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import {
  positionMapNavigationControls,
  initLeafletMap,
  drawRouteOnMap,
} from "./mapEngine.js";

const MAP_VIEW_MODES = ["2D", "3D_AEREO", "3D_FPV"];

// MapLibre GL se carga de forma diferida (lazy) solo cuando el usuario
// cambia al motor de mapa 3D, para no bloquear la carga inicial.
async function ensureMapLibre() {
  if (globalThis.maplibregl) return globalThis.maplibregl;
  const mod = await import("maplibre-gl");
  const lib = mod?.default || mod;
  globalThis.maplibregl = lib;
  try {
    await import("maplibre-gl/dist/maplibre-gl.css");
  } catch (e) {
    console.warn("[MapLibre] No se pudo cargar el CSS de forma diferida:", e);
  }
  if (typeof lib?.setWorkerUrl === "function") {
    lib.setWorkerUrl(mapLibreWorkerUrl);
  }
  return lib;
}

export function createMapViewController({
  state,
  t,
  showToast,
  saveStateToLocalStorage,
  logFpvDebug,
  getMapCamera,
}) {
  const MAPTILER_API_KEY = import.meta.env.VITE_MAPTILER_API_KEY || "";
  let mapReadyInstance = null;

  function getMapSdk() {
    return (
      [globalThis.maptilersdk, globalThis.maplibregl].find(
        (sdk) => sdk?.Map && sdk?.MercatorCoordinate,
      ) || null
    );
  }

  function isMapReady(map) {
    return Boolean(
      map &&
        (map === mapReadyInstance ||
          typeof map.isStyleLoaded !== "function" ||
          map.isStyleLoaded()),
    );
  }

  function initConfiguredMap() {
      const configuredMode = MAP_VIEW_MODES.includes(state.mapViewMode)
          ? state.mapViewMode
          : state.mapType === "leaflet"
              ? "2D"
              : "3D_AEREO";
      const toggleButton = document.getElementById("btn-toggle-3d");

      if (state.map) {
          state.map.remove();
          state.map = null;
      }
      mapReadyInstance = null;

      if (configuredMode === "2D") {
          state.mapViewMode = "2D";
          state.mapType = "leaflet";
          initLeafletMap();
          drawRouteOnMap();
          createOrientationToggleButton();
          return;
      }

      if (!toggleButton || typeof window.toggleMapEngine !== "function") {
          console.error("No se pudo inicializar el mapa 3D: falta el control del motor.");
          return;
      }

      // Reutilizar el flujo probado del botón garantiza el mismo mapa al arrancar
      // desde Ajustes y al cambiarlo manualmente durante la sesión.
      state.mapViewMode = "2D";
      state.mapType = "leaflet";
      window.toggleMapEngine(toggleButton);

      if (configuredMode === "3D_FPV") {
          window.toggleMapEngine(toggleButton);
      }
  }

  function createOrientationToggleButton() {
      console.log("Configurando funcionalidad del botón de orientación...");
      const btn = document.getElementById("btn-orient-toggle");
      if (!btn) {
          console.warn("No se encontró el botón btn-orient-toggle en el DOM.");
          return;
      }

      // Inicializar texto según estado actual
      btn.textContent = state.isMapFollowingRoute ? t("hudRouteArrow") : t("hudNorthArrow");

      // Solo añadimos el evento de clic y la actualización del estado
      btn.onclick = () => {
          state.isMapFollowingRoute = !state.isMapFollowingRoute;
          btn.textContent = state.isMapFollowingRoute ? t("hudRouteArrow") : t("hudNorthArrow");
      };
  }

  async function toggleMapEngine(btn) {
      const mapCamera = getMapCamera();
      console.log("¡Clic recibido en toggleMapEngine!");
      mapCamera.stopFpvCameraLoop();
      const container = document.getElementById("workout-map");
      const currentMode = state.mapViewMode || (state.mapType === "leaflet" ? "2D" : "3D_AEREO");
      const nextMode = MAP_VIEW_MODES[(MAP_VIEW_MODES.indexOf(currentMode) + 1) % MAP_VIEW_MODES.length];
      state.mapViewMode = nextMode;
      state.mapType = nextMode === "2D" ? "leaflet" : "maplibre";
      if (nextMode === "3D_FPV") {
          state.isMapFollowingRoute = true;
      }
      saveStateToLocalStorage();

      if (nextMode === "2D") {
          console.log("Cambiando a motor Leaflet 2D...");
          if (state.map) {
              state.map.remove();
              state.map = null;
          }
          mapReadyInstance = null;
          container.className = "workout-map-fullscreen";
          container.style.height = "100%";
          container.style.width = "100%";

          btn.textContent = mapCamera.getMapViewLabel(nextMode);
          initLeafletMap();
          drawRouteOnMap();

          // Re-configurar botón de orientación para 2D Leaflet
          createOrientationToggleButton();
      }
      else {
          console.log(`Cambiando a motor MapLibre ${nextMode}...`);
          if (!MAPTILER_API_KEY) {
              showToast(t("toast.map3dNotConfigured"), "warning");
              return;
          }

          if (state.map) {
              state.map.remove();
              state.map = null;
          }
          mapReadyInstance = null;
          btn.textContent = mapCamera.getMapViewLabel(nextMode);

          container.className = "workout-map-fullscreen";
          container.style.height = "100%";
          container.style.width = "100%";

          try {
              await ensureMapLibre();
              const mapSdk = getMapSdk();
              if (!mapSdk?.Map) {
                  throw new Error("El SDK 3D no está disponible.");
              }

              state.map = new mapSdk.Map({
                  container: 'workout-map',
                  style: `https://api.maptiler.com/maps/streets-v2/style.json?key=${MAPTILER_API_KEY}`,
                  center: state.routePoints.length > 0 ? [state.routePoints[0].lon, state.routePoints[0].lat] : [-1.9297, 43.3178],
                  zoom: 14,
                  pitch: nextMode === "3D_FPV" ? 82 : 60,
                  maxPitch: 85,
                  antialias: true
              });
              const mapInstance = state.map;

              // Añadir controles de navegación (Zoom y Brújula)
              state.map.addControl(new mapSdk.NavigationControl({
                  showCompass: true,
                  showZoom: true
              }), 'top-right');

              state.map.on("load", () => {
                  if (state.map !== mapInstance) return;
                  mapReadyInstance = mapInstance;
                  console.log(`Mapa ${nextMode} cargado correctamente.`);
                  logFpvDebug("Mapa cargado", {
                      mode: nextMode,
                      routePoints: state.routePoints.length,
                      currentRouteIndex: state.currentRouteIndex,
                      hasFreeCamera:
                          typeof state.map.getFreeCameraOptions === "function" &&
                          typeof state.map.setFreeCameraOptions === "function",
                      sdk: getMapSdk()?.version || "desconocido",
                  });
                  if (typeof state.map.setFog === "function") {
                      state.map.setFog({
                          range: [0.5, 10],
                          color: "#ffffff",
                          "horizon-blend": 0.1,
                      });
                  }
                  state.map.setMaxPitch(85);
                  if (nextMode === "3D_FPV") state.map.setPitch(85);
                  if (nextMode === "3D_FPV" && !state.map.getSource("terrain")) {
                      state.map.addSource("terrain", {
                          type: "raster-dem",
                          url: `https://api.maptiler.com/tiles/terrain-rgb-v2/tiles.json?key=${MAPTILER_API_KEY}`,
                          tileSize: 256,
                          encoding: "mapbox",
                      });
                      state.map.setTerrain({ source: "terrain", exaggeration: 1 });
                  }
                  state.map.resize();
                  requestAnimationFrame(positionMapNavigationControls);
                  drawRouteOnMap();

                  // Ocultar el punto azul nativo de GPS y añadir indicador desplazado a la izquierda
                  try {
                      // 1. Ocultar el punto azul por defecto (símbolo "point" de la capa locate)
                      if (state.map.getLayer('point')) {
                          state.map.setLayoutProperty('point', 'visibility', 'none');
                      }
                      if (state.map.getLayer('compass')) {
                          state.map.setLayoutProperty('compass', 'visibility', 'none');
                      }

                      // 2. Añadir una fuente y capa con un círculo desplazado a 1/3 de ancho desde la izquierda
                      //    Usamos coordenadas aproximadas que sitúan el marcador a la izquierda del centro
                      //    en un mapa zoom 14 centr en el punto de partida.
                      const leftShiftCoord = [state.routePoints.length > 0 
                          ? state.routePoints[0].lon - 0.01 
                          : -1.93,
                          state.routePoints.length > 0 
                          ? state.routePoints[0].lat 
                          : 43.32];

                      if (!state.map.getSource('custom-cyclist')) {
                          state.map.addSource('custom-cyclist', {
                              'type': 'geojson',
                              'data': {
                                  'type': 'FeatureCollection',
                                  'features': [{
                                      'type': 'Feature',
                                      'properties': { },
                                      'geometry': {
                                          'type': 'Point',
                                          'coordinates': leftShiftCoord
                                      }
                                  }]
                              }
                          });
                      }

                      if (!state.map.getLayer('custom-cyclist')) {
                          state.map.addLayer({
                              'id': 'custom-cyclist',
                              'type': 'circle',
                              'source': 'custom-cyclist',
                              'paint': {
                                  'circle-color': '#3b82f6',
                                  'circle-radius': 10,
                                  'circle-stroke-color': '#ffffff',
                                  'circle-stroke-width': 3
                              }
                          });
                      }

                      // Actualizar la posición cada vez que el mapa se mueve para mantenerlo desplazado a la izquierda
                      state.map.on('move', () => {
                          const center = state.map.getCenter();
                          // Mover la fuente al centro-izquierda (aprox 1/3 desde el borde izquierdo)
                          const adjustedLng = center.lng - 0.015; // ajustar según zoom/visibilidad
                          state.map.getSource('custom-cyclist').setData({
                              'type': 'FeatureCollection',
                              'features': [{
                                  'type': 'Feature',
                                  'properties': { },
                                  'geometry': {
                                      'type': 'Point',
                                      'coordinates': [adjustedLng, center.lat]
                                  }
                              }]
                          });
                      });
                  } catch (e) {
                      console.warn('No se pudieron personalizar los indicadores del mapa:', e);
                  }

                  // Re-configurar botón de orientación para 3D MapLibre
                  createOrientationToggleButton();
                  if (nextMode === "3D_FPV" && state.routePoints.length > 0) {
                      const point = state.routePoints[state.currentRouteIndex];
                      const nextPoint = state.routePoints[Math.min(state.currentRouteIndex + 1, state.routePoints.length - 1)];
                      mapCamera.updateFpvCamera(
                          [point.lon, point.lat],
                          [nextPoint.lon, nextPoint.lat],
                          state.isMapFollowingRoute,
                      );
                      mapCamera.startFpvCameraLoop();
                  }
              });

              let mapErrorAlertShown = false;
              const reportedMapErrors = new Set();
              state.map.on("error", (e) => {
                  const mapError = e?.error;
                  const status = e?.error?.status;
                  if (!mapErrorAlertShown && (status === 401 || status === 403)) {
                      mapErrorAlertShown = true;
                      showToast(t("toast.mapAuthError"), "error");
                  }
                  const errorMessage = mapError?.message || String(mapError || "");
                  if (errorMessage && !reportedMapErrors.has(errorMessage)) {
                      reportedMapErrors.add(errorMessage);
                      console.warn("MapLibre notificó un recurso no disponible:", errorMessage);
                  }
              });
          } catch (err) {
              console.error("Error inicialización MapLibre:", err);
              state.mapViewMode = "3D_AEREO";
              state.mapType = "maplibre";
              btn.textContent = mapCamera.getMapViewLabel(state.mapViewMode);
          }
      }
  }

  window.toggleMapEngine = toggleMapEngine;

  return {
    initConfiguredMap,
    createOrientationToggleButton,
    toggleMapEngine,
    getMapSdk,
    isMapReady,
  };
}
