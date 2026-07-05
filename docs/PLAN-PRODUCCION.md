# Plan de Producción Final — ForgePilot v1.x

Fecha: 2026-07-05 · Basado en evaluación completa del repositorio (propuesta,
diseño, funcionalidad, tests, release).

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

### Fase B — Calidad (1 semana)
- [ ] Tests de hooks y loops con contexto mock (0 cobertura hoy)
- [ ] Tests de context runtime (`cli/src/context/*`)
- [ ] Tests de integración del MCP server Python con `httpx.AsyncClient`
      (los adapters con mocks de pymodbus/asyncua/paho para cubrir los 24 skips)
- [ ] Objetivo: 150+ tests, sin skips en CI

### Fase C — Distribución (1 semana)
- [ ] `npm publish` (dry-run primero; `.npmignore` ya está listo)
- [ ] Publicar librería Python en PyPI (`pyproject.toml` pendiente)
- [ ] Deploy del web catalog (Fly.io/Railway; Dockerfile listo)
- [ ] Tag `v1.1.0` + GitHub Release con artefactos generados por
      `release.yml` (no commiteados)

### Fase D — Hardening y madurez del discovery (2 semanas)
- [ ] Token opcional de GitHub (`GITHUB_TOKEN`) para elevar rate limits
- [ ] Fuente adicional: registro oficial de MCP servers cuando esté disponible
- [ ] Helmet + CSP en el web catalog (hoy solo hay rate limit propio)
- [ ] Auditoría de licencias automatizada sobre candidatos aprobados
- [ ] Notificaciones del loop discovery (hook `reporting` → email/webhook)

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
