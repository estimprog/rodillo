/* js/core/history.js
 * Historial de sesiones, estadísticas y calendario de entrenamiento.
 * Extraído de app.js para reducir su tamaño (Fix 1 - God File).
 */

import { state } from '../modules/state.js';
import { sanitizeName } from '../utils/sanitize.js';
import { showToast, showConfirm } from '../modules/toast.js';
import { promptResumeRoute } from '../ui/modals.js';
import { sliceRouteSegment } from './routeLibrary.js';
import {
  formatDateKey,
  getSessionDurationSeconds,
  getSessionAscent,
  getCompletedSessions,
  aggregateSessionMetrics,
  formatActiveDuration,
} from './sessionMetrics.js';
import { t, getLanguage, subscribeLanguageChange } from './i18n.js';
import {
  createHeartRateZoneBuckets,
  getHeartRateZoneIndex,
} from './hrZones.js';

// ──────────────────────────────────────────────
// Helpers internos
// ──────────────────────────────────────────────

// Las métricas puras de sesiones viven en ./sessionMetrics.js

function getWeekStartMonday(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  d.setHours(0, 0, 0, 0);
  return d;
}

function calculateNormalizedPowerFromValues(values) {
  if (values.length < 30) {
    return values.reduce((a, b) => a + b, 0) / values.length || 0.0;
  }
  const rollingAverages = [];
  for (let i = 29; i < values.length; i++) {
    const sum = values.slice(i - 29, i + 1).reduce((a, b) => a + b, 0);
    rollingAverages.push(Math.pow(sum / 30.0, 4.0));
  }
  const avgPowers4 = rollingAverages.reduce((a, b) => a + b, 0) / rollingAverages.length;
  return Math.pow(avgPowers4, 0.25);
}

function historyMenuIcon(paths) {
  return `<svg class="history-more-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
}

const HISTORY_MENU_ICONS = {
  rename: historyMenuIcon('<path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>'),
  csv: historyMenuIcon('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>'),
  fit: historyMenuIcon('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><polyline points="9 15 11 17 15 13"/>'),
  delete: historyMenuIcon('<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>'),
};

// ──────────────────────────────────────────────
// Calendario (estado local)
// ──────────────────────────────────────────────

let calendarCurrentMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let selectedCalendarDate = formatDateKey(new Date());
let calendarSessions = [];
let selectedComparisonIds = [];

function closeAllHistoryMenus() {
  document.querySelectorAll('.history-more.open').forEach((wrapper) => {
    wrapper.classList.remove('open');
    wrapper.querySelector('.history-more-btn')?.setAttribute('aria-expanded', 'false');
  });
}

document.addEventListener('click', closeAllHistoryMenus);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeAllHistoryMenus();
});

const SESSION_COMPARISON_METRICS = [
  { key: 'totalDistance', labelKey: 'statDistance', unit: ' km', decimals: 2 },
  { key: 'activeDuration', labelKey: 'historyMetricActiveTime', unit: ' s', decimals: 0 },
  { key: 'averagePower', labelKey: 'hudAvgPower', unit: ' W', decimals: 0 },
  { key: 'normalizedPower', labelKey: 'sumNP', unit: ' W', decimals: 0 },
  { key: 'averageHeartRate', labelKey: 'hudAvgHr', unit: ' bpm', decimals: 0 },
  { key: 'tss', labelKey: 'sumTss', unit: '', decimals: 0 },
  { key: 'ascent', labelKey: 'historyMetricAscent', unit: ' m', decimals: 0 },
];

function getComparisonMetricValue(session, key) {
  if (key === 'activeDuration') return getSessionDurationSeconds(session);
  if (key === 'ascent') {
    return getSessionAscent(session);
  }
  const value = Number(session[key]);
  return Number.isFinite(value) ? value : null;
}

function formatComparisonValue(value, metric) {
  if (value === null) return '—';
  if (metric.key === 'activeDuration') {
    const total = Math.floor(Math.max(0, value));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${value.toFixed(metric.decimals)}${metric.unit}`;
}

function formatComparisonDifference(value, metric) {
  if (value === null) return '—';
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  if (metric.key === 'activeDuration') {
    const total = Math.floor(Math.abs(value));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    return `${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${sign}${Math.abs(value).toFixed(metric.decimals)}${metric.unit}`;
}

function renderHistoryComparison(sessions) {
  const panel = document.getElementById('history-comparison');
  if (!panel) return;

  const selected = selectedComparisonIds
    .map((id) => sessions.find((session) => String(session.id) === id))
    .filter((session) => session && session.endTime);
  selectedComparisonIds = selected.map((session) => String(session.id));
  panel.replaceChildren();

  if (selected.length === 0) {
    panel.hidden = true;
    return;
  }
  panel.hidden = false;

  const heading = document.createElement('div');
  heading.className = 'history-comparison-heading';
  const title = document.createElement('h3');
  title.textContent = t('historyComparisonTitle');
  const clearButton = document.createElement('button');
  clearButton.className = 'btn btn-dark btn-sm';
  clearButton.type = 'button';
  clearButton.textContent = t('historyComparisonClear');
  clearButton.addEventListener('click', () => {
    selectedComparisonIds = [];
    void loadHistoryList();
  });
  heading.append(title, clearButton);
  panel.appendChild(heading);

  if (selected.length === 1) {
    const hint = document.createElement('p');
    hint.textContent = t('historyComparisonHint');
    panel.appendChild(hint);
    return;
  }

  const table = document.createElement('table');
  table.className = 'history-comparison-table';
  const header = document.createElement('thead');
  const headerRow = document.createElement('tr');
  [t('historyComparisonMetric'), ...selected.map((session) =>
    new Date(session.startTime).toLocaleString(getLanguage(), {
      dateStyle: 'short',
      timeStyle: 'short',
    })
  ), t('historyComparisonDifference')].forEach((label) => {
    const cell = document.createElement('th');
    cell.textContent = label;
    headerRow.appendChild(cell);
  });
  header.appendChild(headerRow);
  table.appendChild(header);

  const body = document.createElement('tbody');
  SESSION_COMPARISON_METRICS.forEach((metric) => {
    const values = selected.map((session) =>
      getComparisonMetricValue(session, metric.key)
    );
    const row = document.createElement('tr');
    const labelCell = document.createElement('th');
    labelCell.scope = 'row';
    labelCell.textContent = t(metric.labelKey);
    row.appendChild(labelCell);
    values.forEach((value) => {
      const cell = document.createElement('td');
      cell.textContent = formatComparisonValue(value, metric);
      row.appendChild(cell);
    });
    const differenceCell = document.createElement('td');
    const difference = values.every((value) => value !== null)
      ? values[1] - values[0]
      : null;
    differenceCell.textContent =
      formatComparisonDifference(difference, metric);
    row.appendChild(differenceCell);
    body.appendChild(row);
  });
  table.appendChild(body);
  panel.appendChild(table);
}

// ──────────────────────────────────────────────
// Historial
// ──────────────────────────────────────────────

export async function loadHistoryList() {
  if (!state.currentUser) return;
  try {
    const sessions = await DbManager.getAllSessions(state.currentUser.id);
    const container = document.getElementById('history-items-container');
    if (!container) return;
    container.innerHTML = '';
    renderHistoryComparison(sessions);

    if (sessions.length === 0) {
      container.innerHTML = `
        <div class="glass-card" style="text-align: center; padding: 40px; color: var(--text-secondary);">
          ${t('historyEmptyProfile')}
        </div>
      `;
      return;
    }

    sessions.forEach((s) => {
      const date = new Date(s.startTime).toLocaleDateString(getLanguage(), {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      });
      const totalDuration = s.endTime
        ? new Date(s.endTime - s.startTime).toISOString().substr(11, 8)
        : '00:00:00';
      const activeDuration = Number.isFinite(Number(s.activeDuration))
        ? new Date(Number(s.activeDuration) * 1000).toISOString().substr(11, 8)
        : totalDuration;
      const sessionMode = s.mode || (s.gpxPath ? 'ROUTE' : 'MANUAL');
      const modeDetails = {
        ROUTE: { label: t('modeRouteLabel'), className: 'route' },
        MANUAL: { label: t('modeManualLabel'), className: 'manual' },
        ERG: { label: t('historyModeErg'), className: 'erg' },
        TRADITIONAL: { label: t('historyModeTraditional'), className: 'traditional' },
      };
      const { label: modeText, className: modeClass } =
        modeDetails[sessionMode] || modeDetails.MANUAL;
      const routeName = s.routeName || s.gpxPath || t('modeRouteLabel');
      const isSelectedForComparison =
        selectedComparisonIds.includes(String(s.id));

      const card = document.createElement('div');
      card.className = 'glass-card history-item';
      card.innerHTML = `
        <div class="history-date-box">
          <span class="history-date">${date}</span>
          <span class="history-type ${modeClass}">${t('modeLabel', { mode: modeText })}${s.gpxPath ? ` <span class="history-route-name" id="history-route-name-${s.id}"></span>` : ''}</span>
        </div>
        <div class="history-details-row">
          <div class="history-stats-row">
            <div class="history-stat-unit">
              <span class="history-stat-label">${t('statDistance')}</span>
              <span class="history-stat-value">${(Number(s.totalDistance) || 0).toFixed(2)} km</span>
            </div>
            <div class="history-stat-unit">
              <span class="history-stat-label">${t('statActivity')}</span>
              <span class="history-stat-value">${activeDuration}</span>
            </div>
            <div class="history-stat-unit">
              <span class="history-stat-label">${t('statTotalSession')}</span>
              <span class="history-stat-value">${totalDuration}</span>
            </div>
            <div class="history-stat-unit">
              <span class="history-stat-label">${t('statAvgPower')}</span>
              <span class="history-stat-value">${Number(s.averagePower) || 0} W</span>
            </div>
          </div>
          <div class="history-actions">
            ${Array.isArray(s.routePoints) && s.routePoints.length > 0
              ? `<button class="btn btn-primary history-repeat-route" id="btn-repeat-${s.id}">${t('repeatRoute')}</button>`
              : ''}
            ${s.endTime
              ? `<button class="btn btn-secondary history-compare-session" data-session-id="${s.id}" aria-pressed="${isSelectedForComparison}">${isSelectedForComparison ? t('historyComparing') : t('historyCompare')}</button>`
              : ''}
            <div class="history-more">
              <button class="btn btn-dark history-more-btn" id="btn-more-${s.id}" aria-haspopup="menu" aria-expanded="false" aria-label="${t('historyMoreActionsAria')}">⋯</button>
              <div class="history-more-menu" role="menu" aria-labelledby="btn-more-${s.id}">
                ${s.gpxPath ? `<button class="history-more-item" role="menuitem" id="btn-rename-${s.id}">${HISTORY_MENU_ICONS.rename}${t('renameBtn')}</button>` : ''}
                <button class="history-more-item" role="menuitem" id="btn-export-csv-${s.id}">${HISTORY_MENU_ICONS.csv}${t('exportCsv')}</button>
                <button class="history-more-item" role="menuitem" id="btn-export-fit-${s.id}">${HISTORY_MENU_ICONS.fit}${t('exportFit')}</button>
                <button class="history-more-item danger" role="menuitem" id="btn-del-${s.id}" aria-label="${t('historyDeleteSessionAria')}">${HISTORY_MENU_ICONS.delete}${t('deleteBtn')}</button>
              </div>
            </div>
          </div>
        </div>
      `;

      const routeNameEl = card.querySelector(`#history-route-name-${s.id}`);
      if (routeNameEl) routeNameEl.textContent = `(${routeName})`;

      card.querySelector(`#btn-del-${s.id}`).onclick = (e) => {
        e.stopPropagation();
        deleteHistorySession(s.id);
      };
      const repeatButton = card.querySelector(`#btn-repeat-${s.id}`);
      if (repeatButton) {
        repeatButton.onclick = (e) => { e.stopPropagation(); repeatRouteFromHistory(s.id); };
      }
      card.querySelector(`#btn-export-csv-${s.id}`).onclick = (e) => {
        e.stopPropagation(); downloadSpecificHistoryCsv(s.id);
      };
      const fitButton = card.querySelector(`#btn-export-fit-${s.id}`);
      if (fitButton) {
        fitButton.onclick = (e) => { e.stopPropagation(); downloadSpecificHistoryFit(s.id); };
      }
      const renameButton = card.querySelector(`#btn-rename-${s.id}`);
      if (renameButton) {
        renameButton.onclick = (e) => { e.stopPropagation(); renameHistoryRoute(s.id); };
      }
      const moreWrapper = card.querySelector('.history-more');
      const moreButton = card.querySelector('.history-more-btn');
      const moreMenu = card.querySelector('.history-more-menu');
      moreButton.onclick = (e) => {
        e.stopPropagation();
        const willOpen = !moreWrapper.classList.contains('open');
        closeAllHistoryMenus();
        if (willOpen) {
          moreWrapper.classList.add('open');
          moreButton.setAttribute('aria-expanded', 'true');
        }
      };
      moreMenu.onclick = (e) => {
        e.stopPropagation();
        closeAllHistoryMenus();
      };
      const compareButton = card.querySelector('.history-compare-session');
      if (compareButton) {
        compareButton.onclick = (event) => {
          event.stopPropagation();
          const sessionId = String(s.id);
          if (selectedComparisonIds.includes(sessionId)) {
            selectedComparisonIds =
              selectedComparisonIds.filter((id) => id !== sessionId);
          } else if (selectedComparisonIds.length >= 2) {
            showToast(t('historyCompareLimit'), 'info');
            return;
          } else {
            selectedComparisonIds.push(sessionId);
          }
          void loadHistoryList();
        };
      }
      card.onclick = () => openHistoricalSessionSummary(s.id, 'history');
      container.appendChild(card);
    });
  } catch (e) {
    console.error(e);
  }
}

async function renameHistoryRoute(id) {
  try {
    const session = await DbManager.getSessionById(id);
    if (!session || !session.gpxPath) return;
    const currentName = session.routeName || session.gpxPath;
    const newName = prompt(t('routeNamePrompt'), currentName);
    if (newName === null) return;
    const routeName = sanitizeName(newName, 120);
    if (!routeName) { showToast(t('toast.routeNameEmpty'), 'warning'); return; }
    await DbManager.updateSession({ ...session, routeName });
    await loadHistoryList();
  } catch (error) {
    console.error('Error renombrando la ruta histórica:', error);
    showToast(t('toast.routeRenameFailed'), 'error');
  }
}

export async function deleteHistorySession(id) {
  const confirmDel = await showConfirm(t('confirmDeleteSession'));
  if (confirmDel) {
    try {
      await DbManager.deleteSession(id);
      await DbManager.deleteDataForSession(id);
      loadHistoryList();
    } catch (e) {
      console.error(e);
    }
  }
}

export async function repeatRouteFromHistory(id) {
  try {
    const session = await DbManager.getSessionById(id);
    if (!session || !Array.isArray(session.routePoints) || session.routePoints.length === 0) {
      showToast(t('toast.sessionNoReusableCopy'), 'info');
      return;
    }

    const points = session.routePoints.map((p) => ({ lat: Number(p.lat), lon: Number(p.lon) }));
    const elevations = Array.isArray(session.routeElevations)
      ? session.routeElevations.map(Number)
      : points.map(() => 0);
    const distances = Array.isArray(session.routeDistances)
      ? session.routeDistances.map(Number)
      : [];

    const totalRouteKm = distances.length > 0 ? distances[distances.length - 1] : 0;
    const completedKm = Number(session.totalDistance) || 0;
    const isCompleted = totalRouteKm <= 0 || completedKm >= (totalRouteKm - 0.4);

    let startKm = 0;
    const baseName = session.routeName || session.gpxPath || t('historyRouteHistorical', { id });

    if (!isCompleted && completedKm >= 0.2) {
      const choice = await promptResumeRoute({
        routeName: baseName,
        completedKm,
        totalRouteKm,
      });

      if (choice === 'cancel') return;
      if (choice === 'continue') {
        startKm = completedKm;
      }
    }

    state.currentMode = 'ROUTE';
    state.gpxFilename = session.gpxPath || `${t('historyRouteHistorical', { id })}.gpx`;
    state.routeLoadedFromHistory = true;

    // Cache original route
    state.originalRoute = {
      points,
      elevations,
      distances,
      name: baseName,
    };

    if (startKm > 0) {
      const segment = sliceRouteSegment({
        points,
        elevations,
        distances,
        startKm,
      });

      if (segment && segment.points.length >= 2) {
        state.routePoints = segment.points;
        state.routeElevations = segment.elevations;
        state.routeDistances = segment.distances;
        state.routeTotalAscent = segment.totalAscent;
        state.routeName = `${baseName} ${t('historyRouteContinuation', { start: segment.startKm.toFixed(1), end: segment.endKm.toFixed(1) })}`;
        state.currentRouteIndex = 0;
        state.routeSegmentOffsetKm = segment.startKm;
        state.routeOriginalTotalKm = segment.originalTotalKm;
        showToast(t('continueRouteFromKm', { km: segment.startKm.toFixed(1), remaining: segment.segmentDistance.toFixed(1) }), 'success');
      } else {
        state.routePoints = points;
        state.routeElevations = elevations;
        state.routeDistances = distances;
        state.routeTotalAscent = Number(session.routeTotalAscent) || 0;
        state.routeName = baseName;
        state.currentRouteIndex = 0;
        state.routeSegmentOffsetKm = 0;
        state.routeOriginalTotalKm = null;
      }
    } else {
      state.routePoints = points;
      state.routeElevations = elevations;
      state.routeDistances = distances;
      state.routeTotalAscent = Number(session.routeTotalAscent) || 0;
      state.routeName = baseName;
      state.currentRouteIndex = 0;
      state.routeSegmentOffsetKm = 0;
      state.routeOriginalTotalKm = null;
    }

    if (window._navigateTo) window._navigateTo('connections');
  } catch (error) {
    console.error('Error al repetir la ruta histórica:', error);
    showToast(t('toast.routeLoadFailed'), 'error');
  }
}

export async function openHistoricalSessionSummary(id, returnScreen = 'history') {
  try {
    const session = await DbManager.getSessionById(id);
    const telemetry = await DbManager.getSensorDataForSession(id);

    if (!session) { showToast(t('toast.sessionNotFound'), 'error'); return; }

    const totalDurationSeconds = session.endTime
      ? Math.max(0, (session.endTime - session.startTime) / 1000) : 0;
    const activeDurationSeconds = Number.isFinite(Number(session.activeDuration)) && Number(session.activeDuration) >= 0
      ? Number(session.activeDuration) : totalDurationSeconds;
    const duration = new Date(activeDurationSeconds * 1000).toISOString().substr(11, 8);
    const totalDuration = new Date(totalDurationSeconds * 1000).toISOString().substr(11, 8);

    const powers = telemetry.map((p) => Number(p.power) || 0);
    const speeds = telemetry.map((p) => Number(p.speed) || 0);
    const heartRates = telemetry.map((p) => Number(p.heartRate) || 0).filter((v) => v > 0);

    const avgPower = Number(session.averagePower) || 0;
    const maxPower = Number.isFinite(Number(session.maxPower)) ? Number(session.maxPower) : (powers.length > 0 ? Math.max(...powers) : 0);
    const avgHr = Number(session.averageHeartRate) || 0;
    const maxHr = Number.isFinite(Number(session.maxHeartRate)) ? Number(session.maxHeartRate) : (heartRates.length > 0 ? Math.max(...heartRates) : 0);
    const distance = Number(session.totalDistance) || 0;
    const avgSpeed = Number.isFinite(Number(session.averageSpeed)) ? Number(session.averageSpeed) : (activeDurationSeconds > 0 ? distance / (activeDurationSeconds / 3600) : 0);
    const maxSpeed = Number.isFinite(Number(session.maxSpeed)) ? Number(session.maxSpeed) : (speeds.length > 0 ? Math.max(...speeds) : 0);

    const ftp = state.currentUser ? state.currentUser.ftp : 200;
    const np = Number.isFinite(Number(session.normalizedPower))
      ? Number(session.normalizedPower)
      : Math.round(calculateNormalizedPowerFromValues(powers));
    const intensityFactor = Number.isFinite(Number(session.intensityFactor))
      ? Number(session.intensityFactor)
      : (ftp > 0 ? parseFloat((np / ftp).toFixed(2)) : 0);
    const tss = Number.isFinite(Number(session.tss))
      ? Number(session.tss)
      : (ftp > 0 ? Math.round((activeDurationSeconds * np * intensityFactor) / (ftp * 36)) : 0);

    const timeInPowerZones = [0, 0, 0, 0, 0, 0];
    const z = state.powerZones || [55, 75, 88, 95, 106];
    powers.forEach((power) => {
      const thresholds = z.map((v) => ftp * (v / 100));
      let zone = thresholds.findIndex((t) => power < t);
      if (zone === -1) zone = 5;
      timeInPowerZones[zone]++;
    });

    const maxHrForZones = Number(state.currentUser?.maxHeartRate) || 190;
    const timeInHrZones = createHeartRateZoneBuckets();
    telemetry.forEach((point) => {
      const zone = getHeartRateZoneIndex(point.heartRate, maxHrForZones, {
        boundaries: state.hrZones,
        restingHeartRate: state.currentUser?.restingHeartRate,
      });
      if (zone >= 0) timeInHrZones[zone]++;
    });

    state.lastSavedSessionId = id;
    state.summaryReturnScreen = returnScreen;

    // Delegamos el render al app.js que tiene acceso a ChartsManager
    if (window._renderSummaryMetrics) {
      window._renderSummaryMetrics({
        duration, totalDuration, distance, np, tss, intensityFactor,
        calories: Number.isFinite(Number(session.calories)) ? Number(session.calories) : Math.round(avgPower * (activeDurationSeconds / 3600) * 3.6),
        kilojoules: Number.isFinite(Number(session.kilojoules)) ? Number(session.kilojoules) : Math.round(avgPower * (activeDurationSeconds / 1000)),
        avgPower, maxPower, avgSpeed, maxSpeed, avgHr, maxHr, timeInPowerZones,
        timeInHrZones,
      });
    }
    if (window._navigateTo) window._navigateTo('summary');
    if (window._renderSummaryRoute) window._renderSummaryRoute(session, distance);
  } catch (e) {
    console.error('Error loading historical session summary:', e);
    showToast(t('toast.summaryOpenFailed'), 'error');
  }
}

export async function checkPendingSessions() {
  if (!state.currentUser) return;
  const sessions = await DbManager.getAllSessions(state.currentUser.id);
  const pending = sessions.find((s) => !s.endTime);
  if (pending) {
    if (await showConfirm(
      t('recoverSessionPrompt'),
      t('recoverSessionBtn'), 'primary'
    )) {
      pending.endTime = Date.now();
      await DbManager.updateSession(pending);
      showToast(t('toast.sessionRecovered'), 'success');
    } else {
      await DbManager.deleteSession(pending.id);
      await DbManager.deleteDataForSession(pending.id);
    }
  }
}

// ──────────────────────────────────────────────
// Descargas desde historial
// ──────────────────────────────────────────────

export async function downloadSpecificHistoryCsv(id) {
  try {
    const session = await DbManager.getSessionById(id);
    const data = await DbManager.getSensorDataForSession(id);
    if (!session || data.length === 0) { showToast(t('toast.exportNoTelemetryData'), 'warning'); return; }
    const userName = state.currentUser ? state.currentUser.name : t('unknownUser');
    if (!GpxManager.exportSessionCsv(session, data, userName)) {
      showToast(t('toast.exportCsvFailed'), 'error');
    }
  } catch (error) {
    console.error('Error exportando CSV histórico:', error);
    showToast(t('toast.exportCsvFailed'), 'error');
  }
}

export async function downloadSpecificHistoryFit(id) {
  try {
    const session = await DbManager.getSessionById(id);
    const data = await DbManager.getSensorDataForSession(id);
    if (!session || data.length === 0) { showToast(t('toast.exportNoTelemetryData'), 'warning'); return; }
    const userName = state.currentUser ? state.currentUser.name : t('unknownUser');
    if (!GpxManager.exportSessionFit(session, data, userName)) {
      showToast(t('toast.exportFitFailed'), 'error');
    }
  } catch (error) {
    console.error('Error exportando FIT histórico:', error);
    showToast(t('toast.exportFitFailed'), 'error');
  }
}

// ──────────────────────────────────────────────
// Estadísticas y Calendario de Entrenamiento
// ──────────────────────────────────────────────

function renderPeriodSummaryMetrics(container, sessions) {
  if (!container) return;
  const metrics = aggregateSessionMetrics(sessions);
  container.replaceChildren();
  [
    [t('historyPeriodSessions'), String(metrics.sessions)],
    [t('statDistance'), `${metrics.distance.toFixed(1)} km`],
    [t('historyMetricActiveTime'), formatActiveDuration(metrics.duration)],
    [t('hudElevation'), `${Math.round(metrics.ascent)} m`],
  ].forEach(([label, value]) => {
    const item = document.createElement('div');
    item.className = 'training-summary-metric';
    const strong = document.createElement('strong');
    strong.textContent = value;
    const span = document.createElement('span');
    span.textContent = label;
    item.append(strong, span);
    container.append(item);
  });
}

function renderSelectedDaySessions(sessions) {
  const heading = document.getElementById('training-selected-day-heading');
  const container = document.getElementById('training-selected-day-sessions');
  if (!heading || !container) return;

  const [y, m, d] = selectedCalendarDate.split('-').map(Number);
  const selectedDateObj = new Date(y, m - 1, d);
  const selectedDateText = selectedDateObj.toLocaleDateString(getLanguage(), {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  heading.textContent = t('historySessionsOfDay', { date: selectedDateText });

  const daySessions = sessions
    .filter((s) => formatDateKey(new Date(Number(s.startTime))) === selectedCalendarDate)
    .sort((a, b) => Number(a.startTime) - Number(b.startTime));

  container.replaceChildren();
  if (daySessions.length === 0) {
    const p = document.createElement('p');
    p.className = 'training-calendar-empty';
    p.textContent = t('historyNoSessionsDay');
    container.append(p);
    return;
  }

  daySessions.forEach((session) => {
    const article = document.createElement('article');
    article.className = 'training-day-session';
    article.style.cursor = 'pointer';
    article.setAttribute('role', 'button');
    article.setAttribute('tabindex', '0');
    article.title = t('historyOpenSessionTitle');

    const details = document.createElement('div');
    details.className = 'training-day-session-details';
    const strong = document.createElement('strong');
    strong.textContent = session.routeName || (session.gpxPath ? t('modeRouteLabel') : t('historyManualSession'));
    const timeSpan = document.createElement('span');
    timeSpan.textContent = new Date(Number(session.startTime)).toLocaleTimeString(getLanguage(), { hour: '2-digit', minute: '2-digit' });
    details.append(strong, timeSpan);

    const metricsDiv = document.createElement('div');
    metricsDiv.className = 'training-day-session-metrics';
    [
      `${(Number(session.totalDistance) || 0).toFixed(2)} km`,
      formatActiveDuration(getSessionDurationSeconds(session)),
      `${Math.round(getSessionAscent(session))} m+`,
    ].forEach((text) => {
      const sp = document.createElement('span');
      sp.textContent = text;
      metricsDiv.append(sp);
    });

    const actionSpan = document.createElement('span');
    actionSpan.style.color = 'var(--accent-green, #10b981)';
    actionSpan.style.fontWeight = '600';
    actionSpan.style.marginLeft = 'auto';
    actionSpan.textContent = t('historyViewDetail');
    metricsDiv.append(actionSpan);
    article.append(details, metricsDiv);

    const openSummary = () => openHistoricalSessionSummary(session.id, 'stats');
    article.addEventListener('click', openSummary);
    article.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSummary(); }
    });
    container.append(article);
  });
}

function renderTrainingCalendar() {
  const grid = document.getElementById('training-calendar-grid');
  const monthLabel = document.getElementById('training-calendar-month');
  if (!grid || !monthLabel) return;

  const year = calendarCurrentMonth.getFullYear();
  const month = calendarCurrentMonth.getMonth();
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);
  const firstDayWeekdayOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const startDate = new Date(year, month, 1 - firstDayWeekdayOffset);
  const totalDaysToShow = Math.ceil((firstDayWeekdayOffset + lastDayOfMonth.getDate()) / 7) * 7;
  const completedSessions = getCompletedSessions(calendarSessions);

  const rawMonthName = firstDayOfMonth.toLocaleDateString(getLanguage(), { month: 'long', year: 'numeric' });
  monthLabel.textContent = rawMonthName.charAt(0).toLocaleUpperCase(getLanguage()) + rawMonthName.slice(1);

  const monthSessions = completedSessions.filter((s) => {
    const d = new Date(Number(s.startTime));
    return d.getFullYear() === year && d.getMonth() === month;
  });
  renderPeriodSummaryMetrics(document.getElementById('training-month-summary'), monthSessions);

  const [y, m, d] = selectedCalendarDate.split('-').map(Number);
  const selectedDateObj = new Date(y, m - 1, d);
  const weekStart = getWeekStartMonday(selectedDateObj);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);

  const weekSessions = completedSessions.filter((s) => {
    const startTime = Number(s.startTime);
    return startTime >= weekStart.getTime() && startTime <= weekEnd.getTime();
  });
  const weekHeading = document.getElementById('training-week-heading');
  if (weekHeading) {
    weekHeading.textContent = t('historyWeekHeading', {
      start: weekStart.toLocaleDateString(getLanguage(), { day: 'numeric', month: 'short' }),
      end: weekEnd.toLocaleDateString(getLanguage(), { day: 'numeric', month: 'short' }),
    });
  }
  renderPeriodSummaryMetrics(document.getElementById('training-week-summary'), weekSessions);

  grid.replaceChildren();
  const weekdayFormatter = new Intl.DateTimeFormat(getLanguage(), { weekday: 'narrow' });
  const weekStartForLabels = getWeekStartMonday(new Date());
  for (let i = 0; i < 7; i++) {
    const weekdayDate = new Date(weekStartForLabels);
    weekdayDate.setDate(weekStartForLabels.getDate() + i);
    const sp = document.createElement('span');
    sp.className = 'training-calendar-weekday';
    sp.setAttribute('aria-hidden', 'true');
    sp.textContent = weekdayFormatter.format(weekdayDate);
    grid.append(sp);
  }

  const todayKey = formatDateKey(new Date());
  for (let i = 0; i < totalDaysToShow; i++) {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + i);
    const dateKey = formatDateKey(date);
    const daySessions = completedSessions.filter(
      (s) => formatDateKey(new Date(Number(s.startTime))) === dateKey
    );
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'training-calendar-day';
    btn.dataset.calendarDate = dateKey;
    btn.setAttribute('aria-pressed', String(dateKey === selectedCalendarDate));
    const dayAriaDate = date.toLocaleDateString(getLanguage(), {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
    btn.setAttribute('aria-label', daySessions.length
      ? `${dayAriaDate}, ${t('historySessionsCount', { count: daySessions.length })}`
      : dayAriaDate);

    if (date.getMonth() !== month) btn.classList.add('outside-month');
    if (dateKey === selectedCalendarDate) btn.classList.add('selected');
    if (dateKey === todayKey) btn.classList.add('today');

    const numSpan = document.createElement('span');
    numSpan.className = 'training-calendar-day-number';
    numSpan.textContent = String(date.getDate());
    btn.append(numSpan);

    if (daySessions.length > 0) {
      const actSpan = document.createElement('span');
      actSpan.className = 'training-calendar-day-activity';
      const totalKm = daySessions.reduce((acc, s) => acc + (Number(s.totalDistance) || 0), 0);
      actSpan.textContent = t('historyCalendarDayActivity', { sessions: daySessions.length, km: totalKm.toFixed(0) });
      btn.append(actSpan);
    }
    btn.addEventListener('click', () => selectTrainingCalendarDate(dateKey));
    grid.append(btn);
  }
  renderSelectedDaySessions(completedSessions);
}

function setTrainingCalendarYear(year) {
  const current = calendarCurrentMonth;
  let newYear = year;
  let newMonth = current.getMonth();
  if (newMonth === 11) newMonth = 0;
  calendarCurrentMonth = new Date(newYear, newMonth, 1);
  const [y, m, d] = selectedCalendarDate.split('-').map(Number);
  const sel = new Date(y, m - 1, d);
  if (sel.getFullYear() !== newYear) {
    sel.setFullYear(newYear, newMonth, Math.min(d, 28));
  }
  selectedCalendarDate = formatDateKey(sel);
  renderTrainingCalendar();
}

export function changeTrainingCalendarMonth(delta) {
  const [y, m, d] = selectedCalendarDate.split('-').map(Number);
  const currentSelDate = new Date(y, m - 1, d);
  calendarCurrentMonth = new Date(calendarCurrentMonth.getFullYear(), calendarCurrentMonth.getMonth() + delta, 1);
  const maxDaysInNewMonth = new Date(calendarCurrentMonth.getFullYear(), calendarCurrentMonth.getMonth() + 1, 0).getDate();
  currentSelDate.setFullYear(calendarCurrentMonth.getFullYear(), calendarCurrentMonth.getMonth(), Math.min(currentSelDate.getDate(), maxDaysInNewMonth));
  selectedCalendarDate = formatDateKey(currentSelDate);
  renderTrainingCalendar();
}

export function selectTrainingCalendarDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  selectedCalendarDate = dateKey;
  calendarCurrentMonth = new Date(dateObj.getFullYear(), dateObj.getMonth(), 1);
  renderTrainingCalendar();
}

export function goToTrainingCalendarToday() {
  selectTrainingCalendarDate(formatDateKey(new Date()));
}

async function updateStatsForYear(year, sessions) {
  const yearSessions = sessions.filter(
    (s) => new Date(Number(s.startTime)).getFullYear() === year
  );

  let totalDist = 0.0;
  let totalMillis = 0;
  let maxPowerVal = 0;
  let yearAscent = 0;
  let yearTotalPower = 0;
  let yearPowerCount = 0;
  let yearMaxPower = 0;

  for (const s of yearSessions) {
    totalDist += Number(s.totalDistance) || 0;
    if (s.endTime) totalMillis += Number(s.endTime) - Number(s.startTime);

    const data = await DbManager.getSensorDataForSession(s.id);
    const powers = data.map((d) => d.power || 0);
    if (powers.length > 0) {
      const localMax = Math.max(...powers);
      if (localMax > yearMaxPower) yearMaxPower = localMax;
    }

    const sessionAscent = getSessionAscent(s);
    yearAscent += sessionAscent;

    const power = Number(s.averagePower) || 0;
    if (power > 0) { yearTotalPower += power; yearPowerCount++; }

    const sessionMaxPower = data.length > 0 ? Math.max(...powers) : power;
    if (sessionMaxPower > yearMaxPower) yearMaxPower = sessionMaxPower;
  }

  // Máximo histórico global (todos los años)
  for (const s of sessions) {
    const data = await DbManager.getSensorDataForSession(s.id);
    const powers = data.map((d) => d.power || 0);
    if (powers.length > 0) {
      const localMax = Math.max(...powers);
      if (localMax > maxPowerVal) maxPowerVal = localMax;
    }
  }

  const totalHours = Math.floor(totalMillis / 3600000);
  const totalMinutes = Math.floor((totalMillis % 3600000) / 60000);
  const yearAvgPower = yearPowerCount > 0 ? Math.round(yearTotalPower / yearPowerCount) : 0;
  const avgSpeed = totalMillis > 0 ? (totalDist / (totalMillis / 3600000)) : 0;

  const sCountEl = document.getElementById("stats-total-sessions");
  if (sCountEl) sCountEl.textContent = yearSessions.length;
  const sDistEl = document.getElementById("stats-total-distance");
  if (sDistEl) sDistEl.textContent = `${totalDist.toFixed(1)} km`;
  const sTimeEl = document.getElementById("stats-total-time");
  if (sTimeEl) sTimeEl.textContent = `${totalHours}h ${totalMinutes}m`;
  const sAvgSpeedEl = document.getElementById("stats-avg-speed");
  if (sAvgSpeedEl) sAvgSpeedEl.textContent = `${avgSpeed.toFixed(1)} km/h`;
  const sAvgPowerEl = document.getElementById("stats-avg-power");
  if (sAvgPowerEl) sAvgPowerEl.textContent = `${yearAvgPower} W`;
  const sMaxPowerYearEl = document.getElementById("stats-max-power-year");
  if (sMaxPowerYearEl) sMaxPowerYearEl.textContent = `${yearMaxPower} W`;
  const sYearAscentEl = document.getElementById("stats-year-ascent");
  if (sYearAscentEl) sYearAscentEl.textContent = `${Math.round(yearAscent)} m`;
  const sMaxPowerHistEl = document.getElementById("stats-max-power");
  if (sMaxPowerHistEl) sMaxPowerHistEl.textContent = `${maxPowerVal} W`;
}

// --- Year navigation state (hoisted to module scope to avoid listener accumulation) ---
let _yearNavCurrentYear = new Date().getFullYear();
let _yearNavSessions = [];
let _yearNavBound = false;

export async function loadProgressStats() {
  if (!state.currentUser) return;
  try {
    const sessions = await DbManager.getAllSessions(state.currentUser.id);
    calendarSessions = sessions;
    _yearNavSessions = sessions;
    renderTrainingCalendar();

    _yearNavCurrentYear = new Date().getFullYear();
    await updateStatsForYear(_yearNavCurrentYear, sessions);

    const prevYearBtn = document.getElementById('btn-stats-prev-year');
    const nextYearBtn = document.getElementById('btn-stats-next-year');
    const yearDisplay = document.querySelector('.year-display');

    if (prevYearBtn) prevYearBtn.setAttribute('aria-label', t('prevYearAria'));
    if (nextYearBtn) nextYearBtn.setAttribute('aria-label', t('nextYearAria'));
    if (yearDisplay) yearDisplay.textContent = _yearNavCurrentYear;
    if (prevYearBtn) prevYearBtn.disabled = _yearNavCurrentYear <= 2015;
    if (nextYearBtn) nextYearBtn.disabled = _yearNavCurrentYear >= 2100;

    // Bind year navigation listeners only once to avoid accumulation
    if (!_yearNavBound && prevYearBtn && nextYearBtn && yearDisplay) {
      _yearNavBound = true;
      prevYearBtn.addEventListener('click', async () => {
        if (_yearNavCurrentYear <= 2015) return;
        _yearNavCurrentYear -= 1;
        yearDisplay.textContent = _yearNavCurrentYear;
        prevYearBtn.disabled = _yearNavCurrentYear <= 2015;
        nextYearBtn.disabled = _yearNavCurrentYear >= 2100;
        await updateStatsForYear(_yearNavCurrentYear, _yearNavSessions);
        setTrainingCalendarYear(_yearNavCurrentYear);
      });
      nextYearBtn.addEventListener('click', async () => {
        if (_yearNavCurrentYear >= 2100) return;
        _yearNavCurrentYear += 1;
        yearDisplay.textContent = _yearNavCurrentYear;
        prevYearBtn.disabled = _yearNavCurrentYear <= 2015;
        nextYearBtn.disabled = _yearNavCurrentYear >= 2100;
        await updateStatsForYear(_yearNavCurrentYear, _yearNavSessions);
        setTrainingCalendarYear(_yearNavCurrentYear);
      });
    }
  } catch (e) {
    console.error(e);
    showToast(t('historyStatsLoadError'), "error");
  }
}

// Al cambiar de idioma, re-renderiza las pantallas dinámicas abiertas para que
// fechas, meses y etiquetas generadas usen el idioma nuevo.
subscribeLanguageChange(() => {
  if (document.getElementById('screen-history')?.classList.contains('active')) {
    void loadHistoryList();
  }
  if (document.getElementById('screen-stats')?.classList.contains('active')) {
    void loadProgressStats();
  }
});

// Exponer descarga desde historial globalmente (acceso desde index.html onclick)
window.downloadSpecificHistoryCsv = downloadSpecificHistoryCsv;
window.downloadSpecificHistoryFit = downloadSpecificHistoryFit;
