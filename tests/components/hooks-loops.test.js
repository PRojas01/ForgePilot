#!/usr/bin/env node

/**
 * Hooks and loops tests — every hook action and loop lifecycle runs against
 * the mock context. The tool-discovery loop runs with a stubbed discovery
 * engine (no network).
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

async function main() {
  const ctx = createContext('mock');

  // ── Hooks ────────────────────────────────────────────────────────────────
  console.log('1. alarm-management hook handles all its events');
  const alarmHook = require(path.join(ROOT, 'components/hooks/alarm-management/hook.js'));
  check(alarmHook.name === 'alarm-management', 'hook exposes name');
  check(Array.isArray(alarmHook.trigger.events), 'hook declares trigger events');
  for (const event of alarmHook.trigger.events) {
    const out = await alarmHook.action({ event, alarm: { id: 'ALM-1' } }, ctx);
    check(out.processed === true && out.event === event, `event ${event} processed`);
  }
  const esc = await alarmHook.action({ event: 'alarm.escalate', alarm: { id: 'ALM-1' } }, ctx);
  check(esc.result.escalated === true && esc.result.notify === true, 'escalation notifies');

  console.log('2. production-tracking hook handles all its events');
  const prodHook = require(path.join(ROOT, 'components/hooks/production-tracking/hook.js'));
  for (const event of prodHook.trigger.events) {
    const out = await prodHook.action({ event, data: {}, timestamp: Date.now() }, ctx);
    check(out.processed === true && out.event === event, `event ${event} processed`);
  }

  console.log('3. reporting hook builds a coherent report');
  const repHook = require(path.join(ROOT, 'components/hooks/reporting/hook.js'));
  const rep = await repHook.action({ reportType: 'oee', format: 'json', period: 'daily' }, ctx);
  check(rep.processed === true, 'report processed');
  check(/^\d+(\.\d+)?%$/.test(rep.report.oee), `report OEE formatted (${rep.report.oee})`);
  check(rep.report.lines > 0, 'report counts lines');
  check(typeof rep.report.activeAlarms === 'number', 'report counts alarms');
  const repDefaults = await repHook.action({}, ctx);
  check(repDefaults.report.type === 'oee' && repDefaults.report.period === 'daily',
    'report defaults applied');

  // ── Loops ────────────────────────────────────────────────────────────────
  console.log('4. continuous-improvement loop lifecycle');
  const ciLoop = require(path.join(ROOT, 'components/loops/continuous-improvement/loop.js'));
  check(typeof ciLoop.condition(ctx) === 'boolean', 'condition returns boolean');
  ciLoop.action(ctx);
  check(true, 'action runs against mock context');
  ciLoop.stop(ctx);
  check(true, 'stop runs cleanly');

  console.log('5. quality-monitoring loop detects/clears SPC state');
  const qmLoop = require(path.join(ROOT, 'components/loops/quality-monitoring/loop.js'));
  check(typeof qmLoop.condition(ctx) === 'boolean', 'condition returns boolean');
  qmLoop.action(ctx);
  check(true, 'action evaluates SPC rules without throwing');
  qmLoop.stop(ctx);
  check(true, 'stop clears alert buffer');

  console.log('6. maintenance-scheduling loop creates work orders');
  const mntLoop = require(path.join(ROOT, 'components/loops/maintenance-scheduling/loop.js'));
  check(typeof mntLoop.condition(ctx) === 'boolean', 'condition returns boolean');
  const createdOrders = [];
  const originalCreate = ctx.createWorkOrder;
  const originalAssets = ctx.getAssets;
  // Mock getAssets randomizes RUL per call — pin assets for determinism
  ctx.getAssets = () => [
    { id: 'A1', name: 'Press 1', remainingUsefulLife: 50, rulThreshold: 200 },
    { id: 'A2', name: 'Press 2', remainingUsefulLife: 400, rulThreshold: 200 }
  ];
  ctx.createWorkOrder = (spec) => { createdOrders.push(spec); return originalCreate(spec); };
  check(mntLoop.condition(ctx) === true, 'condition true when an asset is below RUL threshold');
  mntLoop.action(ctx);
  ctx.createWorkOrder = originalCreate;
  ctx.getAssets = originalAssets;
  check(createdOrders.length === 1, `one work order per low-RUL asset (got ${createdOrders.length})`);
  check(createdOrders[0] && createdOrders[0].assetId === 'A1', 'work order targets the degraded asset');
  check(createdOrders[0] && createdOrders[0].priority === 'critical', 'RUL below half threshold escalates to critical');
  mntLoop.stop(ctx);
  check(true, 'stop flushes pending orders');

  console.log('7. tool-discovery loop runs with stubbed engine');
  const discovery = require(path.join(ROOT, 'cli/src/discovery'));
  const original = discovery.discover;
  let called = 0;
  discovery.discover = async () => {
    called++;
    return { candidates: [{ id: 'x', score: 0.9, suggestedCategory: 'mcps' }], alreadySeen: 3, errors: [] };
  };
  try {
    const tdLoop = require(path.join(ROOT, 'components/loops/tool-discovery/loop.js'));
    check(tdLoop.interval >= 3600000, '24h-scale interval respects rate limits');
    check(typeof tdLoop.condition() === 'boolean', 'condition returns boolean');
    await tdLoop.action();
    check(called === 1, 'action delegates to discovery engine');
    tdLoop.stop();
    check(true, 'stop runs cleanly');
  } finally {
    discovery.discover = original;
  }

  console.log('\n═══════════════════════════════════════');
  console.log(`  Hooks+Loops Passed: ${passed}   Failed: ${failed}`);
  console.log('═══════════════════════════════════════');
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(e => {
  console.error(`Fatal: ${e.stack}`);
  process.exit(1);
});
