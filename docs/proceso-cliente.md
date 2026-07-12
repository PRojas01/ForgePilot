# Proceso de Uso para el Cliente y Beneficios

## Perfil del Cliente

- Ingeniero de automatización / PLC
- Jefe de planta / producción
- Integrador de sistemas industriales
- Ingeniero de mantenimiento
- Gerente de operaciones

Todos comparten un problema común: **la automatización industrial es cara, cerrada y compleja**.  
Cada vendor (Siemens, Rockwell, Schneider, Mitsubishi) tiene su propio ecosistema, sus propios protocolos, sus propias herramientas. No hay interoperabilidad.

---

## Proceso de Uso — Paso a Paso

### 1. Descubrimiento — "¿Qué puedo hacer?"

El cliente llega a **aitmpl.com** (o al deploy del web catalog).

```
┌─────────────────────────────────────────────────┐
│  ForgePilot Catalog                             │
│                                                 │
│  🔍 [buscar...]                                 │
│                                                 │
│  ⚙️  MCPs (7)    🤖 Agents (7)  🎯 Skills (6)  │
│  🔌 Commands (4) 🪝 Hooks (3)   🔄 Loops (3)   │
│  ⚡ Settings (3)                                │
│                                                 │
│  ┌─────────────────────────────────────────┐    │
│  │ OPC UA MCP   ★★★★☆  42 installs       │    │
│  │ Conéctate a cualquier servidor OPC UA  │    │
│  │ [Install] [Detail] [Compare]            │    │
│  └─────────────────────────────────────────┘    │
└─────────────────────────────────────────────────┘
```

**Valor:** El cliente entiende en 10 segundos qué ofrece la plataforma, sin leer documentación.

### 2. Instalación — "Que funcione sin dolores de cabeza"

```bash
# Opción 1 — Una línea (recomendada)
npx -y forgepilot

# Opción 2 — Installer con menú TUI (para no-técnicos)
git clone https://github.com/PRojas01/ForgePilot.git && cd ForgePilot && ./scripts/install.sh

# Opción 3 — Desde el sitio web
# Click en "Install" → copia el comando al clipboard
```

El installer:
- Detecta Node.js y Python (los instala si faltan)
- Pregunta nombre de planta
- Deja todo listo en `< 30 segundos`

**Valor:** No requiere saber npm, pip, PATH, ni dependencias.  
**Valor:** Funciona en Linux, macOS, Windows (Git Bash).  
**Valor:** Sin cuenta, sin login, sin cloud.

### 3. Inicialización — "Configurar mi planta"

```bash
forgepilot init mi-planta
```

Esto crea `.forgepilot/config.json`:

```json
{
  "plant": { "name": "mi-planta", "location": "" },
  "protocols": { "opcua": false, "modbus": false, "mqtt": false, "s7": false },
  "agents": [],
  "loops": []
}
```

**Valor:** Configuración declarativa, versionable en git.  
**Valor:** El cliente puede tener múltiples plantas con diferentes configuraciones.

### 4. Exploración — "¿Qué componentes hay disponibles?"

```bash
# Listar todos los MCPs disponibles
forgepilot list mcps
# → opcua, modbus, mqtt, s7, industrial-database, forge-mcp, plc-toolkit

# Ver detalle de un componente
forgepilot info mcps opcua
# → Descripción, protocolos, tools, dependencias
```

**Valor:** Transparencia total — el cliente sabe exactamente qué instala.  
**Valor:** No hay sorpresas ni dependencias ocultas.

### 5. Instalación de Componentes — "Armar mi solución"

```bash
# Instalar conectividad OPC UA
forgepilot install mcps opcua

# Instalar agente de control de calidad
forgepilot install agents quality-control

# Instalar loop de mejora continua
forgepilot install loops continuous-improvement

# Aplicar configuración de planta
forgepilot apply plant-config
```

**Valor:** Composición modular — el cliente elige solo lo que necesita.  
**Valor:** Cada componente es autocontenido con sus dependencias.

### 6. Puesta en Marcha — "Que funcione"

```bash
# Iniciar loop de mejora continua (monitorea OEE)
forgepilot start continuous-improvement

# Loop de monitoreo de calidad (cartas SPC)
forgepilot start quality-monitoring

# Loop de mantenimiento predictivo
forgepilot start maintenance-scheduling
```

Los loops corren como procesos autónomos:
- Monitorean datos en tiempo real vía MCPs
- Detectan anomalías
- Sugieren acciones correctivas
- Escalan alarmas

**Valor:** Automatización sin intervención humana constante.  
**Valor:** El ingeniero se enfoca en decisiones, no en monitoreo.

### 7. Iteración — "Mejorar continuamente"

```bash
# Ver qué componentes están instalados
forgepilot list --installed

# Desinstalar lo que no se usa
forgepilot uninstall mcps modbus

# Ver catálogo web para descubrir nuevos componentes
forgepilot web
# → Abre http://localhost:3000
```

**Valor:** El sistema crece con la planta. No hay que decidir todo al inicio.

---

## Beneficios para el Cliente

### 🔓 1. Open Source — Sin Vendor Lock-In
- Licencia MIT: modificable, redistribuible
- Sin suscripciones forzadas
- Sin dependencia de un vendor específico
- El código es del cliente, no nuestro

### 🔌 2. Multi-Protocolo — Una sola herramienta para todo
| Protocolo | Uso | Vendor |
|-----------|-----|--------|
| OPC UA | Data servers, SCADA | Siemens, Rockwell, etc. |
| Modbus TCP | PLCs, RTUs, sensores | Schneider, Wago, Beckhoff |
| MQTT | IoT, edge gateways | EMQX, HiveMQ, AWS |
| S7 (ISO-on-TCP) | Siemens PLCs | S7-300, S7-400, S7-1200, S7-1500 |
| InfluxDB | Time-series data | Telegraf, Grafana |

**Valor:** El cliente no necesita 5 herramientas diferentes para 5 protocolos.

### 🤖 3. AI-Assisted Automation
- Agents que coordinan tareas complejas
- Loops autónomos que monitorean y actúan
- Skills que encapsulan conocimiento de dominio
- Sugerencias basadas en datos históricos y en tiempo real

**Valor:** El ingeniero se vuelve 10x más productivo.

### 🛒 4. Marketplace de Componentes
- Browse → Click → Install
- 33 componentes en 7 categorías
- Comparación integrada contra 8 competidores
- Instalación en segundos

**Valor:** El cliente no reinventa la rueda cada vez.

### 🏭 5. On-Premise — Control Total de Datos
- Todo corre localmente
- Sin datos enviados a la nube
- Sin dependencia de internet (excepto para descargar componentes nuevos)
- Ideal para plantas con políticas de seguridad estrictas

**Valor:** Cumplimiento regulatorio (GDPR, SOX, NERC CIP).

### 👷 6. No-Técnicos Pueden Usarlo
- `curl | bash` installer
- TUI con menú interactivo
- Web catalog con clicks
- Sin necesidad de saber programar

**Valor:** El técnico de planta puede instalar sin esperar al equipo de TI.

---

## Comparación con Alternativas

| Característica | ForgePilot | Ignition | Node-RED | CODESYS | Studio 5000 | TIA Portal |
|---|---|---|---|---|---|---|
| Open Source | ✅ MIT | ❌ | ✅ Apache | ❌ | ❌ | ❌ |
| Multi-vendor | ✅ | ✅ | ✅ | ❌ (Codesys only) | ❌ (Rockwell) | ❌ (Siemens) |
| AI Agents | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Marketplace | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| CLI + Web | ✅ | Web only | Web only | IDE | IDE | IDE |
| On-premise | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| No-técnicos | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Precio | **Gratis** | $1,900+/año | Gratis | $1,200+ | $5,000+ | $3,000+ |

---

## Medición de Éxito — Métricas Clave

- **Time-to-connect**: Del `curl | bash` a leer datos de un PLC en < 5 minutos
- **Componentes instalados por planta**: Promedio > 5 en primer mes
- **Loops activos**: % de plantas con al menos 1 loop corriendo
- **OEE improvement**: % de plantas que mejoran OEE > 5% en 3 meses
- **Costo total**: 0$ vs $5,000-$50,000+ en soluciones tradicionales

---

## Conclusión

ForgePilot le ofrece al cliente industrial:

> **"Una navaja suiza open-source para automatización industrial, que un técnico puede instalar en 5 minutos, conecta cualquier PLC sin importar el vendor, se extiende vía marketplace, y usa AI para optimizar la producción — todo on-premise, sin licencias, sin vendor lock-in."**
