// js/ui/routeModal.js
// Modal de configuración de ruta, incluido el slider de realismo.

export function createRouteModal({
  state,
  saveStateToLocalStorage,
  getRouteModal,
}) {
  function showRouteModal() {
    const routeModal = getRouteModal();
    if (!routeModal) return;

    routeModal.classList.add("active");
    if (typeof window.updateRouteModalConfirmState === "function") {
      window.updateRouteModalConfirmState();
    }

    const savedRealism = localStorage.getItem("rodilloint_realism");
    if (savedRealism) {
      state.realismFactor = parseFloat(savedRealism);
    }

    const realismSlider = document.getElementById("realism-slider");
    const realismValue = document.getElementById("realism-value");
    if (realismSlider && realismValue) {
      realismSlider.value = Math.round((state.realismFactor || 1.0) * 100);
      realismValue.textContent = `${realismSlider.value}%`;

      realismSlider.oninput = (e) => {
        const val = e.target.value;
        realismValue.textContent = `${val}%`;
        state.realismFactor = parseFloat(val) / 100;
        localStorage.setItem("rodilloint_realism", state.realismFactor);
        saveStateToLocalStorage();

        const sessionSlider = document.getElementById("realism-slider-session");
        const sessionValue = document.getElementById("realism-value-session");
        if (sessionSlider && sessionValue) {
          sessionSlider.value = val;
          sessionValue.textContent = `${val}%`;
        }
      };
    }
  }

  function hideRouteModal() {
    const routeModal = getRouteModal();
    if (routeModal) routeModal.classList.remove("active");
  }

  return { showRouteModal, hideRouteModal };
}
