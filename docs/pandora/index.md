---
type: index
status: current
source: mixed
---

# Silver2

> Public repository copy synchronized from Pandora on 2026-12-01. The plan and parity matrix preserve dated proposals and historical status; consult the Silver2 code and root README for current implementation. Local machine paths have been removed.

Silver2 será la aplicación anfitriona de un frontend unificado para las capacidades locales del ecosistema NEXUS. Las interfaces se integrarán en la aplicación Silver2; los backends conservarán su autonomía como servicios, salvo una posible extracción de capacidades de Warren que aún debe decidirse.

## Identidad y autoridad

- Proyecto Pandora: Silver2.
- Workspace/repositorio: este repositorio.
- El repositorio es autoridad del código y configuración ejecutable; Pandora conserva el alcance, las decisiones y el plan.

## Alcance acordado

- Integrar en Silver2 los frontends de Rally (separado del resto de Warren), Bolt (separado de Warren), el resto de Warren, Parker, MJ, Murray y futuras capacidades.
- No presentar las aplicaciones frontend existentes como sitios o servidores independientes dentro de la shell.
- Mantener los backends como servicios separados. Evaluar una división del backend de Warren, sin darla por aprobada.

## Plan

- [Plan de integración](integration-plan.md) — inventario, fronteras propuestas, fases, pruebas y decisiones pendientes.
- [Matriz de paridad inicial](parity-matrix.md) — primera trazabilidad de capacidades visibles, backend actual y verificación requerida; pendiente de validación del usuario.

## Estado observado

- Silver2 es una aplicación Angular standalone basada en Ng-Matero, con shell `AdminLayout`, rutas de funcionalidad y Concord ya incorporado como contenido estático local.
- El repositorio contiene cambios previos de Concord sin commit; deben preservarse y no forman parte de este plan de integración.

## Procedencia

- Repositorio: `README.md`, `AGENTS.md` y `src/app/app.routes.ts`.
- Instrucción explícita del usuario: integración de los frontends en Silver2 y mantenimiento de los backends como microservicios, 2026-11-26.
- La organización original sigue las reglas internas de Pandora.
