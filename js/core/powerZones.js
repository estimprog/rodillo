/* js/core/powerZones.js
 * Fuente única de verdad para las zonas de potencia: cortes, colores y
 * claves i18n. La usan las gráficas, la biblioteca de entrenamientos y el
 * motor de física para que no se desincronicen.
 */

import { t } from "./i18n.js";

export const POWER_ZONES = Object.freeze([
  { zone: 1, short: "Z1", labelKey: "zonePower1", color: "#9ca3af", maxRatio: 0.55 },
  { zone: 2, short: "Z2", labelKey: "zonePower2", color: "#3b82f6", maxRatio: 0.76 },
  { zone: 3, short: "Z3", labelKey: "zonePower3", color: "#10b981", maxRatio: 0.91 },
  { zone: 4, short: "Z4", labelKey: "zonePower4", color: "#f59e0b", maxRatio: 1.06 },
  { zone: 5, short: "Z5", labelKey: "zonePower5", color: "#f97316", maxRatio: 1.21 },
  { zone: 6, short: "Z6", labelKey: "zonePower6", color: "#ef4444", maxRatio: 1.51 },
  { zone: 7, short: "Z7", labelKey: "zonePower7", color: "#a855f7", maxRatio: Infinity },
]);

export const POWER_ZONE_COLORS = Object.freeze(
  Object.fromEntries(POWER_ZONES.map((zone) => [zone.short, zone.color])),
);

/**
 * Devuelve la zona correspondiente a un ratio de potencia (vatios / FTP),
 * con el nombre ya traducido al idioma actual.
 */
export function getPowerZoneMeta(ratio) {
  const safeRatio = Number(ratio) || 0;
  const zone =
    POWER_ZONES.find((entry) => safeRatio < entry.maxRatio) ||
    POWER_ZONES[POWER_ZONES.length - 1];
  return { ...zone, name: t(zone.labelKey) };
}
