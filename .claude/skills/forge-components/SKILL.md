---
name: forge-components
description: Descubrir, revisar e instalar componentes industriales de ForgePilot con el CLI local. Usar cuando el usuario pida listar agentes, skills, comandos, MCPs, hooks, settings, loops, actions, instalar componentes, revisar candidatos descubiertos o preparar un entorno ForgePilot.
---

# Componentes ForgePilot

Usa el CLI `forgepilot` como superficie principal para descubrir e instalar componentes. Mantén la instalacion dentro del proyecto activo y evita modificar componentes externos salvo que el usuario lo pida.

## Flujo recomendado

1. Verifica disponibilidad del CLI:
   ```bash
   forgepilot version
   ```
2. Lista componentes por categoria antes de instalar:
   ```bash
   forgepilot list agents
   forgepilot list skills
   forgepilot list commands
   forgepilot list mcps
   forgepilot list hooks
   forgepilot list settings
   forgepilot list loops
   forgepilot list actions
   ```
3. Instala solo componentes existentes:
   ```bash
   forgepilot install <category> <name>
   ```
4. Para componentes externos, primero descubre y revisa:
   ```bash
   forgepilot discover
   forgepilot discover review
   forgepilot discover approve <id>
   ```
5. Para retirar un componente instalado:
   ```bash
   forgepilot uninstall <category> <name>
   ```

## Reglas de uso

- No inventes categorias ni nombres: si dudas, ejecuta `forgepilot list <category>` o consulta `/api/components`.
- Instala en `.forgepilot/<category>/<name>` usando el CLI; no copies archivos manualmente salvo reparacion explicita.
- Trata `agents run`, `skills run`, `commands run`, `actions run`, `apply` y `start` como ejecucion activa: pide confirmacion si puede afectar sistemas, red, correo, MES, PLC, SCADA o automatizacion real.
- Para MCP de ForgePilot, usa el servidor registrado como `forgepilot` y configura `FOUNDRYNET_API_KEY` cuando el usuario necesite herramientas de FoundryNet Forge.
- Para la UI/API local, arranca `forgepilot web 3200` o `PORT=3200 node web/server.js`.
