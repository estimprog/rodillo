// js/session/remoteRoomPanel.js
// Panel del mando móvil remoto: sala Ably, QR y acciones recibidas del mando.
// Extraído de app.js como fábrica con dependencias inyectadas.

import { audioPlayer } from "../modules/audioPlayer.js";
import { state } from "../modules/state.js";
import {
  RemoteRoomClient,
  buildQrUrl,
  buildRemoteUrl,
  createRemoteRoom,
  createRoomId,
  isRemoteAuthConfigured,
} from "../modules/remoteRoom.js";

export function createRemoteRoomPanelController({
  changeVirtualGear,
  togglePause,
  pauseTimer,
  stopSessionFlow,
}) {
  let activeRemoteRoomClient = null;
  let remoteRoomInitialization = 0;

async function initializeRemoteRoomPanel() {
  const panel = document.getElementById("remote-room-panel");
  const qr = document.getElementById("remote-room-qr");
  const label = document.getElementById("remote-room-id");
  const status = document.getElementById("remote-room-status");
  if (!panel || !qr || !label || !status) return;

  const initialization = ++remoteRoomInitialization;
  activeRemoteRoomClient?.disconnect();
  activeRemoteRoomClient = null;
  qr.hidden = true;
  qr.removeAttribute("src");
  let roomId;
  let remoteOrigin = window.location.origin;
  let hostSecret = null;
  try {
    if (isRemoteAuthConfigured()) {
      status.textContent = "Creando sala segura...";
      const room = await createRemoteRoom();
      if (initialization !== remoteRoomInitialization) return;
      roomId = room.roomId;
      hostSecret = room.hostSecret;
      remoteOrigin = room.remoteOrigin;
    } else {
      roomId = createRoomId();
    }
  } catch (error) {
    console.error("[Mando móvil] No se pudo crear una sala segura:", error);
    if (initialization === remoteRoomInitialization) {
      label.textContent = "Sala no disponible";
      status.textContent = error.message;
    }
    return;
  }
  const remoteUrl = buildRemoteUrl(roomId, remoteOrigin);

  label.textContent = `Sala: ${roomId}`;
  qr.title = remoteUrl;
  panel.title = `Mando móvil: ${remoteUrl}`;
  void buildQrUrl(remoteUrl)
    .then((qrDataUrl) => {
      if (!qr.isConnected || initialization !== remoteRoomInitialization) return;
      qr.src = qrDataUrl;
      qr.hidden = false;
    })
    .catch((error) => {
      console.error("[Mando móvil] No se pudo generar el QR:", error);
      status.textContent = "No se pudo generar el código QR local.";
    });

  if (!isRemoteAuthConfigured()) {
    status.textContent = "QR listo; mando desactivado hasta configurar la autenticación segura de Ably.";
    return;
  }

  activeRemoteRoomClient = new RemoteRoomClient(roomId, "host", hostSecret);
  status.textContent = "Ably: conectando...";
  activeRemoteRoomClient.onConnectionStateChange((change) => {
    const messages = {
      connecting: "Ably: conectando...",
      connected: "Ably: conectado",
      disconnected: "Ably: conexión perdida, reconectando...",
      suspended: "Ably: conexión suspendida",
      closed: "Ably: desconectado",
      failed: `Ably: error de conexión${change.reason?.message ? ` (${change.reason.message})` : ""}`,
    };
    status.textContent = messages[change.current] || `Ably: ${change.current}`;
  });
  void activeRemoteRoomClient.connect()
    .then(() => {
      const isAuthorized = (payload, message) => {
        const authorized = message?.clientId === "remote";
        if (authorized) {
          status.textContent = "Mando conectado";
          toggleRemoteRoomPanel(false);
        }
        return authorized;
      };
      activeRemoteRoomClient?.on("CHANGE_GEAR", (payload, message) => {
        if (!isAuthorized(payload, message)) return;
        const direction = payload?.direction;
        if (direction !== "up" && direction !== "down") return;
        toggleRemoteRoomPanel(false);
        changeVirtualGear(direction === "up" ? 1 : -1);
      });
      activeRemoteRoomClient?.on("TOGGLE_PAUSE", (payload, message) => {
        if (!isAuthorized(payload, message)) return;
        toggleRemoteRoomPanel(false);
        togglePause();
      });
      activeRemoteRoomClient?.on("STOP_SESSION", (payload, message) => {
        if (!isAuthorized(payload, message)) return;
        toggleRemoteRoomPanel(false);
        if (state.isSessionActive && !state.isPaused) {
          pauseTimer();
        }
        void stopSessionFlow();
      });

      // Controles de radio desde el mando
      activeRemoteRoomClient?.on("RADIO_VOLUME", (payload, message) => {
        if (!isAuthorized(payload, message)) return;
        const v = Number(payload?.volume);
        if (Number.isFinite(v)) {
          audioPlayer.setVolume(Math.max(0, Math.min(1, v)));
        }
        toggleRemoteRoomPanel(false);
      });
      activeRemoteRoomClient?.on("RADIO_MUTE", (payload, message) => {
        if (!isAuthorized(payload, message)) return;
        const current = audioPlayer.getState().volume;
        if (current > 0) {
          window.__remoteMutedPrevVolume = current;
          audioPlayer.setVolume(0);
        } else {
          const prev = Number(window.__remoteMutedPrevVolume);
          audioPlayer.setVolume(Number.isFinite(prev) && prev > 0 ? prev : 0.8);
        }
        toggleRemoteRoomPanel(false);
      });
      activeRemoteRoomClient?.on("RADIO_NEXT", (payload, message) => {
        if (!isAuthorized(payload, message)) return;
        audioPlayer.stepCurrent(1);
        toggleRemoteRoomPanel(false);
      });
      activeRemoteRoomClient?.on("RADIO_PREV", (payload, message) => {
        if (!isAuthorized(payload, message)) return;
        audioPlayer.stepCurrent(-1);
        toggleRemoteRoomPanel(false);
      });
      activeRemoteRoomClient?.on("RADIO_PLAY_PAUSE", (payload, message) => {
        if (!isAuthorized(payload, message)) return;
        audioPlayer.togglePlay();
        toggleRemoteRoomPanel(false);
      });

      // Sincronizar estado de radio hacia el mando
      if (!window.__remoteRadioStateListenerRegistered) {
        window.__remoteRadioStateListenerRegistered = true;
        audioPlayer.on("state", (s) => {
          if (!activeRemoteRoomClient) return;
          void activeRemoteRoomClient.emit("RADIO_STATE", {
            playing: !!s.playing,
            paused: !!s.paused,
            loading: !!s.loading,
            error: s.error || null,
            volume: typeof s.volume === "number" ? s.volume : audioPlayer.getState().volume,
            title: s.title || "",
            sourceUrl: s.sourceUrl || null,
          }).catch(() => {});
        });
      }

      // Enviar estado inicial de radio al mando
      void activeRemoteRoomClient.emit("RADIO_STATE", {
        playing: audioPlayer.getState().playing,
        paused: audioPlayer.getState().paused,
        loading: audioPlayer.getState().loading,
        error: audioPlayer.getState().error || null,
        volume: audioPlayer.getState().volume,
        title: audioPlayer.getState().title || "",
        sourceUrl: audioPlayer.getState().sourceUrl || null,
      }).catch(() => {});

      status.textContent = "Ably: conectado; esperando mando";
    })
    .catch((error) => {
      console.error("[Mando móvil] No se pudo abrir la sala Ably:", error);
      status.textContent = error?.message?.includes("Falta configurar")
        ? "Ably: no configurado"
        : "Ably: credencial rechazada";
    });

}

function toggleRemoteRoomPanel(isOpen = null) {
  const panel = document.getElementById("remote-room-panel");
  if (!panel) return;
  const nextIsOpen = isOpen === null
    ? !panel.classList.contains("is-open")
    : isOpen;
  panel.classList.toggle("is-open", nextIsOpen);
  panel.setAttribute("aria-hidden", String(!nextIsOpen));
}

window.toggleRemoteRoomPanel = toggleRemoteRoomPanel;

function disconnectRemoteRoom() {
  activeRemoteRoomClient?.disconnect();
  activeRemoteRoomClient = null;
  toggleRemoteRoomPanel(false);
}
  return {
    initializeRemoteRoomPanel,
    toggleRemoteRoomPanel,
    disconnectRemoteRoom,
    getActiveClient: () => activeRemoteRoomClient,
  };
}
