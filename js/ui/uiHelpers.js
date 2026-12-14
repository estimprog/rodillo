// js/ui/uiHelpers.js
import { setElText } from "../modules/ui.js";

export function updateClock() {
  const now = new Date();
  setElText(
    "clock",
    now.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }),
  );
}

export function updatePauseButton(label, variant = "default") {
  const btn = document.getElementById("btn-workout-pause");
  if (!btn) return;
  btn.textContent = label;
  btn.className =
    variant === "resume"
      ? "btn-control btn-pause is-resume"
      : "btn-control btn-pause";
}

// Variante heredada sin consumidores: redirigida a la implementación canónica.
export { updateRouteProgressHud } from "./routeProgressHud.js";
