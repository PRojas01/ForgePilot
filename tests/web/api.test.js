/**
 * Web API tests — tests the registry functions directly (no Express dependency).
 */
const path = require('path');
const registry = require(path.join(__dirname, '..', '..', 'web', 'api', 'registry'));

const passed = [];
const failed = [];

function check(condition, label) {
  if (condition) { passed.push(label); if (process.argv.includes('--verbose')) console.log(`  ✓ ${label}`); }
  else { failed.push(label); console.error(`  ✗ ${label}`); }
}

function runTests() {
  // Test getStats
  const stats = registry.getStats();
  check(stats.totalComponents >= 30, 'getStats returns totalComponents >= 30');
  check(typeof stats.totalTools === 'number', 'getStats has totalTools');
  check(stats.categories && typeof stats.categories === 'object', 'getStats has categories');
  check(typeof stats.categories.agents === 'number', 'getStats categories.agents is number');
  check(typeof stats.categories.mcps === 'number', 'getStats categories.mcps is number');

  // Test scanComponents
  const allComponents = registry.scanComponents();
  check(typeof allComponents === 'object', 'scanComponents returns object');
  check(allComponents.agents && allComponents.skills && allComponents.mcps, 'scanComponents has all categories');

  // Test category filtering via scanComponents
  const mcps = allComponents.mcps;
  check(Array.isArray(mcps), 'mcps is array');
  check(mcps.length >= 5, 'mcps has >= 5 items');

  // Test searchComponents
  const searchResults = registry.searchComponents('opcua');
  check(Array.isArray(searchResults), 'searchComponents returns array');
  check(searchResults.length > 0, 'searchComponents finds opcua');

  // Test getComponent
  const opcua = registry.getComponent('mcps', 'opcua');
  check(opcua !== null, 'getComponent finds mcps/opcua');
  check(opcua.name === 'opcua', 'getComponent returns correct name');
  check(opcua.category === 'mcps', 'getComponent returns correct category');
  check(opcua.files && opcua.files.length > 0, 'opcua has files list');

  // Test getComponent returns null for unknown
  const unknown = registry.getComponent('mcps', 'nonexistent');
  check(unknown === null, 'getComponent returns null for unknown component');

  // Test install info via component metadata
  check(opcua.installCommand === 'forgepilot install mcps opcua', 'installCommand is correct');

  // Test specific components exist
  const modbus = registry.getComponent('mcps', 'modbus');
  check(modbus !== null, 'modbus mcps exists');
  const mqtt = registry.getComponent('mcps', 'mqtt');
  check(mqtt !== null, 'mqtt mcps exists');
  const s7 = registry.getComponent('mcps', 's7');
  check(s7 !== null, 's7 mcps exists');

  // Test agents exist
  const indAuto = registry.getComponent('agents', 'industrial-automation');
  check(indAuto !== null, 'industrial-automation agent exists');
  const qc = registry.getComponent('agents', 'quality-control');
  check(qc !== null, 'quality-control agent exists');

  // Test skills exist
  const plc = registry.getComponent('skills', 'plc-programming');
  check(plc !== null, 'plc-programming skill exists');
  const scada = registry.getComponent('skills', 'scada-systems');
  check(scada !== null, 'scada-systems skill exists');

  // Test CATEGORIES export
  check(Array.isArray(registry.CATEGORIES), 'CATEGORIES is array');
  check(registry.CATEGORIES.length >= 7, 'CATEGORIES has >= 7 entries');

  console.log(`\n═══════════════════════════════════════`);
  console.log(`  Web API Passed: ${passed.length}   Failed: ${failed.length}`);
  console.log(`═══════════════════════════════════════\n`);
  process.exit(failed.length > 0 ? 1 : 0);
}

runTests();
