// js/ui/userView.js - Gestión de perfiles de usuario
import { DbManager } from "../db.js";
import { state, loadWorkoutLayoutForUser, saveStateToLocalStorage } from "../modules/state.js";
import { hideModal } from "../modules/ui.js";
import { showToast, showConfirm } from "../modules/toast.js";
import { loadDashboardHeader } from "./dashboard.js";
import { isAvatarDataUrl, processAvatarImage } from "../utils/imageUtils.js";
import { getLanguage, setLanguage, t } from "../core/i18n.js";
import { clearVisitSessionFlag } from "../modules/visitCounter.js";

let _navigateTo = null;
let newAvatarDataUrl = null;
let editAvatarDataUrl = null;

export function initUserView({ navigateTo }) {
  _navigateTo = navigateTo;
  initAvatarUploadControls();
}

export function getNewUserAvatar() {
  return newAvatarDataUrl;
}

export function getEditUserAvatar() {
  return editAvatarDataUrl;
}

function renderAvatarPreview(container, dataUrl, alt, placeholder) {
  if (!container) return;
  if (isAvatarDataUrl(dataUrl)) {
    const image = document.createElement("img");
    image.src = dataUrl;
    image.alt = alt;
    image.className = "avatar-img";
    container.replaceChildren(image);
    return;
  }

  const text = document.createElement("span");
  text.className = "avatar-preview-placeholder";
  text.textContent = placeholder || "👤";
  container.replaceChildren(text);
}

/**
 * Resetea los controles del modal de añadir perfil
 */
export function resetAddUserAvatar() {
  newAvatarDataUrl = null;
  const fileInput = document.getElementById("new-user-avatar-input");
  if (fileInput) fileInput.value = "";
  const preview = document.getElementById("new-user-avatar-preview");
  renderAvatarPreview(preview, null, "", "👤");
  const removeBtn = document.getElementById("new-user-avatar-remove");
  if (removeBtn) removeBtn.style.display = "none";
}

/**
 * Prepara los controles del modal de editar perfil con la foto actual del usuario
 */
export function prepareEditUserAvatar() {
  const u = state.currentUser;
  const storedAvatar = u?.avatarUrl || u?.imageUri;
  editAvatarDataUrl = isAvatarDataUrl(storedAvatar) ? storedAvatar : null;

  const fileInput = document.getElementById("edit-user-avatar-input");
  if (fileInput) fileInput.value = "";

  const preview = document.getElementById("edit-user-avatar-preview");
  const removeBtn = document.getElementById("edit-user-avatar-remove");

  const initials = (u?.name || "")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  renderAvatarPreview(preview, editAvatarDataUrl, "Avatar del perfil", initials);

  if (removeBtn) {
    removeBtn.style.display = editAvatarDataUrl ? "inline-flex" : "none";
  }
}

/**
 * Inicializa los eventos para la carga de avatar (input file, preview, remove)
 */
function initAvatarUploadControls() {
  // 1. Modal Añadir Usuario
  const newFileInput = document.getElementById("new-user-avatar-input");
  if (newFileInput) {
    newFileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await processAvatarImage(file, 180, 0.85);
        newAvatarDataUrl = dataUrl;
        const preview = document.getElementById("new-user-avatar-preview");
        renderAvatarPreview(preview, dataUrl, "Vista previa del avatar", "");
        const removeBtn = document.getElementById("new-user-avatar-remove");
        if (removeBtn) removeBtn.style.display = "inline-flex";
      } catch (err) {
        console.error("Error al procesar avatar:", err);
        showToast(err.message || t("imageProcessError"), "error");
      }
    });
  }

  const newRemoveBtn = document.getElementById("new-user-avatar-remove");
  if (newRemoveBtn) {
    newRemoveBtn.addEventListener("click", () => {
      resetAddUserAvatar();
    });
  }

  // 2. Modal Editar Usuario
  const editFileInput = document.getElementById("edit-user-avatar-input");
  if (editFileInput) {
    editFileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await processAvatarImage(file, 180, 0.85);
        editAvatarDataUrl = dataUrl;
        const preview = document.getElementById("edit-user-avatar-preview");
        renderAvatarPreview(preview, dataUrl, "Vista previa del avatar", "");
        const removeBtn = document.getElementById("edit-user-avatar-remove");
        if (removeBtn) removeBtn.style.display = "inline-flex";
      } catch (err) {
        console.error("Error al procesar avatar:", err);
        showToast(err.message || t("imageProcessError"), "error");
      }
    });
  }

  const editRemoveBtn = document.getElementById("edit-user-avatar-remove");
  if (editRemoveBtn) {
    editRemoveBtn.addEventListener("click", () => {
      editAvatarDataUrl = null;
      if (editFileInput) editFileInput.value = "";
      const preview = document.getElementById("edit-user-avatar-preview");
      const initials = (state.currentUser?.name || "")
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase();
      renderAvatarPreview(preview, null, "", initials);
      editRemoveBtn.style.display = "none";
    });
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Carga y renderiza el grid de tarjetas de perfil de usuario
 */
export async function loadProfilesGrid() {
  const users = await DbManager.getAllUsers();
  const container = document.getElementById("users-grid-container");
  if (!container) return;
  container.innerHTML = "";

  if (users.length === 0) {
    return;
  }

  users.forEach((u) => {
    const card = document.createElement("div");
    card.className = "glass-card user-card";
    card.onclick = () => {
      // Si el perfil está vinculado a Google, autenticar antes de entrar
      if (u.googleEmail && typeof window.syncGoogleOnUserScreen === "function") {
        void window.syncGoogleOnUserScreen(u.googleEmail);
        return;
      }
      selectUser(u);
    };

    const initials = u.name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();

    const avatarSrc = u.avatarUrl || u.imageUri;
    const safeName = escapeHtml(u.name);
    const safeAvatarSrc = escapeHtml(avatarSrc || "");
    const avatarContent = avatarSrc
      ? `<img src="${safeAvatarSrc}" alt="${safeName}" class="avatar-img" />`
      : initials;

    const isGoogle = Boolean(u.googleEmail);
    const badgeHtml = isGoogle
      ? `<div class="user-card-badge" title="${t("userCardGoogleBadgeTitle", { email: escapeHtml(u.googleEmail) })}">🔗 Google</div>`
      : `<div class="user-card-badge-local" title="${t("userCardLocalBadgeTitle")}">💾 Local</div>`;

    card.innerHTML = `
      <button class="user-card-delete" title="${t("userCardDeleteTitle")}">&times;</button>
      ${badgeHtml}
      <div class="user-avatar">${avatarContent}</div>
      <div class="user-name">${safeName}</div>
      <div class="user-meta">${Number(u.weight) || 0} kg • FTP ${Number(u.ftp) || 0}W</div>
    `;

    const deleteBtn = card.querySelector(".user-card-delete");
    if (deleteBtn) {
      deleteBtn.onclick = (e) => {
        e.stopPropagation();
        deleteProfileFromSelectScreen(u.id, u.name);
      };
    }

    container.appendChild(card);
  });
}

/**
 * Elimina un perfil desde la pantalla de selección
 */
export async function deleteProfileFromSelectScreen(id, name) {
  const user = await DbManager.getUserById(id);
  const isLocal = !user?.googleEmail;
  const lastBackup = localStorage.getItem("rodilloint_last_backup");

  let warningMsg = t("deleteProfileConfirm", { name });
  if (isLocal) {
    warningMsg = t("deleteProfileLocalWarning", {
      name,
      backupNote: lastBackup ? "" : t("noBackupExportedSuffix"),
    });
  }

  const confirmDel = await showConfirm(warningMsg, t("deleteDefinitelyBtn"), "danger");
  if (confirmDel) {
    try {
      await DbManager.deleteUser(id);
      await loadProfilesGrid();
      showToast(t("profileDeleted", { name }), "info");
    } catch (e) {
      console.error("Error al eliminar perfil:", e);
      showToast(t("toast.profileDeleteError"), "error");
    }
  }
}

/**
 * Selecciona un usuario activo y navega al dashboard
 */
export function selectUser(user) {
  state.currentUser = user;
  // Aplicar el idioma guardado en el perfil (si lo tiene)
  if (user?.language) setLanguage(user.language);
  loadWorkoutLayoutForUser(user);
  localStorage.setItem("rodilloint_userId", user.id);
  // Mantener `rodilloint_state.currentUser` sincronizado con el perfil activo.
  saveStateToLocalStorage();
  if (_navigateTo) _navigateTo("dashboard");
}

/**
 * Cierra la sesión del perfil actual (gestiona Google si está conectado)
 */
export async function handleLogout() {
  const wasGoogleConnected =
    typeof window.isGoogleConnected === "function" && window.isGoogleConnected();

  if (wasGoogleConnected) {
    const closeGoogle = await showConfirm(
      t("logoutGoogleConfirm"),
      t("logoutGoogleBtn"),
      "danger"
    );
    if (closeGoogle && typeof window.disconnectGoogle === "function") {
      window.disconnectGoogle();
    } else if (typeof window.clearGoogleToken === "function") {
      window.clearGoogleToken();
    }
  }

  state.currentUser = null;
  clearVisitSessionFlag();
  localStorage.removeItem("rodilloint_userId");
  loadProfilesGrid();
  if (_navigateTo) _navigateTo("user-select");
}

/**
 * Crea un nuevo perfil a partir del formulario
 */
export async function handleAddUserSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();
  const nameInput = document.getElementById("new-user-name");
  const weightInput = document.getElementById("new-user-weight");
  const ftpInput = document.getElementById("new-user-ftp");
  const maxhrInput = document.getElementById("new-user-maxhr");
  const restinghrInput = document.getElementById("new-user-restinghr");
  const ageInput = document.getElementById("new-user-age");
  const heightInput = document.getElementById("new-user-height");

  const name = nameInput?.value.trim() || "";
  const weight = parseFloat(weightInput?.value) || 70;
  const ftp = parseInt(ftpInput?.value, 10) || 200;
  const maxHeartRate = parseInt(maxhrInput?.value, 10) || 190;
  const restingHeartRate = parseInt(restinghrInput?.value, 10) || 0;
  const age = parseInt(ageInput?.value, 10) || 30;
  const height = parseInt(heightInput?.value, 10) || 175;

  if (name.length > 0) {
    try {
      const newId = await DbManager.insertUser({
        name,
        weight,
        ftp,
        maxHeartRate,
        restingHeartRate,
        age,
        height,
        avatarUrl: newAvatarDataUrl,
        imageUri: newAvatarDataUrl,
        language: getLanguage(),
      });
      const user = await DbManager.getUserById(newId);
      hideModal("add-user");
      const form = document.getElementById("form-add-user");
      if (form) form.reset();
      resetAddUserAvatar();
      selectUser(user);
    } catch (err) {
      console.error(err);
      showToast(t("toast.profileCreateError"), "error");
    }
  }
}

/**
 * Actualiza los datos del perfil activo
 */
export async function handleEditUserSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();
  if (!state.currentUser) return;

  const name = document.getElementById("edit-user-name")?.value.trim() || state.currentUser.name;
  const weight = parseFloat(document.getElementById("edit-user-weight")?.value) || state.currentUser.weight;
  const ftp = parseInt(document.getElementById("edit-user-ftp")?.value, 10) || state.currentUser.ftp;
  const maxHeartRate = parseInt(document.getElementById("edit-user-maxhr")?.value, 10) || state.currentUser.maxHeartRate;
  const restingHeartRate = parseInt(document.getElementById("edit-user-restinghr")?.value, 10) || 0;
  const age = parseInt(document.getElementById("edit-user-age")?.value, 10) || state.currentUser.age;
  const height = parseInt(document.getElementById("edit-user-height")?.value, 10) || state.currentUser.height;

  const updatedUser = {
    ...state.currentUser,
    name,
    weight,
    ftp,
    maxHeartRate,
    restingHeartRate,
    age,
    height,
    avatarUrl: editAvatarDataUrl,
    imageUri: editAvatarDataUrl,
  };

  try {
    await DbManager.updateUser(updatedUser);
    state.currentUser = updatedUser;
    // Persistir también en localStorage para que no quede un peso/FTP antiguo.
    saveStateToLocalStorage();
    hideModal("edit-user");
    loadDashboardHeader();
    showToast(t("toast.profileUpdated"), "success");
  } catch (err) {
    console.error(err);
    showToast(t("toast.profileSaveError"), "error");
  }
}

/**
 * Importa un perfil desde JSON
 */
export async function handleImportUserSubmit() {
  const jsonInput = document.getElementById("import-json-data");
  const jsonStr = jsonInput?.value.trim() || "";
  if (jsonStr.length === 0) return;

  try {
    const profile = JSON.parse(jsonStr);
    if (!profile.name || !profile.ftp) {
      showToast(t("toast.profileFormatInvalid"), "warning");
      return;
    }
    const newId = await DbManager.insertUser({
      uuid: profile.uuid || undefined,
      name: profile.name,
      weight: profile.weight || 75.0,
      ftp: profile.ftp || 200,
      maxHeartRate: profile.maxHeartRate || 190,
      restingHeartRate: profile.restingHeartRate || 0,
      age: profile.age || 30,
      height: profile.height || 175,
      avatarUrl: profile.avatarUrl || profile.imageUri || null,
      imageUri: profile.avatarUrl || profile.imageUri || null,
    });

    const user = await DbManager.getUserById(newId);
    hideModal("import-user");
    if (jsonInput) jsonInput.value = "";
    selectUser(user);
  } catch (err) {
    console.error(err);
    showToast(t("jsonFormatInvalid"), "error");
  }
}

/**
 * Elimina el perfil actualmente autenticado
 */
export async function handleDeleteProfile() {
  if (!state.currentUser) return;
  const isLocal = !state.currentUser.googleEmail;
  const lastBackup = localStorage.getItem("rodilloint_last_backup");

  let warningMsg = t("deleteProfileConfirm", { name: state.currentUser.name });
  if (isLocal) {
    warningMsg = t("deleteCurrentProfileLocalWarning", {
      backupNote: lastBackup ? "" : t("noBackupDiskSuffix"),
    });
  }

  const confirmDel = await showConfirm(warningMsg, t("deleteDefinitelyBtn"), "danger");
  if (confirmDel) {
    try {
      await DbManager.deleteUser(state.currentUser.id);
      hideModal("edit-user");
      handleLogout();
    } catch (err) {
      console.error(err);
      showToast(t("toast.profileDeleteError"), "error");
    }
  }
}

/**
 * Exporta el perfil actual como JSON al portapapeles
 */
export function handleExportProfile() {
  if (!state.currentUser) return;
  const profile = {
    uuid: state.currentUser.uuid,
    name: state.currentUser.name,
    weight: state.currentUser.weight,
    ftp: state.currentUser.ftp,
    maxHeartRate: state.currentUser.maxHeartRate,
    age: state.currentUser.age,
    height: state.currentUser.height,
    avatarUrl: state.currentUser.avatarUrl || state.currentUser.imageUri || null,
  };
  const jsonStr = JSON.stringify(profile, null, 2);

  navigator.clipboard
    .writeText(jsonStr)
    .then(() => {
      showToast(t("profileCodeCopied"), "success");
    })
    .catch(() => {
      showToast(t("profileCodeCopiedShort"), "success");
      try { navigator.clipboard.writeText(jsonStr); } catch (e) {}
    });
}

