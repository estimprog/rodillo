/* js/core/hrZones.js
 * Zonas de pulso compartidas por la sesión en vivo, el resumen y el historial.
 * Se usan 5 zonas por porcentaje de la FC máxima, con los mismos cortes que el
 * HUD en vivo (60/70/80/90 %).
 */

export const HR_ZONE_RATIOS = [0.6, 0.7, 0.8, 0.9];
export const HR_ZONE_COUNT = HR_ZONE_RATIOS.length + 1;
export const HR_ZONE_COLORS = [
  "#6b7280", // Z1 - Suave
  "#3b82f6", // Z2 - Aeróbico
  "#10b981", // Z3 - Tempo
  "#f59e0b", // Z4 - Umbral
  "#ef4444", // Z5 - Máximo
];

/**
 * Índice de zona (0-4) para un pulso y una FC máxima dados.
 * Devuelve -1 si no hay datos válidos.
 */
export function getHeartRateZoneIndex(hr, maxHr) {
  const heartRate = Number(hr);
  const maxHeartRate = Number(maxHr);
  if (!Number.isFinite(heartRate) || heartRate <= 0) return -1;
  if (!Number.isFinite(maxHeartRate) || maxHeartRate <= 0) return -1;
  const ratio = heartRate / maxHeartRate;
  const index = HR_ZONE_RATIOS.findIndex((limit) => ratio < limit);
  return index === -1 ? HR_ZONE_COUNT - 1 : index;
}

/** Acumulador de segundos por zona, listo para usar en state o en el historial. */
export function createHeartRateZoneBuckets() {
  return new Array(HR_ZONE_COUNT).fill(0);
}
