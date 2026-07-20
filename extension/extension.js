const vscode = require("vscode");
const { execFile, spawn } = require("child_process");
const path = require("path");
const os = require("os");

function getProjectRoot() {
  const cfg = vscode.workspace.getConfiguration("forgepilot");
  const custom = cfg.get("projectPath", "");
  if (custom && custom.trim()) return custom.trim();
  const folders = vscode.workspace.workspaceFolders;
  if (folders && folders.length > 0) return folders[0].uri.fsPath;
  return process.cwd();
}

function getApiPort() {
  return vscode.workspace.getConfiguration("forgepilot").get("apiPort", 3200);
}

function getRunToken() {
  return vscode.workspace.getConfiguration("forgepilot").get("runToken", "");
}

function cliBin() {
  const root = getProjectRoot();
  return path.join(root, "cli", "src", "index.js");
}

function runCli(args) {
  const root = getProjectRoot();
  const bin = cliBin();
  return new Promise((resolve, reject) => {
    execFile("node", [bin, ...args], { cwd: root, timeout: 15000 }, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr || err.message));
      else resolve(stdout);
    });
  });
}

function httpGet(urlPath) {
  const port = getApiPort();
  const token = getRunToken();
  return new Promise((resolve, reject) => {
    const req = require("http").get(
      { hostname: "127.0.0.1", port, path: urlPath, headers: token ? { Authorization: `Bearer ${token}` } : {} },
      (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => {
          if (res.statusCode >= 200 && res.statusCode < 300) resolve(data);
          else reject(new Error(`HTTP ${res.statusCode}: ${data.slice(0, 200)}`));
        });
      }
    );
    req.on("error", reject);
    req.setTimeout(10000, () => { req.destroy(); reject(new Error("timeout")); });
  });
}

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const CATEGORY_META = {
  agents:   { icon: "\u{1F916}", label: "Agents" },
  skills:   { icon: "\u26A1",   label: "Skills" },
  commands: { icon: "\u{1F527}", label: "Commands" },
  mcps:     { icon: "\u{1F50C}", label: "MCP Servers" },
  hooks:    { icon: "\u{1F41D}", label: "Hooks" },
  loops:    { icon: "\u{1F501}", label: "Loops" },
  settings: { icon: "\u2699\uFE0F", label: "Settings" },
};

class ForgePilotPanel {
  constructor(extensionUri) {
    this.extensionUri = extensionUri;
    this._view = undefined;
  }

  resolveWebviewView(webviewView) {
    this._view = webviewView;
    webviewView.webview.options = { enableScripts: true, localResourceRoots: [] };
    webviewView.webview.html = this._loadingHtml();

    webviewView.webview.onDidReceiveMessage(async (msg) => {
      try {
        switch (msg.type) {
          case "init":
            await this._handleInit();
            break;
          case "list":
            await this._handleList(msg.category);
            break;
          case "runAgent":
            await this._handleRunAgent(msg.name);
            break;
          case "apiCheck":
            await this._handleApiCheck();
            break;
          default:
            webviewView.webview.postMessage({ type: "error", text: "Unknown message" });
        }
      } catch (e) {
        webviewView.webview.postMessage({ type: "error", text: String(e.message || e) });
      }
    });

    webviewView.onDidChangeVisibility(() => {
      if (webviewView.visible) this._handleInit();
    });
  }

  async _handleInit() {
    try {
      const versionOut = await runCli(["version"]);
      const version = versionOut.trim().split("\n")[0];
      this._view.webview.postMessage({ type: "ready", version });
    } catch {
      this._view.webview.postMessage({ type: "ready", version: "unknown (CLI not found)" });
    }
  }

  async _handleList(category) {
    try {
      const out = await runCli(["list", category]);
      const items = out.split("\n").filter((l) => l.trim() && !l.startsWith("Available") && !l.startsWith("Usage"));
      this._view.webview.postMessage({ type: "list", category, items });
    } catch (e) {
      this._view.webview.postMessage({ type: "listError", category, text: String(e.message) });
    }
  }

  async _handleRunAgent(name) {
    try {
      const out = await runCli(["agents", "run", name]);
      this._view.webview.postMessage({ type: "agentResult", name, output: out.trim() });
    } catch (e) {
      this._view.webview.postMessage({ type: "agentResult", name, output: "Error: " + e.message });
    }
  }

  async _handleApiCheck() {
    try {
      const data = await httpGet("/api/health");
      this._view.webview.postMessage({ type: "apiStatus", online: true, data: data.trim().slice(0, 500) });
    } catch {
      this._view.webview.postMessage({ type: "apiStatus", online: false, data: "" });
    }
  }

  _loadingHtml() {
    return `<!DOCTYPE html><html><head><meta charset="UTF-8">
<style>
  body{margin:0;padding:12px;font-family:system-ui,sans-serif;background:#1e1e2e;color:#cdd6f4;font-size:13px;}
  .spinner{display:inline-block;width:16px;height:16px;border:2px solid #585b70;border-top-color:#89b4fa;border-radius:50%;animation:spin .6s linear infinite;margin-right:6px;vertical-align:middle;}
  @keyframes spin{to{transform:rotate(360deg)}}
</style></head><body><div class="spinner"></div> Loading ForgePilot...</div></body></html>`;
  }

  _buildHtml(version) {
    const port = getApiPort();
    const categories = Object.entries(CATEGORY_META)
      .map(([k, v]) => `<button class="cat-btn" data-cat="${k}">${v.icon} ${v.label}</button>`)
      .join("\n");

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  :root { --bg: #1e1e2e; --bg2: #181825; --fg: #cdd6f4; --accent: #89b4fa; --accent2: #a6e3a1; --border: #45475a; --red: #f38ba8; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: system-ui, -apple-system, sans-serif; font-size: 13px; color: var(--fg); background: var(--bg); padding: 0; }
  header { padding: 12px 14px 8px; border-bottom: 1px solid var(--border); }
  header h2 { font-size: 14px; font-weight: 600; margin-bottom: 4px; }
  header .ver { font-size: 11px; color: #6c7086; }
  .section { padding: 10px 14px; }
  .section h3 { font-size: 12px; text-transform: uppercase; letter-spacing: .5px; color: #a6adc8; margin-bottom: 8px; }
  .cat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-bottom: 8px; }
  .cat-btn { background: var(--bg2); border: 1px solid var(--border); color: var(--fg); padding: 6px 8px; border-radius: 4px; cursor: pointer; font-size: 12px; text-align: left; transition: border-color .15s; }
  .cat-btn:hover { border-color: var(--accent); }
  .cat-btn.active { border-color: var(--accent); background: #11111b; }
  #results { background: var(--bg2); border: 1px solid var(--border); border-radius: 4px; min-height: 120px; max-height: 300px; overflow-y: auto; padding: 8px; font-family: 'Cascadia Code', 'Fira Code', monospace; font-size: 12px; white-space: pre-wrap; word-break: break-word; }
  #results:empty::before { content: 'Select a category above'; color: #585b70; }
  .error { color: var(--red); }
  .success { color: var(--accent2); }
  .item { padding: 3px 0; border-bottom: 1px solid #313244; cursor: pointer; }
  .item:last-child { border-bottom: none; }
  .item:hover { color: var(--accent); }
  .actions { padding: 10px 14px; border-top: 1px solid var(--border); }
  .btn { background: var(--accent); color: #1e1e2e; border: none; padding: 6px 14px; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: 600; }
  .btn:hover { opacity: .9; }
  .btn.secondary { background: var(--bg2); color: var(--fg); border: 1px solid var(--border); }
  .status-bar { display: flex; gap: 8px; align-items: center; margin-bottom: 6px; }
  .status-dot { width: 8px; height: 8px; border-radius: 50%; }
  .status-dot.online { background: var(--accent2); }
  .status-dot.offline { background: var(--red); }
</style>
</head>
<body>
  <header>
    <h2>\u2699\uFE0F ForgePilot</h2>
    <div class="ver">${escapeHtml(version)} \u2014 Industrial AI Components</div>
  </header>

  <div class="section">
    <h3>Web API Status</h3>
    <div class="status-bar">
      <div id="apiDot" class="status-dot offline"></div>
      <span id="apiLabel" style="font-size:11px;color:#6c7086;">Checking...</span>
    </div>
  </div>

  <div class="section">
    <h3>Components</h3>
    <div class="cat-grid">${categories}</div>
  </div>

  <div class="section">
    <div id="results"></div>
  </div>

  <div class="actions">
    <button class="btn" onclick="doRefresh()">Refresh</button>
    <button class="btn secondary" onclick="doInit()" style="margin-left:4px;">Init Project</button>
  </div>

  <script>
    const vscode = acquireVsCodeApi();
    let currentCat = null;

    document.querySelectorAll(".cat-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".cat-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentCat = btn.dataset.cat;
        document.getElementById("results").textContent = "Loading " + btn.dataset.cat + "...";
        vscode.postMessage({ type: "list", category: btn.dataset.cat });
      });
    });

    function doRefresh() {
      if (currentCat) {
        document.getElementById("results").textContent = "Loading...";
        vscode.postMessage({ type: "list", category: currentCat });
      } else {
        vscode.postMessage({ type: "init" });
      }
    }

    function doInit() {
      document.getElementById("results").textContent = "Initializing ForgePilot project...";
      vscode.postMessage({ type: "apiCheck" });
    }

    window.addEventListener("message", (e) => {
      const msg = e.data;
      const el = document.getElementById("results");
      switch (msg.type) {
        case "ready":
          document.querySelector(".ver").textContent = msg.version + " \\u2014 Industrial AI Components";
          vscode.postMessage({ type: "apiCheck" });
          break;
        case "list":
          if (msg.items.length === 0) {
            el.innerHTML = '<span class="error">No components found in this category.</span>';
          } else {
            el.innerHTML = msg.items.map(i => '<div class="item">' + i.replace(/&/g,'&amp;').replace(/</g,'&lt;') + '</div>').join("");
          }
          break;
        case "listError":
          el.innerHTML = '<span class="error">Error: ' + msg.text.replace(/</g,'&lt;') + '</span>';
          break;
        case "agentResult":
          el.innerHTML = '<div class="success">Agent: ' + msg.name + '</div><pre>' + msg.output.replace(/</g,'&lt;') + '</pre>';
          break;
        case "apiStatus":
          const dot = document.getElementById("apiDot");
          const label = document.getElementById("apiLabel");
          if (msg.online) {
            dot.className = "status-dot online";
            label.textContent = "API online (127.0.0.1:${port})";
          } else {
            dot.className = "status-dot offline";
            label.textContent = "API offline (start with: PORT=${port} node web/server.js)";
          }
          break;
        case "error":
          el.innerHTML = '<span class="error">' + msg.text.replace(/</g,'&lt;') + '</span>';
          break;
      }
    });
  </script>
</body>
</html>`;
  }
}

let panel;

function activate(context) {
  const factory = {
    resolveWebviewView(webviewView) {
      panel = new ForgePilotPanel(context.extensionUri);
      panel.resolveWebviewView(webviewView);
    },
  };

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider("forgepilot.panel", factory, {
      webviewOptions: { retainContextWhenHidden: true },
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("forgepilot.refresh", () => {
      if (panel && panel._view) panel._handleInit();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("forgepilot.listAgents", () => _showCategory("agents"))
  );
  context.subscriptions.push(
    vscode.commands.registerCommand("forgepilot.listSkills", () => _showCategory("skills"))
  );
  context.subscriptions.push(
    vscode.commands.registerCommand("forgepilot.listMCPs", () => _showCategory("mcps"))
  );
  context.subscriptions.push(
    vscode.commands.registerCommand("forgepilot.listCommands", () => _showCategory("commands"))
  );
  context.subscriptions.push(
    vscode.commands.registerCommand("forgepilot.listHooks", () => _showCategory("hooks"))
  );
  context.subscriptions.push(
    vscode.commands.registerCommand("forgepilot.listLoops", () => _showCategory("loops"))
  );
  context.subscriptions.push(
    vscode.commands.registerCommand("forgepilot.init", async () => {
      try {
        const out = await runCli(["init"]);
        vscode.window.showInformationMessage("ForgePilot: " + out.trim().split("\n")[0]);
      } catch (e) {
        vscode.window.showErrorMessage("ForgePilot init failed: " + e.message);
      }
    })
  );
  context.subscriptions.push(
    vscode.commands.registerCommand("forgepilot.discover", async () => {
      try {
        const out = await runCli(["discover"]);
        vscode.window.showInformationMessage("ForgePilot: discovery complete");
      } catch (e) {
        vscode.window.showErrorMessage("ForgePilot discover failed: " + e.message);
      }
    })
  );
  context.subscriptions.push(
    vscode.commands.registerCommand("forgepilot.runAgent", async () => {
      const items = ["industrial-automation", "quality-control"];
      const picked = await vscode.window.showQuickPick(items, { placeHolder: "Select agent to run" });
      if (!picked) return;
      try {
        const out = await runCli(["agents", "run", picked]);
        vscode.window.showInformationMessage("ForgePilot agent " + picked + " started");
      } catch (e) {
        vscode.window.showErrorMessage("ForgePilot agent failed: " + e.message);
      }
    })
  );
}

async function _showCategory(cat) {
  try {
    const out = await runCli(["list", cat]);
    const items = out.split("\n").filter((l) => l.trim() && !l.startsWith("Available") && !l.startsWith("Usage"));
    const picked = await vscode.window.showQuickPick(items, { placeHolder: "Select " + cat + " component" });
    if (picked) {
      vscode.window.showInformationMessage("Selected: " + picked);
    }
  } catch (e) {
    vscode.window.showErrorMessage("ForgePilot list failed: " + e.message);
  }
}

function deactivate() {}

module.exports = { activate, deactivate };
