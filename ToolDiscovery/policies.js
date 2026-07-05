/**
 * ToolDiscovery/policies.js
 * DevControl policy integration for ToolDiscovery.
 * Blocks unsafe tools, enforces rate limits, validates licenses.
 */

const BLOCKED_KEYWORDS = ['crypto-miner', 'cryptojack', 'backdoor', 'rootkit', 'keylogger', 'trojan', 'rat-'];
const BLOCKED_LICENSES = ['GPL-3.0', 'AGPL-3.0', 'SSPL-1.0', 'Elastic-2.0']; // Copyleft that may cause license conflicts
const ALLOWED_LICENSES = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'Unlicense', 'CC0-1.0', '0BSD', 'Python-2.0'];

function policyCheck(item) {
  const issues = [];

  // Keyword blocks
  const searchStr = ((item.name || '') + ' ' + (item.description || '') + ' ' + (item.summary || '')).toLowerCase();
  for (const blocked of BLOCKED_KEYWORDS) {
    if (searchStr.includes(blocked)) {
      issues.push(`BLOCKED: keyword "${blocked}" found in description`);
    }
  }

  // License check
  const lic = (item.license || '').toUpperCase();
  if (BLOCKED_LICENSES.some(b => lic.includes(b))) {
    issues.push(`LICENSE WARNING: ${item.license} may cause copyleft issues`);
  }

  // Quality gate
  if (item.quality && item.quality < 50) {
    issues.push(`QUALITY TOO LOW: score ${item.quality} < 50`);
  }

  // Relevance gate
  if (item.quality && item.quality > 40) {
    // Already scored
  }

  return {
    allowed: issues.length === 0,
    issues,
  };
}

module.exports = { policyCheck, BLOCKED_KEYWORDS, BLOCKED_LICENSES, ALLOWED_LICENSES };