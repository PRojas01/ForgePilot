/**
 * MES Action — Pushes production data to Manufacturing Execution System.
 * Supports REST API integration with popular MES platforms (Siemens MOM, Rockwell FTPC, etc.)
 *
 * Config (via components/settings/mes.json):
 *   { baseUrl, apiKey, plantId, timeout_ms }
 */

const { readFileSync, existsSync } = require('fs');
const path = require('path');

let _config = null;
function getConfig() {
  if (_config) return _config;
  const cfgPath = path.join(__dirname, '..', '..', 'settings', 'mes.json');
  if (existsSync(cfgPath)) {
    try { _config = JSON.parse(readFileSync(cfgPath, 'utf-8')); } catch { _config = {}; }
  }
  _config = _config || {};
  return _config;
}

async function mesRequest(method, endpoint, body) {
  const cfg = getConfig();
  const url = `${cfg.baseUrl || 'http://localhost:8080'}${endpoint}`;
  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${cfg.apiKey || 'dev-token'}`,
      'X-Plant-Id': cfg.plantId || 'PLANT-01',
    },
  };
  if (body) opts.body = JSON.stringify(body);
  try {
    const resp = await fetch(url, opts);
    const data = resp.status === 204 ? null : await resp.json().catch(() => null);
    return { ok: resp.ok, status: resp.status, data };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

async function pushBatchComplete({ batchId, product, quantity, quantityGood, yield_pct, lineId, timestamp }) {
  const cfg = getConfig();
  if (cfg.disabled) {
    console.log(`[MES:dev] batch.complete → ${batchId} (product=${product}, qty=${quantityGood}/${quantity}, yield=${yield_pct}%)`);
    return { pushed: true, mode: 'dev', batchId };
  }
  const result = await mesRequest('POST', '/api/v1/batches/complete', {
    batchId, product, quantity, quantityGood, yield_pct, lineId,
    completedAt: timestamp || new Date().toISOString(),
  });
  return { pushed: result.ok, ...result, batchId };
}

async function pushProductionEvent({ event, lineId, data, timestamp }) {
  const cfg = getConfig();
  if (cfg.disabled) {
    console.log(`[MES:dev] event ${event} on ${lineId}`);
    return { pushed: true, mode: 'dev', event, lineId };
  }
  const result = await mesRequest('POST', '/api/v1/events', { event, lineId, data, timestamp });
  return { pushed: result.ok, ...result, event, lineId };
}

async function pushAlarm({ alarmId, severity, message, source, acknowledgedAt, lineId }) {
  const cfg = getConfig();
  if (cfg.disabled) {
    console.log(`[MES:dev] alarm ${alarmId} [${severity}] ${message} from ${source}`);
    return { pushed: true, mode: 'dev', alarmId };
  }
  const result = await mesRequest('POST', '/api/v1/alarms', {
    alarmId, severity, message, source, acknowledgedAt, lineId,
    raisedAt: new Date().toISOString(),
  });
  return { pushed: result.ok, ...result, alarmId };
}

async function pushWorkOrder({ workOrder }) {
  const cfg = getConfig();
  if (cfg.disabled) {
    console.log(`[MES:dev] WO ${workOrder.id} → ${workOrder.status}`);
    return { pushed: true, mode: 'dev', workOrderId: workOrder.id };
  }
  const result = await mesRequest('POST', '/api/v1/work-orders', workOrder);
  return { pushed: result.ok, ...result, workOrderId: workOrder.id };
}

async function pushOEE({ lineId, oee, availability, performance, quality, timestamp }) {
  const cfg = getConfig();
  if (cfg.disabled) {
    console.log(`[MES:dev] OEE ${lineId}: ${(oee * 100).toFixed(1)}% (A=${(availability * 100).toFixed(1)}%, P=${(performance * 100).toFixed(1)}%, Q=${(quality * 100).toFixed(1)}%)`);
    return { pushed: true, mode: 'dev', lineId, oee };
  }
  const result = await mesRequest('POST', '/api/v1/oee', {
    lineId, oee, availability, performance, quality, timestamp: timestamp || new Date().toISOString(),
  });
  return { pushed: result.ok, ...result, lineId };
}

async function pushSafetyObservation({ observation }) {
  const cfg = getConfig();
  if (cfg.disabled) {
    console.log(`[MES:dev] Safety: ${observation.type} — ${observation.description}`);
    return { pushed: true, mode: 'dev' };
  }
  const result = await mesRequest('POST', '/api/v1/safety/observations', observation);
  return { pushed: result.ok, ...result };
}

async function getWorkOrderStatus(woId) {
  return mesRequest('GET', `/api/v1/work-orders/${woId}`);
}

async function getBatchesByLine(lineId) {
  return mesRequest('GET', `/api/v1/lines/${lineId}/batches`);
}

module.exports = {
  pushBatchComplete, pushProductionEvent, pushAlarm,
  pushWorkOrder, pushOEE, pushSafetyObservation,
  getWorkOrderStatus, getBatchesByLine,
};