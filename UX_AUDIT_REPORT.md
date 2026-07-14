# ForgePilot — Auditoría Completa vs Diseño y Promesa

**Fecha**: 2026-07-14
**Versión**: 1.1.1
**Auditor**: AI-DEV-CLUSTER Agent

---

## 🎯 Promesa del Producto

> "Usuarios sin conocimiento técnico acceden a una barra/dock con 2-3 clicks para implementar herramientas y recursos avanzados, e inyectarlos en cualquier proveedor o modelo de IA comercial o local."

---

## 📊 Calificación General: 3/5

| Dimensión | Score | Estado |
|-----------|-------|--------|
| Usabilidad | 3/5 | ⚠️ Parcial |
| Adaptabilidad | 4/5 | ✅ Bueno |
| Seguridad | 3.5/5 | ⚠️ Aceptable |
| Facilidad de Uso | 2.5/5 | ❌ Insuficiente |
| Integración | 3/5 | ⚠️ Parcial |

---

## 🔍 Análisis Detallado

### 1. USABILIDAD (3/5)

#### Flujo de Clicks por Tarea

| Tarea | Clicks | Evaluación |
|-------|--------|------------|
| Explorar componentes | 2 | ✅ Bueno |
| Instalar componente (web) | 0 (copia comando) | ❌ Requiere terminal |
| Desplegar prompt via dock | 3 | ✅ Cumple promesa |
| Buscar prompt por fase | 2 | ✅ Bueno |
| Agregar fuente externa | 5+ | ❌ Exceso de clicks |
| Ejecutar componente en browser | 3 | ✅ Aceptable |

#### Fortalezas
- **Prompt Dock** es la joya de la corona — barra persistente con acceso en 1-click
- **Copy-to-clipboard** para comandos de instalación
- **Badge de proveedor** detecta automáticamente el AI activo

#### Debilidades
1. **Instalación requiere terminal** — usuario no-técnico se bloquea
2. **Dos rutas de acceso a Prompts** — dock y página `/prompts` crean confusión
3. **Sin onboarding** — nuevos usuarios enfrentan jerga industrial sin guía
4. **Sources page** es orientada a desarrolladores

---

### 2. ADAPTABILIDAD (4/5)

#### Cobertura de Proveedores

| Proveedor | Detección | Confianza | Estado |
|-----------|-----------|-----------|--------|
| Claude Desktop | Escaneo de procesos | 70% | ✅ |
| Claude Code | `/proc/[pid]/cmdline` | 85% | ✅ |
| ChatGPT Web | Detección de pestaña | 50% | ⚠️ Frágil |
| GitHub Copilot | Escaneo VS Code | 40-75% | ✅ |
| OpenCode CLI | Process tree + env | 70-90% | ✅ |
| Ollama (local) | Probe puerto 11434 | 80% | ✅ |
| llama-server | Probe puerto 8079 | 70% | ✅ |
| RedIA Bridge | Probe puerto 8091 | 85% | ✅ |

#### Debilidades
1. **Deploy por defecto a Claude** — viola promesa de "cualquier proveedor"
2. **Sin detectores para**: Gemini, DeepSeek, Mistral, APIs OpenAI-compatibles
3. **Bug de precedencia** en `||` operator en `showDockDetail()`
4. **ChatGPT detection** es poco confiable en headless/diferente OS

---

### 3. SEGURIDAD (3.5/5)

#### Lo que está bien
- ✅ `escapeHTML()` para prevención de XSS
- ✅ `sanitizePath()` bloquea path traversal
- ✅ Rate limiting por IP
- ✅ Security headers (CSP, X-Frame-Options, etc.)
- ✅ Run guard deshabilita ejecución en producción por defecto
- ✅ SSRF protection en source manager
- ✅ Input size limit (100kb)

#### Vulnerabilidades

| Vulnerabilidad | Severidad | Descripción |
|----------------|-----------|-------------|
| **XSS en dock onclick** | ALTA | `p.id` sin escape en handlers inline |
| **CSP unsafe-inline** | MEDIA | CSP permite `unsafe-inline` para estilos |
| **detectors.json sin control** | MEDIA | Resultados de detección persistidos en plaintext |
| **GitHub API sin auth** | BAJA | Rate limits (60 req/hora) |
| **Provider detection en /proc** | BAJA | Funciona solo en Linux |

#### Recomendaciones
- Sanitizar `p.id` con `escapeHTML()` antes de insertar en `onclick`
- Reemplazar inline `onclick` con `addEventListener`
- Agregar CSP nonces para estilos inline
- Cifrar o restringir permisos de `detectors.json`

---

### 4. FACILIDAD DE USO (2.5/5)

#### Conocimiento Técnico Requerido

| Tarea | Conocimiento Necesario | Evaluación |
|-------|----------------------|------------|
| Explorar prompts en dock | Ninguno | ✅ Fácil |
| Desplegar prompt | Saber qué proveedor AI usa | ⚠️ Moderado |
| Instalar ForgePilot CLI | Conocer terminal + npm | ❌ Difícil |
| Configurar sources | Entender URLs, JSON APIs | ❌ Difícil |
| Ejecutar componentes | Entender comandos CLI | ❌ Difícil |
| Usar features industriales | Conocer OPC UA, Modbus, PLCs | ❌ Experto |

#### Documentación
- **README.md** — bien estructurado pero asume familiaridad con CLI/npm
- **Sin guía de usuario** para no-técnicos
- **Sin glosario** explicando MCP, OPC UA, Modbus

#### Crítico
**La promesa apunta a "usuarios no-técnicos" pero el producto requiere:**
1. Instalar Node.js/npm
2. Usar terminal
3. Entender comandos CLI
4. Saber qué proveedores AI existen y cuál usan

---

### 5. INTEGRACIÓN (3/5)

#### ¿Se pueden inyectar tools en proveedores AI?

**Parcialmente.** El mecanismo de deploy reformatea prompts:

| Proveedor | Formato | Método de Inyección |
|-----------|---------|---------------------|
| Claude | Markdown con header/footer | Copy-paste en chat |
| ChatGPT | Wrapper `[System:...]` | Copy-paste en ChatGPT |
| Copilot | Prefijo de comentario | Copy-paste en VS Code |
| OpenCode | Markdown con `#metadata` | Copy-paste o archivo |
| Any | Template raw | Adaptación manual |

#### Compatibilidad de prompts-dock.json
- El formato JSON es **específico de ForgePilot**, no compatible nativamente con ninguna plataforma AI
- Sin export a formato de system message de OpenAI, Anthropic, o Google
- **Sin auto-fill** — variables deben ser reemplazadas manualmente

#### ¿Qué falta?
1. **Sin extensión de browser** para inyectar prompts directamente
2. **Sin auto-copy al clipboard** en deploy
3. **Sin gestión de API keys**
4. **Sin llamadas API directas** — prompts son texto, no se envían vía APIs
5. **`formatPromptForProvider()` es simplista** — no coincide con schemas reales

---

## 🚨 CRÍTICOS — Lo que Bloquea la Promesa

### Showstoppers para Usuarios No-Técnicos

| Gap | Severidad | Impacto |
|-----|-----------|---------|
| **CLI requerido para instalación** | CRÍTICO | No-técnicos no pueden instalar — valor bloqueado |
| **85% de componentes son solo markdown** | ALTO | Catálogo de items no funcionales |
| **Sin integración directa con APIs** | ALTO | "Inyectar en cualquier proveedor" es copy-paste |
| **Sin onboarding** | ALTO | Jerga industrial sin guía |
| **Dos rutas duplicadas a prompts** | MEDIO | Confusión dock vs página |
| **Deploy por defecto a Claude** | MEDIO | Viola promesa de "cualquier proveedor" |

---

## ✅ Lo que SÍ Cumple la Promesa

| Promesa | Estado | Evidencia |
|---------|--------|-----------|
| "2-3 clicks para acceder al dock" | ✅ **CUMPLIDO** | Toggle dock + seleccionar + desplegar = 3 clicks |
| "Herramientas avanzadas" | ⚠️ **PARCIAL** | Browse es fácil; instalación requiere CLI |
| "Inyectar en cualquier proveedor" | ⚠️ **PARCIAL** | Reformatea texto; sin inyección API real |
| "Comercial o local" | ✅ **CUMPLIDO** | Cubre Claude, ChatGPT, Ollama, llama-server |

---

## 📋 Plan de Acción para Cumplir la Promesa

### Fase 1 — Eliminar Barreras Críticas (1-2 días)

1. **Web-based installation wizard**
   - Implementar asistente en el browser que guíe la instalación
   - Usar clipboard para comandos con instrucciones paso a paso
   - Alternativa: extensión de browser para instalación

2. **Eliminar dependencia de terminal**
   - Crear interfaz web completa para gestión de componentes
   - API REST para instalar/desinstalar/ejecutar desde web
   - Estado del componente visible en el dashboard

3. **Onboarding de 3 pasos**
   - Overlay de bienvenida explicando qué es ForgePilot
   - Selector de proveedor AI con guía visual
   - Tour guiado del dock

### Fase 2 — Integración Real con AI (2-3 días)

4. **API keys management**
   - Formulario seguro para ingresar API keys
   - Almacenamiento encriptado local
   - Prueba de conexión con cada proveedor

5. **Direct provider API integration**
   - Claude: API de Anthropic directa
   - ChatGPT: API de OpenAI directa
   - Ollama: API local directa
   - llama-server: API local directa

6. **Browser extension**
   - Extensión Chrome/Firefox para inyectar prompts
   - Auto-detectar pestaña de AI chat
   - One-click deploy desde el dock

### Fase 3 — UX Polish (1-2 días)

7. **Unificar rutas de prompts**
   - Eliminar página `/prompts` duplicada
   - Dock como única fuente de verdad

8. **Fix security vulnerabilities**
   - Sanitizar IDs en onclick handlers
   - Agregar CSP nonces
   - Cifrar detectors.json

9. **Mobile-responsive**
   - Optimizar dock para mobile
   - Touch-friendly interactions

---

## 🎯 Métricas de Éxito

| Métrica | Actual | Objetivo |
|---------|--------|----------|
| Clicks para desplegar prompt | 3 | 2 |
| Clicks para instalar componente | 5+ (terminal) | 1 (web) |
| Tiempo de onboarding | N/A (sin onboarding) | 2 minutos |
| Proveedores soportados | 8 | 15+ |
| Components funcionales | 15% | 80% |
| Security vulnerabilities | 3 | 0 |

---

## 🏁 Conclusión

**ForgePilot tiene una base sólida y una innovación genuina (el Prompt Dock), pero la brecha entre la simplicidad del dock y la complejidad del resto del producto es la tensión central.**

El dock cumple la promesa de "2-3 clicks". Todo lo demás asume conocimiento de desarrollador. Para que ForgePilot cumpla su promesa completa, necesita:

1. **Eliminar la barrera del terminal** — wizard web de instalación
2. **Integración API real** — no solo reformateo de texto
3. **Onboarding** — guía para usuarios no-técnicos
4. **Fix security** — XSS en dock handlers

**Prioridad inmediata**: Fase 1 (eliminar barreras críticas) — esto desbloquea el valor para usuarios no-técnicos.

---

**Auditoría completada por**: AI-DEV-CLUSTER Agent
**Fecha**: 2026-07-14
**Próxima revisión**: Tras implementar Fase 1
