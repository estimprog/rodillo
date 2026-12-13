// js/ui/fullscreen.js
// Gestión de pantalla completa (entrar/salir, preferencia y recuperación).
// Extraído de app.js.

import { state, saveStateToLocalStorage } from "../modules/state.js";
import { showModal, hideModal } from "../modules/ui.js";
import { showToast } from "../modules/toast.js";
import { t } from "../core/i18n.js";

export function updateFullscreenButton() {
  const button = document.getElementById("btn-toggle-fullscreen");
  if (!button) return;
  button.textContent = document.fullscreenElement
    ? t("fullscreenExit")
    : t("fullscreenEnter");
}

function saveFullscreenPreference(value) {
  state.fullscreenPreference = value;
  saveStateToLocalStorage();
}

export async function toggleFullscreen() {
  if (!document.fullscreenEnabled) {
    showToast(t("toast.fullscreenUnsupported"), "warning");
    return;
  }

  if (document.fullscreenElement) {
    await document.exitFullscreen();
    saveFullscreenPreference(false);
  } else {
    await document.documentElement.requestFullscreen();
    saveFullscreenPreference(true);
  }
  updateFullscreenButton();
}

window.toggleFullscreen = toggleFullscreen;
document.addEventListener("fullscreenchange", () => {
  updateFullscreenButton();
  if (!state.fullscreenFilePickerActive) {
    saveFullscreenPreference(!!document.fullscreenElement);
  }
});

export function showFullscreenRecovery() {
  showModal("fullscreen-recovery");
}

function closeFullscreenRecovery() {
  hideModal("fullscreen-recovery");
}

async function reactivateFullscreen() {
  closeFullscreenRecovery();
  if (!document.fullscreenEnabled) {
    showToast(t("toast.fullscreenUnsupported"), "warning");
    return;
  }
  await document.documentElement.requestFullscreen();
  saveFullscreenPreference(true);
  updateFullscreenButton();
}

window.closeFullscreenRecovery = closeFullscreenRecovery;
window.reactivateFullscreen = reactivateFullscreen;
