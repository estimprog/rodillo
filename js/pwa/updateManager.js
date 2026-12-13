// js/pwa/updateManager.js
// Registro del Service Worker y comprobación de actualizaciones de la PWA.
// Extraído de app.js; se ejecuta al importarse (mismo comportamiento que antes).

import { state } from "../modules/state.js";
import { extractMainAssetUrl } from "../utils/appVersion.js";

let swRegistrationRef = null;
let swUpdatePending = false;
let swReloadNeeded = false;
let swHadController = Boolean(navigator.serviceWorker?.controller);
let swReloadInProgress = false;
let pendingUpdateTarget = null;
let updateCheckInProgress = false;

// Evita bucles de recarga si el despliegue queda a medias (index nuevo, asset 404).
const UPDATE_RELOAD_KEY = "rodilloint_update_reloaded_for";

function isSafeToUpdateApp() {
  try {
    if (state?.isSessionActive) return false;
    // No recargar mientras hay un proceso Google/backup en curso.
    const overlay = document.getElementById("global-loading-overlay");
    if (overlay?.classList.contains("visible")) return false;
    const screen = state?.currentScreen;
    // Solo actualizar en pantalla inicial/principal (dashboard) o selección de usuario
    return screen === "dashboard" || screen === "user-select" || !screen;
  } catch (e) {
    return false;
  }
}

function getCurrentMainAssetUrl() {
  const script = document.querySelector('script[type="module"][src*="/assets/"]');
  return script ? script.src : null;
}

function reloadForUpdate(target = null) {
  if (swReloadInProgress) return;
  swReloadInProgress = true;
  try {
    if (target) sessionStorage.setItem(UPDATE_RELOAD_KEY, target);
  } catch (e) {}
  window.location.reload();
}

function applySwUpdate() {
  if (!swRegistrationRef || !swRegistrationRef.waiting) return false;
  swRegistrationRef.waiting.postMessage({ type: "SKIP_WAITING" });
  return true;
}

function handleSwUpdateAvailable() {
  swUpdatePending = true;
  checkPendingSwUpdate();
}

function checkPendingSwUpdate() {
  if (!isSafeToUpdateApp()) return;
  // El SW nuevo ya controla la página: recargar para ejecutar el código nuevo.
  if (swReloadNeeded) {
    swReloadNeeded = false;
    swUpdatePending = false;
    reloadForUpdate(pendingUpdateTarget);
    return;
  }
  if (!swUpdatePending) return;
  // Esperar a que el SW termine de instalarse antes de recargar.
  if (swRegistrationRef?.installing) return;
  // Si hay un SW esperando, se activa y la recarga llega con controllerchange.
  if (applySwUpdate()) return;
  swUpdatePending = false;
}
window.checkPendingSwUpdate = checkPendingSwUpdate;

// Detecta también despliegues que solo cambian el bundle JS (sin tocar sw.js),
// comparando el asset que sirve index.html con el que está ejecutando la app.
async function checkForAppUpdate() {
  if (updateCheckInProgress || !navigator.onLine) return;
  updateCheckInProgress = true;
  try {
    if (swRegistrationRef) {
      try {
        await swRegistrationRef.update();
      } catch (e) {}
      if (swRegistrationRef.waiting) handleSwUpdateAvailable();
    }

    const currentAsset = getCurrentMainAssetUrl();
    if (!currentAsset) return; // desarrollo local u otro entrypoint
    const indexUrl = new URL(
      `${import.meta.env.BASE_URL}index.html?ts=${Date.now()}`,
      window.location.origin,
    );
    const response = await fetch(indexUrl, { cache: "no-store" });
    if (!response.ok) return;
    const html = await response.text();
    const latestAsset = extractMainAssetUrl(html, indexUrl);
    if (!latestAsset || latestAsset === currentAsset) return;

    let alreadyTried = null;
    try {
      alreadyTried = sessionStorage.getItem(UPDATE_RELOAD_KEY);
    } catch (e) {}
    if (alreadyTried === latestAsset) return;

    pendingUpdateTarget = latestAsset;
    handleSwUpdateAvailable();
  } catch (error) {
    console.warn("[PWA] No se pudo comprobar si hay actualización:", error);
  } finally {
    updateCheckInProgress = false;
  }
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    const serviceWorkerUrl = new URL(
      `${import.meta.env.BASE_URL}sw.js`,
      window.location.origin,
    );
    navigator.serviceWorker.register(serviceWorkerUrl)
      .then((registration) => {
        console.log("[PWA] SW registrado:", registration.scope);
        swRegistrationRef = registration;
        if (registration.waiting) handleSwUpdateAvailable();
        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing;
          if (!newWorker) return;
          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              handleSwUpdateAvailable();
            }
          });
        });
        void checkForAppUpdate();
      })
      .catch((error) => console.warn("[PWA] SW error:", error));
  }, { once: true });

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // La primera vez el SW toma el control sin que haya una versión anterior.
    if (!swHadController) {
      swHadController = true;
      return;
    }
    // Hay una versión nueva controlando la página: recargar cuando sea seguro.
    swReloadNeeded = true;
    checkPendingSwUpdate();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      checkPendingSwUpdate();
      void checkForAppUpdate();
    }
  });
  window.addEventListener("online", () => void checkForAppUpdate());

  // Las PWA pueden quedar abiertas días: comprobar periódicamente.
  setInterval(() => {
    if (document.visibilityState === "visible") void checkForAppUpdate();
  }, 10 * 60 * 1000);
}
