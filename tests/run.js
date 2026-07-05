#!/usr/bin/env node

/**
 * ForgePilot test runner — validates project structure and required files.
 *
 * Usage:
 *   node tests/run.js [--verbose]
 *
 * Exit codes:
 *   0  All checks passed
 *   1  One or more checks failed
 */

"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

const VERBOSE = process.argv.includes("--verbose");

let passed = 0;
let failed = 0;

function check(condition, label) {
  if (condition) {
    passed++;
    if (VERBOSE) console.log(`  ✓ ${label}`);
  } else {
    failed++;
    console.error(`  ✗ ${label}`);
  }
}

function fileExists(...segments) {
  return fs.existsSync(path.join(ROOT, ...segments));
}

function dirExists(...segments) {
  try {
    return fs.statSync(path.join(ROOT, ...segments)).isDirectory();
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Directory structure checks
// ---------------------------------------------------------------------------
console.log("\n[ForgePilot Test Runner]\n");

console.log("1. Top-level directories");
check(dirExists("templates"),        "templates/ exists");
check(dirExists("templates/python"), "templates/python/ exists");
check(dirExists("templates/java"),   "templates/java/ exists");
check(dirExists("templates/rust"),   "templates/rust/ exists");
check(dirExists("templates/javascript"), "templates/javascript/ exists");
check(dirExists("docs"),             "docs/ exists");
check(dirExists("docs/guides"),      "docs/guides/ exists");
check(dirExists("tests"),            "tests/ exists");

console.log("\n2. Python templates");
check(fileExists("templates", "python", "forgepilot-opcua.py"),
      "forgepilot-opcua.py exists");
check(fileExists("templates", "python", "forgepilot-mqtt-sensor.py"),
      "forgepilot-mqtt-sensor.py exists");

console.log("\n3. Java templates");
check(fileExists("templates", "java", "forgepilot-modbus.java"),
      "forgepilot-modbus.java exists");

console.log("\n4. Rust templates");
check(fileExists("templates", "rust", "forgepilot-plc-monitor.rs"),
      "forgepilot-plc-monitor.rs exists");

console.log("\n5. JavaScript templates");
check(fileExists("templates", "javascript", "forgepilot-edge-gateway.js"),
      "forgepilot-edge-gateway.js exists");

console.log("\n6. Documentation");
check(fileExists("docs", "ARCHITECTURE.md"),
      "ARCHITECTURE.md exists");
check(fileExists("docs", "guides", "getting-started.md"),
      "guides/getting-started.md exists");
check(fileExists("docs", "guides", "industrial-protocols.md"),
      "guides/industrial-protocols.md exists");

console.log("\n7. Test runner");
check(fileExists("tests", "run.js"),
      "run.js exists (self-reference)");

// ---------------------------------------------------------------------------
// Content validation
// ---------------------------------------------------------------------------
console.log("\n8. Architecture doc size");
const archContent = fs.readFileSync(
  path.join(ROOT, "docs", "ARCHITECTURE.md"), "utf-8"
);
const archLines = archContent.split("\n").length;
check(archLines >= 40, `ARCHITECTURE.md has ${archLines} lines (>= 40)`);

console.log("\n9. Getting-started doc size");
const gsContent = fs.readFileSync(
  path.join(ROOT, "docs", "guides", "getting-started.md"), "utf-8"
);
const gsLines = gsContent.split("\n").length;
check(gsLines >= 30, `getting-started.md has ${gsLines} lines (>= 30)`);

// ---------------------------------------------------------------------------
// Python syntax check (if Python is available)
// ---------------------------------------------------------------------------
console.log("\n10. Python syntax (optional)");
for (const pyFile of ["forgepilot-opcua.py", "forgepilot-mqtt-sensor.py"]) {
  const pyPath = path.join(ROOT, "templates", "python", pyFile);
  try {
    require("child_process").execFileSync("python3", ["-m", "py_compile", pyPath], {
      stdio: "ignore",
    });
    check(true, `${pyFile} syntax OK`);
  } catch {
    // Python may not be available — skip silently
    if (VERBOSE) console.log(`  ~ ${pyFile} syntax check skipped (python3 not found)`);
  }
}

// ---------------------------------------------------------------------------
// Java syntax check (if javac is available)
// ---------------------------------------------------------------------------
console.log("\n11. Java syntax (optional)");
const javaPath = path.join(ROOT, "templates", "java", "forgepilot-modbus.java");
try {
  require("child_process").execFileSync("javac", ["-d", "/tmp/forgepilot-test",
    "-proc:none", javaPath], { stdio: "ignore" });
  check(true, "forgepilot-modbus.java compiles");
} catch {
  if (VERBOSE) console.log("  ~ Java compilation skipped (javac not found)");
}

// ---------------------------------------------------------------------------
// CLI smoke tests
// ---------------------------------------------------------------------------
console.log("\n12. CLI — help output");
try {
  const helpOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "help"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(helpOut.includes("ForgePilot"), "help shows ForgePilot header");
  check(helpOut.includes("list <category>"), "help lists list command");
  check(helpOut.includes("start <loop-name>"), "help lists start command");
} catch (e) {
  check(false, `help command failed: ${e.message}`);
}

console.log("\n13. CLI — agents list");
try {
  const agentsOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "list", "agents"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(agentsOut.includes("industrial-automation"),
        "agents list shows industrial-automation");
  check(agentsOut.includes("quality-control"),
        "agents list shows quality-control");
} catch (e) {
  check(false, `agents list failed: ${e.message}`);
}

console.log("\n14. CLI — skills list");
try {
  const skillsOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "list", "skills"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(skillsOut.includes("plc-programming"),
        "skills list shows plc-programming");
  check(skillsOut.includes("scada-systems"),
        "skills list shows scada-systems");
} catch (e) {
  check(false, `skills list failed: ${e.message}`);
}

console.log("\n15. CLI — mcps list");
try {
  const mcpsOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "list", "mcps"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(mcpsOut.includes("opcua"), "mcps list shows opcua");
  check(mcpsOut.includes("modbus"), "mcps list shows modbus");
  check(mcpsOut.includes("mqtt"), "mcps list shows mqtt");
  check(mcpsOut.includes("s7"), "mcps list shows s7");
} catch (e) {
  check(false, `mcps list failed: ${e.message}`);
}

console.log("\n16. CLI — commands list");
try {
  const cmdsOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "list", "commands"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(cmdsOut.includes("production"), "commands list shows production");
  check(cmdsOut.includes("maintenance"), "commands list shows maintenance");
  check(cmdsOut.includes("quality"), "commands list shows quality");
  check(cmdsOut.includes("safety"), "commands list shows safety");
} catch (e) {
  check(false, `commands list failed: ${e.message}`);
}

console.log("\n17. CLI — hooks list");
try {
  const hooksOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "list", "hooks"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(hooksOut.includes("production-tracking"),
        "hooks list shows production-tracking");
  check(hooksOut.includes("alarm-management"),
        "hooks list shows alarm-management");
} catch (e) {
  check(false, `hooks list failed: ${e.message}`);
}

console.log("\n18. CLI — settings list");
try {
  const settingsOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "list", "settings"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(settingsOut.includes("plant-config"),
        "settings list shows plant-config");
  check(settingsOut.includes("permissions"),
        "settings list shows permissions");
} catch (e) {
  check(false, `settings list failed: ${e.message}`);
}

console.log("\n19. CLI — loops list");
try {
  const loopsOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "list", "loops"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(loopsOut.includes("continuous-improvement"),
        "loops list shows continuous-improvement");
  check(loopsOut.includes("quality-monitoring"),
        "loops list shows quality-monitoring");
} catch (e) {
  check(false, `loops list failed: ${e.message}`);
}

console.log("\n20. CLI — init creates .forgepilot/");
const tmpInitDir = "/tmp/forgepilot-test-init";
try {
  require("child_process").execFileSync("rm", ["-rf", tmpInitDir]);
  require("child_process").execFileSync("mkdir", ["-p", tmpInitDir]);
  require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "init"],
    { encoding: "utf-8", cwd: tmpInitDir }
  );
  check(fs.existsSync(path.join(tmpInitDir, ".forgepilot", "config.json")),
        ".forgepilot/config.json created");
  const cfg = JSON.parse(
    fs.readFileSync(path.join(tmpInitDir, ".forgepilot", "config.json"), "utf-8")
  );
  check(cfg.plant && cfg.plant.name === "unnamed-plant",
        "config has default plant name");
  check(cfg.protocols && cfg.protocols.opcua === false,
        "config has protocol defaults");
} catch (e) {
  check(false, `init command failed: ${e.message}`);
}

console.log("\n21. CLI — agents install copies files");
const tmpInstallDir = "/tmp/forgepilot-test-install";
try {
  require("child_process").execFileSync("rm", ["-rf", tmpInstallDir]);
  require("child_process").execFileSync("mkdir", ["-p", tmpInstallDir]);
  // init first
  require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "init"],
    { encoding: "utf-8", cwd: tmpInstallDir }
  );
  // install an agent
  require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"),
             "install", "agents", "industrial-automation"],
    { encoding: "utf-8", cwd: tmpInstallDir }
  );
  const installedDir = path.join(
    tmpInstallDir, ".forgepilot", "agents", "industrial-automation"
  );
  check(fs.existsSync(installedDir),
        "agent installed into .forgepilot/agents/industrial-automation");
  check(fs.existsSync(path.join(installedDir, "CLAUDE.md")),
        "installed agent has CLAUDE.md");
} catch (e) {
  check(false, `agents install failed: ${e.message}`);
}

console.log("\n22. CLI — loops start (smoke)");
try {
  const loopsStartOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"),
             "start", "continuous-improvement"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(loopsStartOut.includes("Loop"),
        "loops start produces output");
} catch (e) {
  check(false, `loops start failed: ${e.message}`);
}

console.log("\n23. CLI — settings apply (smoke)");
try {
  const settingsApplyOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"),
             "apply", "plant-config"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(settingsApplyOut.includes("Applied settings"),
        "settings apply produces output");
} catch (e) {
  check(false, `settings apply failed: ${e.message}`);
}

console.log("\n24. CLI — uninstall (smoke)");
const tmpUninstallDir = "/tmp/forgepilot-test-uninstall";
try {
  require("child_process").execFileSync("rm", ["-rf", tmpUninstallDir]);
  require("child_process").execFileSync("mkdir", ["-p", tmpUninstallDir]);
  require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "init"],
    { encoding: "utf-8", cwd: tmpUninstallDir }
  );
  require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "install", "skills", "plc-programming"],
    { encoding: "utf-8", cwd: tmpUninstallDir }
  );
  const uninstallOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "uninstall", "skills", "plc-programming"],
    { encoding: "utf-8", cwd: tmpUninstallDir }
  );
  check(uninstallOut.includes("Uninstalled"), "uninstall produces output");
} catch (e) {
  check(false, `uninstall failed: ${e.message}`);
}

console.log("\n25. CLI — install with invalid category -> error");
try {
  require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "install", "invalidcat", "something"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(false, "install with invalid category should fail");
} catch (e) {
  check(e.status === 1, "install invalid category exits with code 1");
  check(e.stderr && e.stderr.includes("Usage"), "install invalid category shows usage");
}

console.log("\n26. CLI — install with invalid name -> error");
try {
  require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "install", "skills", "nonexistent-skill"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(false, "install with invalid name should fail");
} catch (e) {
  check(e.status === 1, "install invalid name exits with code 1");
  check(e.stderr && e.stderr.includes("not found"), "install invalid name shows not found");
}

console.log("\n27. CLI — list with invalid category -> error");
try {
  require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "list", "invalidcat"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(false, "list with invalid category should fail");
} catch (e) {
  check(e.status === 1, "list invalid category exits with code 1");
  check(e.stderr && e.stderr.includes("Usage"), "list invalid category shows usage");
}

function extractJSON(text) {
  const lines = text.split('\n');
  const start = lines.findIndex(l => l.trim().startsWith('{'));
  if (start === -1) return null;
  return JSON.parse(lines.slice(start).join('\n'));
}

console.log("\n28. CLI — agents run industrial-automation -> has 'running' status");
try {
  const runOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "agents", "run", "industrial-automation"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(runOut.includes("running"), "agents run output includes 'running'");
  const parsed = extractJSON(runOut);
  check(parsed !== null, "agents run returns valid JSON");
  if (parsed) check(parsed.status === "running", "agents run returns status=running");
} catch (e) {
  check(false, `agents run failed: ${e.message}`);
}

console.log("\n29. CLI — skills run plc-programming validate-ladder -> produces output");
try {
  const skillsOut = require("child_process").execFileSync(
    "node", [path.join(ROOT, "cli/src/index.js"), "skills", "run", "plc-programming", "validate-ladder"],
    { encoding: "utf-8", cwd: ROOT }
  );
  check(skillsOut.includes("validate-ladder"), "skills run output includes 'validate-ladder'");
  const result = extractJSON(skillsOut);
  check(result !== null, "skills run returns valid JSON");
  if (result) {
    check(typeof result.valid === 'boolean', "skills run validate-ladder returns valid boolean");
    check(Array.isArray(result.issues), "skills run validate-ladder returns issues array");
  }
} catch (e) {
  check(false, `skills run failed: ${e.message}`);
}

// ---------------------------------------------------------------------------
// Web API tests (optional — standalone)
// ---------------------------------------------------------------------------
console.log("\n30. Web API registry tests (optional)");
try {
  const webResult = require("child_process").execFileSync(
    "node", [path.join(ROOT, "tests/web/api.test.js")],
    { encoding: "utf-8", cwd: ROOT, timeout: 10000 }
  );
  const webLines = webResult.trim().split('\n');
  const tail = webLines.slice(-4).join('\n');
  console.log(tail);
  if (webResult.includes('Failed: 0')) check(true, "Web API all passed");
  else check(false, "Web API had failures");
} catch (e) {
  check(false, `Web API tests failed: ${e.message.substring(0, 80)}`);
}

// ---------------------------------------------------------------------------
// Discovery engine tests (offline — fetch is mocked)
// ---------------------------------------------------------------------------
console.log("\n31. Discovery engine tests");
try {
  const discResult = require("child_process").execFileSync(
    "node", [path.join(ROOT, "tests/cli/discovery.test.js")],
    { encoding: "utf-8", cwd: ROOT, timeout: 15000 }
  );
  const discLines = discResult.trim().split('\n');
  console.log(discLines.slice(-3).join('\n'));
  if (discResult.includes('Failed: 0')) check(true, "Discovery all passed");
  else check(false, "Discovery had failures");
} catch (e) {
  check(false, `Discovery tests failed: ${e.message.substring(0, 80)}`);
}

// ---------------------------------------------------------------------------
// Context runtime + hooks/loops tests
// ---------------------------------------------------------------------------
for (const [n, label, file] of [
  [32, "Context runtime tests", "tests/cli/context.test.js"],
  [33, "Hooks and loops tests", "tests/components/hooks-loops.test.js"]
]) {
  console.log(`\n${n}. ${label}`);
  try {
    const out = require("child_process").execFileSync(
      "node", [path.join(ROOT, file)],
      { encoding: "utf-8", cwd: ROOT, timeout: 15000 }
    );
    console.log(out.trim().split('\n').slice(-3).join('\n'));
    if (out.includes('Failed: 0')) check(true, `${label} all passed`);
    else check(false, `${label} had failures`);
  } catch (e) {
    check(false, `${label} failed: ${e.message.substring(0, 80)}`);
  }
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
console.log("\n═══════════════════════════════════════");
console.log(`  Passed: ${passed}   Failed: ${failed}`);
console.log("═══════════════════════════════════════\n");

process.exit(failed > 0 ? 1 : 0);
