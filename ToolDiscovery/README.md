# ForgePilot ToolDiscovery

Automatic tool discovery and integration system for ForgePilot. Continuously enriches the component marketplace by discovering new industrial protocols, tools, and standards from curated sources.

## How It Works

```
Discovery Run → Score → Policy Check → Proposal → Human Review → Integration
```

1. **Discovery** — Scans PyPI, MCP registry, and industrial standards databases
2. **Scoring** — Scores each discovery by relevance (40%), freshness (20%), popularity (20%), quality (20%)
3. **Policy Check** — DevControl blocks unsafe, copyleft-licensed, or low-quality tools
4. **Proposal** — Auto-generates component scaffolds (agent.js, skill.js, server.py, hook.js)
5. **Review** — Human reviews proposals before integration
6. **Integration** — Accepted components added to `components/`

## Usage

```bash
# Run discovery (all sources)
node ToolDiscovery/tool_discovery.js --run

# Run discovery from specific source
node ToolDiscovery/tool_discovery.js --run --source=pypi
node ToolDiscovery/tool_discovery.js --run --source=mcp_registry
node ToolDiscovery/tool_discovery.js --run --source=standards

# Control result size
node ToolDiscovery/tool_discovery.js --run --source=pypi --limit=20

# Review top proposals
node ToolDiscovery/tool_discovery.js --review

# Integrate proposals (dry-run)
node ToolDiscovery/tool_discovery.js --integrate

# Integrate with file writes
node ToolDiscovery/tool_discovery.js --integrate --confirm
```

## Sources

| Source | Description | Frequency |
|--------|-------------|-----------|
| `pypi` | Scans PyPI for industrial packages matching keywords | On demand |
| `mcp_registry` | Checks MCP official + community servers on GitHub | On demand |
| `standards` | Curated registry of IEC, ISA, ISO industrial standards | On demand |

## Score Breakdown

Each discovered tool gets a 0-100 score:

- **Relevance (40%)**: Keyword matches against 35+ industrial terms
- **Freshness (20%)**: Version number and update recency
- **Popularity (20%)**: PyPI downloads or GitHub stars
- **Quality (20%)**: Has tests, docs, CI, permissive license

Minimum threshold: **65/100** to generate a proposal.

## Generated Components

| Type | File | Description |
|------|------|-------------|
| Agent | `agent.js` | Multi-agent team with context integration |
| Skill | `skill.js` | Domain capability with tool registry |
| MCP | `server.py` + `server.js` | Protocol adapter (Python + Node launcher) |
| Hook | `hook.js` | Event-driven automation trigger |
| All | `CLAUDE.md` | Component documentation |

## Adding New Sources

Add source modules to `sources/`:

```javascript
// sources/my_source.js
module.exports = {
  scan(options = {}) {
    // Return array of: { name, description, keywords, quality, source, ... }
  }
};
```

Then add to `tool_discovery.js` → `sources` array.

## Policy

Blocked tools:
- Keyword matches: crypto-miner, cryptojack, backdoor, rootkit, keylogger, trojan, rat-
- Licenses: GPL-3.0, AGPL-3.0, SSPL-1.0, Elastic-2.0

Minimum quality score: 50/100

## Logs

- `proposals.json` — Latest discovery proposals
- `discovery_log.json` — All discovery runs with timestamps