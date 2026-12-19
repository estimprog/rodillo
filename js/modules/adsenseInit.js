/**
 * adsenseInit.js - Inicialización de Google AdSense + Consent Mode v2.
 * Se carga como módulo para no violar la CSP (script-src 'self' sin 'unsafe-inline').
 */
window.dataLayer = window.dataLayer || [];
function gtag() { window.dataLayer.push(arguments); }
window.gtag = gtag;

// Consent Mode v2: denegado por defecto solo en EEA/UK/CH (GDPR).
// En el resto de regiones (incluido el crawler de AdSense, habitualmente US)
// se permite por defecto para que los anuncios puedan mostrarse.
const EEA_UK_CH = [
  "AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE",
  "IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE","IS",
  "LI","NO","GB","CH",
];
gtag("consent", "default", {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  analytics_storage: "denied",
  functionality_storage: "granted",
  personalization_storage: "denied",
  security_storage: "granted",
  wait_for_update: 500,
  region: EEA_UK_CH,
});
gtag("consent", "default", {
  ad_storage: "granted",
  ad_user_data: "granted",
  ad_personalization: "granted",
  analytics_storage: "granted",
  functionality_storage: "granted",
  personalization_storage: "granted",
  security_storage: "granted",
});

window.adsbygoogle = window.adsbygoogle || [];

const AD_PUSHED_ATTR = "data-ad-pushed";

/** Un anuncio solo se puede empujar si su pantalla está visible y tiene ancho. */
function isAdVisible(unit) {
  if (!unit || !unit.isConnected || unit.hidden) return false;
  if (unit.closest("[hidden]")) return false;
  const style = window.getComputedStyle(unit);
  if (style.display === "none" || style.visibility === "hidden") return false;
  return unit.getClientRects().length > 0 && unit.offsetWidth > 0;
}

function pushVisibleAds() {
  if (!window.adsbygoogle) return;
  document.querySelectorAll("ins.adsbygoogle").forEach((unit) => {
    if (unit.dataset.adPushed === "true" || !isAdVisible(unit)) return;
    try {
      window.adsbygoogle.push({});
      unit.dataset.adPushed = "true";
    } catch (e) { /* AdSense puede rechazar la unidad; no romper la app */ }
  });
}

let adsFrame = 0;
function schedulePushVisibleAds() {
  if (adsFrame) return;
  adsFrame = requestAnimationFrame(() => {
    adsFrame = 0;
    pushVisibleAds();
  });
}

function initAd() {
  pushVisibleAds();
  // Las pantallas se muestran/ocultan cambiando data-screen en el body:
  // al entrar en una pantalla nueva, empujamos los anuncios que ahora se ven.
  new MutationObserver(schedulePushVisibleAds).observe(document.body, {
    attributes: true,
    attributeFilter: ["data-screen"],
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAd);
} else {
  initAd();
}
