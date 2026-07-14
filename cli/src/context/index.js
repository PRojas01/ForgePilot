/**
 * Context Runtime — Factory for mock, mcp, and file modes.
 *
 * mock  — Generates synthetic but realistic plant data (default, always works)
 * mcp   — Connects to real MCP servers for live plant data
 * file  — Reads plant configuration from components/settings/*.json
 */

const { createPlantContext } = require('./plant');
const { createMetricsContext } = require('./metrics');
const { createAlarmContext } = require('./alarms');
const { createMESContext } = require('./mes');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

function createMockContext(config = {}) {
  const plant = createPlantContext('mock', config.plant);
  const metrics = createMetricsContext('mock', config.metrics);
  const alarms = createAlarmContext('mock', config.alarms);
  const mes = createMESContext('mock', config.mes);

  return buildContext({ plant, metrics, alarms, mes }, 'mock');
}

function createMCPContext(config = {}) {
  const { host = 'localhost', port = 8090 } = config.mcp || {};
  const baseURL = `http://${host}:${port}`;

  async function mcpQuery(tool, params = {}) {
    return new Promise((resolve, reject) => {
      const req = require('http').request(`${baseURL}/tools/${tool}`, { method: 'POST', headers: { 'Content-Type': 'application/json' } }, res => {
        let data = '';
        res.on('data', c => data += c);
        res.on('end', () => { try { resolve(JSON.parse(data)); } catch { reject(new Error('MCP response parse error')); } });
      });
      req.on('error', reject);
      req.write(JSON.stringify(params));
      req.end();
    });
  }

  const plant = {
    getOEE: () => mcpQuery('plant_oee').then(r => r.oee).catch(() => 0.75),
    getProductionLines: () => mcpQuery('plant_lines').then(r => r.lines || []).catch(() => []),
    getLines: () => mcpQuery('plant_lines').then(r => r.lines || []).catch(() => []),
    getStations: () => mcpQuery('plant_stations').then(r => r.stations || []).catch(() => []),
    getAssets: () => mcpQuery('plant_assets').then(r => r.assets || []).catch(() => []),
    getSpcRules: () => [],
  };

  const metrics = {
    getLatestSamples: (lineId, metric, limit) => mcpQuery('metrics_samples', { lineId, metric, limit }).then(r => r.samples || []).catch(() => []),
    getRUL: (lineId) => mcpQuery('metrics_rul', { lineId }).then(r => r.rul || 8760).catch(() => 8760),
  };

  const alarms = {
    getActiveAlarms: () => mcpQuery('alarms_active').then(r => r.alarms || []).catch(() => []),
    acknowledgeAlarm: (id) => mcpQuery('alarms_ack', { id }).then(r => r.ok).catch(() => false),
    raiseAlerts: (alert) => mcpQuery('alarms_raise', alert).then(r => r.ok).catch(() => false),
    getOverdueWorkOrders: () => mcpQuery('alarms_overdue_wo').then(r => r.workOrders || []).catch(() => []),
    clearAlertBuffer: () => {},
    escalate: (id) => mcpQuery('alarms_escalate', { id }).then(r => r.ok).catch(() => false),
    flushPendingOrders: () => {},
  };

  const mes = {
    finalizeBatch: (batchId, product, qty) => mcpQuery('mes_batch_complete', { batchId, product, qty }).catch(() => {}),
    updateStock: (product, qty) => mcpQuery('mes_update_stock', { product, qty }).catch(() => {}),
    createWorkOrder: (spec) => mcpQuery('mes_create_wo', spec).then(r => r.workOrder).catch(() => ({})),
    getOrders: () => mcpQuery('mes_orders').then(r => r.orders || []).catch(() => []),
    getBatches: (orderId) => mcpQuery('mes_batches', { orderId }).then(r => r.batches || []).catch(() => []),
    getMaterials: () => mcpQuery('mes_materials').then(r => r.materials || []).catch(() => []),
  };

  const base = buildContext({ plant, metrics, alarms, mes }, 'mcp');
  base._mcp = { host, port, online: false };
  base._query = mcpQuery;
  return base;
}

function createFileContext(config = {}) {
  // Handle pkg binary
  const baseDir = global.__forgepilot_pkg_base || path.join(__dirname, '..', '..');
  const settingsDir = path.join(baseDir, 'components', 'settings');
  const plant = createPlantContext('file', config);
  const metrics = createMetricsContext('file', config);
  const alarms = createAlarmContext('file', config);
  const mes = createMESContext('file', config);

  return buildContext({ plant, metrics, alarms, mes }, 'file');
}

function buildContext({ plant, metrics, alarms, mes }, mode) {
  return {
    plant,
    metrics,
    alarms,
    mes,
    getOEE: () => plant.getOEE(),
    getProductionLines: () => plant.getProductionLines(),
    getLines: () => plant.getLines(),
    getStations: () => plant.getStations(),
    getLatestSamples: (...a) => metrics.getLatestSamples(...a),
    getRUL: (id) => metrics.getRUL(id),
    getSpcRules: () => plant.getSpcRules?.() || [],
    getAssets: () => plant.getAssets?.() || [],
    getActiveAlarms: () => alarms.getActiveAlarms(),
    acknowledgeAlarm: (id) => alarms.acknowledgeAlarm(id),
    raiseAlerts: (data) => alarms.raiseAlerts(data),
    clearAlertBuffer: () => alarms.clearAlertBuffer?.(),
    getOverdueWorkOrders: () => alarms.getOverdueWorkOrders?.() || [],
    escalate: (id) => alarms.escalate?.(id),
    flushPendingOrders: () => alarms.flushPendingOrders?.(),
    createWorkOrder: (spec) => mes.createWorkOrder(spec),
    getOrders: () => mes.getOrders(),
    getBatches: (id) => mes.getBatches(id),
    getMaterials: () => mes.getMaterials(),
    snapshotOEE: () => plant.snapshotOEE?.() || null,
    suggestImprovement: (s) => { console.log('[Context] Improvement:', s); return true; },
    mode,
  };
}

function createContext(mode = 'mock', config = {}) {
  switch (mode) {
    case 'mock': return createMockContext(config);
    case 'mcp':  return createMCPContext(config);
    case 'file': return createFileContext(config);
    default:
      console.warn(`[Context] Unknown mode "${mode}" — falling back to mock`);
      return createMockContext(config);
  }
}

module.exports = { createContext };