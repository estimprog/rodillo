// js/session/gearResistance.js
// Pendiente que se envía al rodillo para una pendiente base dada, compensando
// el desarrollo de la marcha virtual activa y la velocidad del volante.
import {
  DEFAULT_VIRTUAL_GEAR,
  calculateVirtualResistanceSlope,
} from "../modules/virtualGears.js";

export function createGearResistance({ state, routeSimulation }) {
  function getGearAdjustedSlope(baseSlope, gear = null) {
    const activeGear = gear ?? (state.virtualGearsEnabled
      ? state.virtualGear
      : DEFAULT_VIRTUAL_GEAR);
    return routeSimulation.coerceSlope(
      calculateVirtualResistanceSlope(baseSlope, activeGear, {
        flywheelSpeedKph: Number(state._lastRealSpeed) || 0,
        userWeight: state.currentUser?.weight || 75,
      }),
    );
  }

  return { getGearAdjustedSlope };
}
