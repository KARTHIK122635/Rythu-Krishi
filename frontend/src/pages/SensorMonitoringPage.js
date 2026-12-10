import { renderSensorSimulationControls, renderRealNodesTable } from "../components/admin/SensorMonitoring.js";

export function renderSensorMonitoringPage({ D, sim, crops, nodes, sensorSimMode }) {
  return `
    ${renderSensorSimulationControls({ D, sim, crops, sensorSimMode })}
    ${renderRealNodesTable({ nodes, simFeed: sim.feed })}
  `;
}
