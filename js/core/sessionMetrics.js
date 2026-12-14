/**
 * sessionMetrics.js - Métricas puras de sesiones de entrenamiento.
 * Compartidas por el historial, el calendario de progreso y los tests.
 * No dependen del DOM ni del estado global de la aplicación.
 */

export function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getSessionDurationSeconds(session) {
  const activeDuration = Number(session.activeDuration);
  if (Number.isFinite(activeDuration) && activeDuration >= 0) {
    return activeDuration;
  }
  return Math.max(0, (Number(session.endTime) - Number(session.startTime)) / 1000);
}

export function getSessionAscent(session) {
  const doneAscent = Number(session.totalAscent);
  if (
    session.totalAscent !== null &&
    session.totalAscent !== undefined &&
    Number.isFinite(doneAscent)
  ) {
    return Math.max(0, doneAscent);
  }
  // Sesiones antiguas: no se guardaba el desnivel hecho; se aproxima con el de la ruta.
  return Math.max(0, Number(session.routeTotalAscent) || 0);
}

export function getCompletedSessions(sessions) {
  return (sessions || []).filter((s) => {
    const startTime = Number(s.startTime);
    return Boolean(s.endTime) && Number.isFinite(startTime);
  });
}

export function aggregateSessionMetrics(sessions) {
  return (sessions || []).reduce(
    (acc, session) => {
      acc.sessions += 1;
      acc.distance += Math.max(0, Number(session.totalDistance) || 0);
      // Desnivel realmente hecho en la sesión; routeTotalAscent solo para sesiones antiguas
      acc.ascent += getSessionAscent(session);
      acc.duration += getSessionDurationSeconds(session);
      return acc;
    },
    { sessions: 0, distance: 0, duration: 0, ascent: 0 }
  );
}

export function formatActiveDuration(durationSeconds) {
  const totalMinutes = Math.floor(Math.max(0, durationSeconds) / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;
}
