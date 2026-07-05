# FoundryNet Forge MCP Adapter

## Source
Real implementation adapted from [FoundryNet/forge-mcp](https://github.com/FoundryNet/forge-mcp) — cross-manufacturer industrial MCP server.

## Description
HTTP proxy to FoundryNet Forge v1 API. Provides 14 tools for machine identity, telemetry normalization across 16 OEM families, plain-English automation, and on-chain (Solana MINT) work attestation.

## Tools Provided
- `identify_machine` — provision/lookup mint_id from (oem, model, serial)
- `normalize_telemetry` — raw OEM data → canonical FCS fields
- `query_machine_history` — time-series over canonical data
- `create_automation` — natural language → parsed_trigger (review-then-activate)
- `activate_automation` — arm a parsed_trigger
- `list_automations` — show configured triggers
- `disable_automation` — pause without deleting
- `delete_automation` — soft-delete (30-day recovery)
- `restore_automation` — undo soft-delete
- `query_webhook_history` — trigger delivery logs
- `verify_on_chain` — anchor data on Solana mainnet
- `fire_sandbox` — demo loop (watch→fire→settle)
- `correct_mapping` — teach correct canonical mapping
- `get_coverage` — schema introspection

## OEMs Supported
Fanuc, Siemens, Haas, DMG Mori, Mazak, Okuma, Doosan, Makino, ABB, KUKA, Universal Robots, Yaskawa, Stäubli, Trumpf, Bystronic, Bosch Rexroth, Rockwell Allen-Bradley

## Configuration
- `FOUNDRYNET_API_KEY`: Bearer fnet_ key (free at foundrynet.io/signup)
- `FORGE_BASE_URL`: https://forge.foundrynet.io
