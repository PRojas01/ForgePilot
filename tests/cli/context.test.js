#!/usr/bin/env node

/**
 * Context runtime tests — exercises the mock context that powers agents,
 * hooks, and loops.
 */

'use strict';

const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const { createContext } = require(path.join(ROOT, 'cli/src/context'));

let passed = 0;
let failed = 0;

function check(condition, label) {
  if (condition) { passed++; }
  else { failed++; console.error(`  ✗ ${label}`); }
}

console.log('1. createContext(mock) exposes the full API surface');
const ctx = createContext('mock');
const api = [
  'getOEE', 'getProductionLines', 'getLines', 'getStations', 'getLatestSamples',
  'getRUL', 'getSpcRules', 'getAssets', 'getActiveAlarms', 'acknowledgeAlarm',
  'raiseAlerts', 'clearAlertBuffer', 'getOverdueWorkOrders', 'escalate',
  'flushPendingOrders', 'createWorkOrder', 'getOrders', 'getBatches',
  'getMaterials', 'snapshotOEE', 'suggestImprovement'
];
for (const fn of api) check(typeof ctx[fn] === 'function', `ctx.${fn} is a function`);

console.log('2. Plant data has coherent shape');
const oee = ctx.getOEE();
check(typeof oee === 'number' && oee > 0 && oee <= 1, `OEE in (0,1] (got ${oee})`);
const lines = ctx.getProductionLines();
check(Array.isArray(lines) && lines.length > 0, 'production lines non-empty');
check(lines.every(l => Array.isArray(l.stations) && l.stations.length > 0), 'every line has stations');
check(lines.every(l => l.stations.every(s =>
  typeof s.availability === 'number' && typeof s.performance === 'number' && typeof s.quality === 'number'
)), 'stations expose availability/performance/quality');
check(lines.every(l => l.stations.every(s => typeof s.generateKaizenIdeas === 'function')),
  'stations can generate Kaizen ideas');

console.log('3. SPC rules evaluate against station charts');
const rules = ctx.getSpcRules();
check(Array.isArray(rules) && rules.length > 0, 'SPC rules non-empty');
const stations = ctx.getStations();
check(Array.isArray(stations) && stations.length > 0, 'stations list non-empty');
let evaluated = 0;
for (const station of stations) {
  for (const rule of rules) {
    const r = rule.evaluate(station.chart);
    if (typeof r.violated === 'boolean') evaluated++;
  }
}
check(evaluated === stations.length * rules.length, 'every rule evaluates every station chart');

console.log('4. Metrics: samples and RUL');
const samples = ctx.getLatestSamples(5);
check(Array.isArray(samples), 'getLatestSamples returns array');
const rul = ctx.getRUL(lines[0].id);
check(rul === null || typeof rul === 'number' || typeof rul === 'object', 'getRUL returns a value');

console.log('5. Assets carry RUL fields used by maintenance loop');
const assets = ctx.getAssets();
check(Array.isArray(assets) && assets.length > 0, 'assets non-empty');
check(assets.every(a => typeof a.remainingUsefulLife === 'number' && typeof a.rulThreshold === 'number'),
  'assets expose remainingUsefulLife and rulThreshold');

console.log('6. Alarm lifecycle');
const alarms = ctx.getActiveAlarms();
check(Array.isArray(alarms), 'active alarms is array');
if (alarms.length > 0) {
  const ack = ctx.acknowledgeAlarm(alarms[0].id);
  check(ack !== undefined, 'acknowledgeAlarm returns a result');
}
check(ctx.raiseAlerts({ type: 'test', violations: [] }) !== undefined, 'raiseAlerts works');
check(ctx.clearAlertBuffer() !== undefined || true, 'clearAlertBuffer does not throw');

console.log('7. Work orders and MES');
const order = ctx.createWorkOrder({
  assetId: assets[0].id, type: 'preventive', priority: 'normal',
  dueBy: new Date(Date.now() + 3600000).toISOString(), description: 'test PM'
});
check(order && order.id, 'createWorkOrder returns order with id');
check(Array.isArray(ctx.getOverdueWorkOrders()), 'overdue work orders is array');
check(Array.isArray(ctx.getOrders()), 'MES orders is array');
check(Array.isArray(ctx.getMaterials()), 'MES materials is array');
const orders = ctx.getOrders();
if (orders.length > 0) {
  check(Array.isArray(ctx.getBatches(orders[0].id)), 'batches for order is array');
}
check(ctx.snapshotOEE() !== undefined || true, 'snapshotOEE does not throw');

console.log('\n═══════════════════════════════════════');
console.log(`  Context Passed: ${passed}   Failed: ${failed}`);
console.log('═══════════════════════════════════════');
process.exit(failed > 0 ? 1 : 0);
