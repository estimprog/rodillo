/* js/core/hrZones.js
 * Zonas de pulso compartidas por la sesión en vivo, el resumen y el historial.
 * Se usan 5 zonas definidas por 4 cortes en % de FC máxima (por defecto
 * 60/70/80/90). Si el perfil tiene FC de reposo, se aplica el método Karvonen
 * (% de reserva cardíaca) en lugar de % de FC máxima.
 */

export const DEFAULT_HR_ZONE_BOUNDARIES = [60, 70, 80, 90];
export const HR_ZONE_RATIOS = DEFAULT_HR_ZONE_BOUNDARIES.map((b) => b / 100);
export const HR_ZONE_COUNT = DEFAULT_HR_ZONE_BOUNDARIES.length + 1;
export const HR_ZONE_COLORS = [
  "#6b7280", // Z1 - Suave
  "#3b82f6", // Z2 - Aeróbico
  "#10b981", // Z3 - Tempo
  "#f59e0b", // Z4 - Umbral
  "#ef4444", // Z5 - Máximo
];

/**
 * Valida y normaliza los 4 cortes de las zonas de pulso. Si no son válidos
 * (números ascendentes entre 1 y 99) devuelve los valores por defecto.
 */
export function normalizeHrZoneBoundaries(raw) {
  const fallback = [...DEFAULT_HR_ZONE_BOUNDARIES];
  if (!Array.isArray(raw) || raw.length !== fallback.length) return fallback;
  const values = raw.map(Number);
  if (!values.every(Number.isFinite)) return fallback;
  const invalid = values.some(
    (value, index) =>
      value <= 0 ||
      value >= 100 ||
      (index > 0 && value <= values[index - 1]),
  );
  return invalid ? fallback : values;
}

/**
 * Índice de zona (0-4) para un pulso y una FC máxima dados.
 * Opciones: `boundaries` (4 cortes en %) y `restingHeartRate` (Karvonen).
 * Devuelve -1 si no hay datos válidos.
 */
export function getHeartRateZoneIndex(hr, maxHr, options = {}) {
  const heartRate = Number(hr);
  const maxHeartRate = Number(maxHr);
  if (!Number.isFinite(heartRate) || heartRate <= 0) return -1;
  if (!Number.isFinite(maxHeartRate) || maxHeartRate <= 0) return -1;

  const boundaries = normalizeHrZoneBoundaries(options.boundaries);
  const restingHeartRate = Number(options.restingHeartRate) || 0;
  const useKarvonen = restingHeartRate > 0 && restingHeartRate < maxHeartRate;
  const ratio = useKarvonen
    ? (heartRate - restingHeartRate) / (maxHeartRate - restingHeartRate)
    : heartRate / maxHeartRate;
  const percent = ratio * 100;
  const index = boundaries.findIndex((limit) => percent < limit);
  return index === -1 ? HR_ZONE_COUNT - 1 : index;
}

/** Acumulador de segundos por zona, listo para usar en state o en el historial. */
export function createHeartRateZoneBuckets() {
  return new Array(HR_ZONE_COUNT).fill(0);
}
