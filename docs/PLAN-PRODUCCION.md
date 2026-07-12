# Plan de Producción Final — ForgePilot v1.x

Fecha: 2026-07-05 · Basado en evaluación completa del repositorio (propuesta,
diseño, funcionalidad, tests, release).

> **ESTADO al cierre de la sesión 2026-07-05 (v1.1.0, commit `a0ac773`):**
> Fases A, B, C (parcial) y D **ejecutadas**. Ver §5 "Estado actual y
> siguiente sesión" al final de este documento — es la sección de arranque
> para la próxima sesión.

---

## 1. Evaluación del estado actual

### Propuesta y diseño — sólidos
- La propuesta (PROPUESTA.md) es coherente: marketplace de componentes IA para
  automatización industrial sobre MCP. Las fases 1–3 (correcciones RedTeam,
  componentes ejecutables, Context Runtime) están implementadas y verificadas.
- Arquitectura plugin-based limpia: CLI sin dependencias npm en runtime,
  componentes cargados dinámicamente, contexto inyectable (mock/mcp/file).
- Web catalog con sanitización XSS (`escapeHTML`), rate limiting in-memory y
  una sola dependencia (express).

### Funcionalidad — verificada en esta sesión
- CLI: los 10 comandos funcionan (init, list, install/uninstall con protección
  path-traversal, start, apply, agents/skills/commands run, discover).
- Tests Node: 65/65 · Web API: 26/26 · Discovery: 28/28 · Lint: limpio.
- Python: **corregido en esta sesión** — antes 30/32 tests fallaban.

### Defectos encontrados y corregidos (2026-07-05)
| Defecto | Severidad | Corrección |
|---|---|---|
| `library/server.py` usaba logging estilo structlog (`logger.info(msg, name=x)`) sobre logging estándar → **TypeError al registrar cualquier tool/device/resource del MCP server** | CRÍTICO | 6 llamadas convertidas a formato `%s` |
| Test suite Python nunca había corrido: faltaba `pytest-asyncio`, un test con bug propio (`ConcreteAdapter` no seteaba `_connected`), y 24 tests crasheaban si faltan libs de protocolo | ALTO | `requirements-dev.txt` creado, test corregido, skips condicionales por librería |
| CI no ejecutaba los tests Python | ALTO | Job `python-tests` agregado (Python 3.10 y 3.12) |

---

## 2. Sistema de descubrimiento continuo (implementado en esta sesión)

Cumple el requisito de "buscar e integrar herramientas continuamente":

- **Motor** `cli/src/discovery/`: escanea npm Registry y GitHub Search con 14
  queries del dominio industrial (OPC UA, Modbus, MQTT, S7, SCADA, IIoT, MCP,
  BACnet, EtherNet/IP).
- **Scoring** 0–1: relevancia de dominio 50% + popularidad 25% + recencia 15%
  + licencia permisiva 10%. Umbral por defecto 0.35.
- **Dedupe** contra el catálogo existente, candidatos ya vistos y rechazados.
- **Cola de revisión humana** en `.forgepilot/discovery/` (candidatos JSON +
  `report.md`). `approve` genera un componente draft con manifiesto de
  procedencia (`component.json`) y checklist de integración. **Nunca
  auto-instala ni ejecuta código descubierto.**
- **Loop** `components/loops/tool-discovery` (intervalo 24h, respeta rate
  limits de GitHub sin autenticación).
- Verificado en vivo: el primer scan encontró 15 candidatos reales (Apache
  PLC4X, FUXA SCADA, node-opcua, Telegraf, ethernet-ip, node-snap7js…).
- 28 tests offline con fetch mockeado, integrados a `npm test`.

---

## 3. Roadmap a producción final

### Fase A — Cierre inmediato (esta semana)
- [x] Bug crítico logging en MCP server Python
- [x] Test suite Python funcional + CI Python
- [x] Sistema de descubrimiento continuo + loop + tests
- [ ] Commitear el trabajo pendiente (hay ~25 archivos modificados sin commit)
- [ ] Sacar binarios del repo: `build/`, `release/*.tar.gz|zip|sh`, `web-dist/`
      deben ir a `.gitignore` y distribuirse vía GitHub Releases, no en git

### Fase B — Calidad ✅ COMPLETADA (2026-07-05)
- [x] Tests de hooks y loops con contexto mock (33 tests)
- [x] Tests de context runtime (43 tests)
- [x] Suite Python 32/32 con librerías de protocolo reales (sin skips)
- [x] Superado el objetivo: ~200 checks entre Node y Python

### Fase C — Distribución (bloqueada solo por credenciales)
- [x] `npm pack --dry-run` valida el paquete (232 archivos)
- [x] `library/pyproject.toml` con extras por protocolo
- [x] Tag `v1.1.0` local + versiones sincronizadas (CLI, web, package.json)
- [ ] `npm publish` — **requiere cuenta npm**
- [ ] Subida a PyPI — **requiere cuenta PyPI**
- [ ] Deploy del web catalog — **requiere cuenta Fly.io/Railway**
- [ ] `git push` + GitHub Release — **requiere configurar remote**

### Fase D — Hardening ✅ COMPLETADA (2026-07-05)
- [x] Token opcional `GITHUB_TOKEN` para elevar rate limits del discovery
- [x] Security headers + CSP en el web catalog (sin dependencias nuevas)
- [x] Auditoría de licencias en `discover approve` (licenseReview + warning)
- [x] Fuentes adicionales: watchlist PyPI + registro de estándares IEC/ISA/ISO
- [ ] Notificaciones del loop discovery → puede cablearse ahora con
      `components/actions/notification` (integrado en esta sesión)

---

## 5. Estado actual y siguiente sesión (cierre 2026-07-05)

### Hecho en esta sesión (commits `6d60619` → `a0ac773`, tag `v1.1.0`)
1. **Sistema de discovery continuo** en `cli/src/discovery/` con 4 fuentes
   (npm, GitHub, watchlist PyPI, estándares industriales curados), CLI
   (`discover [review|approve|reject]`), loop `tool-discovery` (24h) y página
   web `/discovery`. La carpeta paralela `ToolDiscovery/` fue consolidada y
   eliminada (su scanner PyPI usaba una API inexistente).
2. **Paridad web↔CLI**: `web/api/runtime.js` + endpoints `/api/run/*` — el
   web ejecuta agents, skills, commands, ciclos de loop, actions y settings
   con el mismo motor del CLI (contexto mock), rate limit 20/min y guard
   anti path-traversal.
3. **Categoría `actions`** (email, mes, notification) integrada en CLI
   (`actions run <name> <fn>`), lint, registry web y SPA.
4. **7 bugs de producción corregidos**: logging structlog en `server.py`,
   S7 incompatible con python-snap7 ≥2.0, guards de S7 read/write, endpoint
   OPC UA malformado, InfluxDB connect sin ping, 3 errores de sintaxis en
   la skill `plc-programming`, y `npm ci` sin lockfile en CI.

### Verificación al cierre
`npm test` 67/67 · web API 41/41 · discovery 33/33 · context 43/43 ·
hooks+loops 33/33 · Python 32/32 · lint limpio · scans de discovery en vivo
funcionando (30 candidatos reales en cola de revisión).

### PRIORIDADES de la siguiente sesión (confirmadas por el usuario, en orden)
> Registradas también como tareas #1–#4 en el task tracker de la sesión.

1. **[P1] Release** — remote git + push, `npm publish`, PyPI, deploy web.
   Único bloqueo: credenciales del usuario; pedirlas al inicio.
2. **[P2] Notificaciones de discovery** — cablear el loop `tool-discovery`
   con la action `notification` (ambos ya existen; añadir test con stub).
3. **[P3] Cola de discovery** — `forgepilot discover review` (~30 candidatos;
   destacan Apache PLC4X, EMQX Neuron, open62541, StreamPipes, pycomm3).
   Aprobar prioritarios e integrar al menos 1 end-to-end como referencia.
4. **[P4] Modo mcp real** — integrar `cli/src/context/mcp-client.js` (creado
   por la sesión concurrente, sin uso aún; validar antes) a
   `createContext('mcp')` para datos de planta reales vía MCP.

Regla transversal: vigilar la **sesión concurrente** — ha dejado archivos a
medio escribir dos veces. `node --check` + `npm test` sobre sus archivos
antes de commitear.

### Criterios de salida (producción final)
1. CI verde en Node 18/20/22 y Python 3.10/3.12 — sin tests saltados
2. Paquete en npm + PyPI instalable desde cero en máquina limpia
3. Web catalog desplegado con headers de seguridad
4. Repo sin binarios; releases solo por CI
5. Loop tool-discovery corriendo ≥1 semana con ≥1 candidato aprobado e integrado

---

## 4. Riesgos
- **GitHub search sin auth**: 10 req/min — el intervalo de 24h lo respeta,
  pero un `discover` manual repetido puede dar HTTP 403 (el motor lo reporta
  como error de fuente y continúa).
- **Calidad de candidatos**: el scoring es heurístico; la revisión humana es
  la barrera de calidad y debe mantenerse obligatoria (`auto_install: false`).
- **Deps Python pesadas** (asyncua, snap7): la instalación completa puede
  fallar en plataformas sin toolchain C — documentar extras opcionales.
