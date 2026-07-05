const LOG_LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };
const LEVEL = (process.env.FORGEPILOT_LOG_LEVEL || 'info').toLowerCase();

function log(level, msg, data) {
  if ((LOG_LEVELS[level] || 1) < (LOG_LEVELS[LEVEL] || 1)) return;
  const ts = new Date().toISOString();
  const line = data ? `${ts} [${level.toUpperCase()}] ${msg} ${JSON.stringify(data)}` : `${ts} [${level.toUpperCase()}] ${msg}`;
  if (level === 'error') process.stderr.write(line + '\n');
  else process.stdout.write(line + '\n');
}

module.exports = {
  debug: (msg, data) => log('debug', msg, data),
  info: (msg, data) => log('info', msg, data),
  warn: (msg, data) => log('warn', msg, data),
  error: (msg, data) => log('error', msg, data),
};
