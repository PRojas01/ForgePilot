/**
 * Notification Action — Routes alerts to multiple channels (console, webhook, email).
 * Used by alarm-management and production-tracking hooks.
 *
 * Config (via components/settings/notifications.json):
 *   { channels: ['console', 'webhook', 'email'], webhookUrl, emailTo[] }
 */

const { readFileSync, existsSync } = require('fs');
const path = require('path');
const { sendEmail, alertOperators } = require('../email/action');

let _config = null;
function getConfig() {
  if (_config) return _config;
  const cfgPath = path.join(__dirname, '..', '..', 'settings', 'notifications.json');
  if (existsSync(cfgPath)) {
    try { _config = JSON.parse(readFileSync(cfgPath, 'utf-8')); } catch { _config = null; }
  }
  _config = _config || { channels: ['console'] };
  return _config;
}

const SEVERITY_COLORS = { critical: '🔴', high: '🟠', medium: '🟡', low: '🟢' };
const SEVERITY_LEVELS = { critical: 4, high: 3, medium: 2, low: 1 };

function formatSlack(alert) {
  const icon = SEVERITY_COLORS[alert.severity] || '⚪';
  const blocks = [
    { type: 'header', text: { type: 'plain_text', text: `${icon} ${alert.title}` } },
    { type: 'section', fields: [
      { type: 'mrkdwn', text: `*Source:*\n${alert.source}` },
      { type: 'mrkdwn', text: `*Severity:*\n${alert.severity?.toUpperCase()}` },
      { type: 'mrkdwn', text: `*Time:*\n${alert.timestamp}` },
      ...(alert.lineId ? [{ type: 'mrkdwn', text: `*Line:*\n${alert.lineId}` }] : []),
    ]},
    { type: 'section', text: { type: 'mrkdwn', text: alert.message } },
    ...(alert.actions?.length ? [{ type: 'actions', elements: alert.actions.map(a => ({ type: 'button', text: { type: 'plain_text', text: a.label }, action_id: a.action })) }] : []),
  ];
  return { blocks };
}

function formatTeams(alert) {
  const themeColor = { critical: 'FF0000', high: 'FF8C00', medium: 'FFD700', low: '00B000' }[alert.severity] || '0078D4';
  return {
    '@type': 'MessageCard',
    '@context': 'https://schema.org/extensions',
    themeColor,
    summary: `${alert.severity?.toUpperCase()}: ${alert.title}`,
    title: alert.title,
    sections: [{ activityTitle: alert.message, facts: [
      { name: 'Source', value: alert.source },
      { name: 'Severity', value: alert.severity?.toUpperCase() || 'N/A' },
      { name: 'Time', value: alert.timestamp },
      ...(alert.lineId ? [{ name: 'Line', value: alert.lineId }] : []),
    ]}],
  };
}

async function notify(alert) {
  const cfg = getConfig();
  const channels = cfg.channels || ['console'];
  const results = {};

  if (alert.severity && SEVERITY_LEVELS[alert.severity] >= (SEVERITY_LEVELS[cfg.minSeverity] || 1)) {
    if (channels.includes('console')) {
      const icon = SEVERITY_COLORS[alert.severity] || '⚪';
      console.log(`${icon} [NOTIF:${alert.source}] ${alert.title}`);
      console.log(`    ${alert.message}`);
      results.console = true;
    }

    if (channels.includes('webhook') && cfg.webhookUrl) {
      try {
        const payload = cfg.webhookFormat === 'slack' ? formatSlack(alert) : formatTeams(alert);
        const resp = await fetch(cfg.webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        results.webhook = { ok: resp.ok, status: resp.status };
      } catch (e) {
        results.webhook = { ok: false, error: e.message };
      }
    }

    if (channels.includes('email') && (cfg.emailTo?.length || cfg.enabled)) {
      results.email = await alertOperators({
        subject: alert.title,
        body: `${alert.message}\n\nSource: ${alert.source}\nSeverity: ${alert.severity}\nTime: ${alert.timestamp}`,
        severity: alert.severity,
        source: alert.source,
        plantId: alert.plantId,
      });
    }
  } else {
    if (channels.includes('console')) {
      console.log(`[NOTIF:debug] ${alert.title} (severity=${alert.severity} below threshold)`);
      results.console = true;
    }
  }

  return { notified: true, channels, results, alertId: alert.id };
}

async function notifyAlarm({ alarmId, severity, message, source, lineId }) {
  return notify({
    id: `alarm-${alarmId}`,
    title: `[${severity?.toUpperCase()}] Alarm: ${alarmId}`,
    message,
    severity,
    source: source || 'alarm-management',
    lineId,
    timestamp: new Date().toISOString(),
  });
}

async function notifyBatchComplete({ batchId, product, yield_pct, lineId }) {
  return notify({
    id: `batch-${batchId}`,
    title: `Batch ${batchId} Complete`,
    message: `Batch ${batchId} for ${product} finished with ${yield_pct}% yield.`,
    severity: yield_pct < 90 ? 'high' : 'medium',
    source: 'production-tracking',
    lineId,
    timestamp: new Date().toISOString(),
  });
}

async function notifySafetyAlert({ type, description, area, severity }) {
  return notify({
    id: `safety-${Date.now()}`,
    title: `Safety Alert: ${type} in ${area}`,
    message: `${type}: ${description}`,
    severity: severity || 'high',
    source: 'safety-management',
    lineId: area,
    timestamp: new Date().toISOString(),
  });
}

async function notifyOEEAlert({ lineId, oee, target }) {
  return notify({
    id: `oee-${lineId}-${Date.now()}`,
    title: `OEE Alert: ${lineId}`,
    message: `Line ${lineId} OEE is ${(oee * 100).toFixed(1)}% (target: ${(target * 100).toFixed(1)}%)`,
    severity: oee < 0.65 ? 'critical' : oee < 0.75 ? 'high' : 'medium',
    source: 'oee-monitoring',
    lineId,
    timestamp: new Date().toISOString(),
  });
}

module.exports = { notify, notifyAlarm, notifyBatchComplete, notifySafetyAlert, notifyOEEAlert };