/**
 * Email Action — Sends email notifications via SMTP or API.
 * Used by hooks to alert operators, managers, and stakeholders.
 *
 * Config (via components/settings/email.json):
 *   { transport: 'smtp', host, port, user, pass, from, to[] }
 *   { transport: 'api', provider: 'sendgrid'|'mailgun', apiKey, from, to[] }
 *   { transport: 'none' } — disabled (logs only in dev)
 */

const { readFileSync, existsSync } = require('fs');
const path = require('path');

let _config = null;
function getConfig() {
  if (_config) return _config;
  const cfgPath = path.join(__dirname, '..', '..', 'settings', 'email.json');
  if (existsSync(cfgPath)) {
    try { _config = JSON.parse(readFileSync(cfgPath, 'utf-8')); } catch { _config = {}; }
  }
  _config = _config || {};
  return _config;
}

function buildSMTPTransport(cfg) {
  try {
    const nodemailer = require('nodemailer');
    return nodemailer.createTransport({
      host: cfg.host || 'localhost',
      port: cfg.port || 587,
      secure: cfg.port === 465,
      auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
    });
  } catch {
    return null;
  }
}

async function sendEmail({ to, subject, body, html, cc, bcc, attachments }) {
  const cfg = getConfig();
  const recipients = Array.isArray(to) ? to : (to ? [to] : cfg.to || []);
  if (recipients.length === 0) return { sent: false, reason: 'no-recipients' };

  const envelope = {
    from: cfg.from || 'ForgePilot <noreply@factory.local>',
    to: recipients,
    cc: cc || undefined,
    bcc: bcc || undefined,
    subject: `[ForgePilot] ${subject}`,
    text: body,
    html: html || `<p>${body}</p>`,
    attachments: attachments || undefined,
  };

  if (cfg.transport === 'none' || cfg.enabled === false) {
    console.log('[Email:dev]', JSON.stringify(envelope, null, 2));
    return { sent: true, mode: 'dev-logged', envelope };
  }

  if (cfg.transport === 'api') {
    return sendViaAPI(cfg, envelope);
  }

  const transport = buildSMTPTransport(cfg);
  if (!transport) {
    console.log('[Email:dev]', JSON.stringify(envelope, null, 2));
    return { sent: false, reason: 'nodemailer-unavailable', envelope };
  }

  try {
    const info = await transport.sendMail(envelope);
    return { sent: true, messageId: info.messageId, envelope };
  } catch (err) {
    console.error('[Email] SMTP error:', err.message);
    return { sent: false, reason: err.message, envelope };
  }
}

async function sendViaAPI(cfg, envelope) {
  const { provider, apiKey } = cfg;
  if (provider === 'sendgrid' && apiKey) {
    try {
      const resp = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          personalizations: [{ to: envelope.to.map(e => ({ email: e })), subject: envelope.subject }],
          from: { email: envelope.from.match(/<(.+)>/)?.[1] || envelope.from },
          content: [{ type: 'text/plain', value: envelope.text }],
        }),
      });
      return { sent: resp.ok, status: resp.status, provider: 'sendgrid' };
    } catch (e) {
      return { sent: false, reason: e.message, provider: 'sendgrid' };
    }
  }
  if (provider === 'mailgun' && apiKey) {
    try {
      const domain = cfg.domain || 'factory.local';
      const resp = await fetch(`https://api.mailgun.net/v3/${domain}/messages`, {
        method: 'POST',
        headers: { Authorization: `Basic ${Buffer.from(`api:${apiKey}`).toString('base64')}` },
        formData: { from: envelope.from, to: envelope.to, subject: envelope.subject, text: envelope.text },
      });
      return { sent: resp.ok, status: resp.status, provider: 'mailgun' };
    } catch (e) {
      return { sent: false, reason: e.message, provider: 'mailgun' };
    }
  }
  return { sent: false, reason: 'unknown-api-provider' };
}

function alertOperators({ subject, body, severity, source, plantId }) {
  const cfg = getConfig();
  const opsEmails = cfg.operatorEmails || cfg.to || [];
  const supervisorEmails = cfg.supervisorEmails || [];
  const critical = severity === 'critical' || severity === 'high';

  const recipients = critical ? [...new Set([...opsEmails, ...supervisorEmails])] : opsEmails;
  return sendEmail({
    to: recipients,
    subject: `[${severity?.toUpperCase() || 'ALERT'}] ${subject}`,
    body: `${body}\n\nSource: ${source}\nPlant: ${plantId || 'N/A'}\nTime: ${new Date().toISOString()}`,
    html: `<html><body style="font-family:sans-serif">
<h2 style="color:${severity === 'critical' ? 'red' : severity === 'high' ? 'orange' : '#333'}">[${severity?.toUpperCase() || 'ALERT'}] ${subject}</h2>
<p>${body.replace(/\n/g, '<br>')}</p>
<hr><small>Source: ${source} | Plant: ${plantId || 'N/A'} | ${new Date().toISOString()}</small>
</body></html>`,
  });
}

function batchCompleteAlert({ batchId, product, qty, yield_pct, plantId }) {
  return alertOperators({
    subject: `Batch ${batchId} Complete — Yield ${yield_pct}%`,
    body: `Batch ${batchId} for product ${product} completed.\nQuantity: ${qty}\nYield: ${yield_pct}%\nStatus: ${yield_pct >= 97 ? '✅ Released' : yield_pct >= 95 ? '⚠️ Conditional Release' : '❌ Hold/Reject'}`,
    severity: yield_pct < 90 ? 'high' : 'medium',
    source: 'production-tracking',
    plantId,
  });
}

function safetyIncidentAlert({ incidentId, description, severity, area, plantId }) {
  return alertOperators({
    subject: `SAFETY INCIDENT ${incidentId} — ${area}`,
    body: `Safety incident ${incidentId} reported.\nArea: ${area}\nDescription: ${description}\nSeverity: ${severity}\nAction required: Investigate and update incident status.`,
    severity: 'critical',
    source: 'safety-management',
    plantId,
  });
}

module.exports = { sendEmail, alertOperators, batchCompleteAlert, safetyIncidentAlert };