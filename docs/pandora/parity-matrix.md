---
type: project
status: proposed
source: mixed
---

# Silver2 — matriz inicial de paridad funcional

## Propósito y estado

Esta es la primera trazabilidad para ejecutar la Fase 0 del plan de integración. Registra capacidades visibles en las interfaces actuales, el servicio que las respalda y qué debe verificarse en Silver2. **No es una aprobación de alcance**: las columnas de decisión y validación siguen pendientes del usuario y de pruebas de aceptación.

Estados:

- **Por integrar:** capacidad existente; conservar su resultado y efectos salvo decisión explícita.
- **A resolver:** hay solapamiento, frontera dudosa o contrato que debe decidirse antes de portar.
- **No aplica:** no se porta como pantalla independiente si Silver2 ya ofrece el equivalente; validar que no se pierda la capacidad.

## Warren — Rally

| Capacidad actual | Evidencia de UI/API actual | Resultado que debe conservar Silver2 | Estado / decisión |
|---|---|---|---|
| Dashboard de proyecto y carga del equipo | Warren `00_FRONT/src/app/App.tsx` route `/`; obtiene proyectos, equipos y Feature groups. Los filtros por estado y responsable se contrastan con `features/dashboard/dashboardLayout.ts` y `features/dashboard/assigneeFilters.ts`. | Selección de proyecto; métricas de stories abiertas, bloqueadas, stale y aceptadas; filtros combinables por estado, responsable y texto; cards editables, orden y detalle de Story. | Integrado incrementalmente: selección de proyecto, contexto del equipo, métricas básicas, texto y filtros múltiples de estado/responsable. Los filtros conservan el fallback de estado `New` y excluyen Stories aceptadas sin responsable de la opción `Unassigned`. El usuario puede reordenar y ocultar Feature cards; la preferencia se guarda localmente por proyecto. Silver2 permite editar campos de Story y exige confirmación; solo se envían diferencias. El detalle de Story muestra los campos devueltos por el GET actual sin agregar writes; la representación de contenido es texto seguro. El modelo completo de tarjetas del dashboard Warren y capacidades excluidas como deployments y milestones siguen pendientes/fuera de alcance. |
| Tarjetas de workload por miembro del equipo | Warren `00_FRONT/src/app/App.tsx` construye cards con `groupFeatureGroupsByAssignee` y el roster configurado del proyecto. | Ver las Stories del equipo agrupadas por miembro, aplicar los filtros activos y conservar visibilidad/orden local por proyecto. | Integrado en Silver2: una tarjeta por miembro configurado, con sus Stories, acceso al detalle de solo lectura y controles para ocultar/mostrar y reordenar. Respeta texto/estado/responsable seleccionados; preferencias en `localStorage`. |
| Tarjeta Unassigned | Warren `00_FRONT/src/features/dashboard/groupFeatureGroupsByAssignee.ts` (`getUnassignedFeatureGroups`) agrupa Story sin responsable conocido y Features vacías. | Ver trabajo sin asignar, incluyendo Stories sin ID de responsable o con responsable no configurado y Features sin Stories; excluir Stories Accepted; respetar los filtros activos y permitir ocultar la tarjeta por proyecto. | Integrado en Silver2 con la respuesta existente de Feature groups: la pertenencia se determina por Rally user ID del roster; se excluyen Stories Accepted, se aplican búsqueda/estado/responsable y las preferencias de visibilidad permanecen en `localStorage` por proyecto. Sin endpoints ni writes a Rally. |
| Tarjeta Project overview | Warren `00_FRONT/src/app/App.tsx` calcula `workloadSummary` y `staleStoryCount` sobre las Stories del proyecto tras filtros y ofrece la tarjeta opcionalmente visible. La antigüedad se basa en LastUpdateDate o CreationDate con umbral de siete días (`features/dashboard/staleStories.ts`). | Mostrar Stories abiertas, bloqueadas, stale, en progreso y aceptadas según el trabajo filtrado; permitir ocultar la tarjeta localmente por proyecto. | Integrado en Silver2 como tarjeta opcional, oculta por defecto y activable desde Customize cards. Resume resultados filtrados de Rally; stale sigue el umbral de siete días y prefiere LastUpdateDate, con CreationDate como fallback. Visibilidad por proyecto en `localStorage`; sin endpoints ni writes a Rally. |
| Tarjeta Stories by state | Warren `00_FRONT/src/app/App.tsx`, `DashboardWorkloadCard` calcula conteos para los estados de `dashboardStates`, usando `New` como fallback cuando `ScheduleState` no está. | Contar Stories por estado y reflejar los filtros activos; permitir ocultar la tarjeta por proyecto. | Integrado en Silver2 como tarjeta opcional y oculta por defecto. Cuenta sobre las Stories del conjunto filtrado y usa `New` cuando falta estado. Visibilidad guardada por proyecto en `localStorage`; sin endpoints ni writes a Rally. |
| Tarjeta Stale Stories | Warren `00_FRONT/src/features/dashboard/staleStories.ts`: umbral estricto de más de siete días, `LastUpdateDate ?? CreationDate`, descarta timestamps inválidos y ordena primero los cambios más antiguos. `App.tsx` aplica filtros locales por estado y responsable. | Listar Stories stale, aplicar filtros locales, abrir detalle existente y conservar preferencias por proyecto. | Integrado en Silver2 como tarjeta opcional oculta por defecto. Parte del resultado global ya filtrado, aplica además filtros locales por estado/responsable y persiste selección y visibilidad por proyecto. Replica el umbral estricto, fallback y orden de Warren; sin endpoints ni writes a Rally. |
| Features y User Stories | Routes `/features`, `/sprint` y `/backlog` (estas dos últimas redirigen a Features). `PortfolioController` y API del adaptador Rally. | Lista y consulta de Features/Stories, filtros, edición, asignaciones y acciones actualmente expuestas por la pantalla. | Parcial: edición de título, descripción, notas, estado, estimate, flags blocked/ready, criterios de aceptación y owner en Silver2. Warren valida whitelist/valores/proyecto/owner; CORS permite solo PATCH a `/stories/{storyId}`. Despliegues y demás acciones continúan pendientes. |
| Tasks bajo User Story | `StoryTasksPanel`; API `GET .../stories/{storyId}/tasks` y operaciones de edición asociadas. | Ver Tasks relacionadas y mantener la operación explícita de edición, sin crear jerarquías nuevas. | Integrado parcialmente: Silver2 carga Tasks bajo cada Story y permite editar nombre, estado, descripción, notas y owner con confirmación y PATCH diferencial. Warren valida campos/valores/owner y pertenencia; CORS habilita solo GET/PATCH de Tasks bajo Story. Crear/eliminar Tasks continúa fuera de este corte. |
| Milestones | Route `/milestones`; backend consulta Milestones Rally, sus Stories y asociaciones. | Buscar/listar Milestones y vincular/desvincular Stories; no crear ni editar registros Milestone si el servicio actual no lo hace. | Por integrar. |
| Release planning y paquetes | Route `/release-planning`; APIs de planning, paquetes, pertenencia, transferencias y deploy. | Planificar Stories por ambiente/componente; mantener marcas/confirmación al desplegar y reglas actuales de aceptación. | Por integrar. Probar el efecto de deployment y los prompts para PRO. |
| Importar/publicar Markdown | Route `/imports`, `ImportController`, parser/validador Markdown del frontend. | Importar archivos, editar definición, conservar estado/errores/warnings, publicar y manejar duplicados/resultado de Rally. | Por integrar. La publicación produce efectos externos; probar éxito y fallos parciales. |
| Configuración de organización y conexión | Route `/organization`; `OrganizationController`. | Probar conexión Rally y administrar URL/workspace, credenciales protegidas y valores por defecto sin exponer secretos en Silver2. | Por integrar. Backend mantiene propiedad de credencial cifrada. |
| Proyectos | Route `/projects`; configuración y mapeo de proyecto externo, equipo y overrides de configuración. | Administrar proyectos visibles/mapeados; conservar IDs externos opacos y validaciones. | Por integrar. |
| Personas y equipos | Routes `/people`, `/team`; descubrimiento Rally y directorio de IDs/membresías. | Descubrir personas, mapear usuarios y asignar a varios equipos; conservar unicidad y validaciones. | Por integrar. |

## Warren — no-Rally y Bolt

| Capacidad actual | Evidencia de UI/API actual | Resultado que debe conservar Silver2 | Estado / decisión |
|---|---|---|---|
| Planificación personal | Route `/personal-planning`; `PersonalPlanningController`. Incluye tareas personales, capturas, ideas, comentarios, estados y enlaces/acciones de Rally. | Capturar, clasificar, editar, archivar/restaurar y comentar; separar claramente las operaciones personales de las que consultan o copian datos Rally. | Integrado en Silver2: alta/edición/estado/archivo/restauración de tareas personales; crear/clasificar/descartar/restaurar capturas; CRUD de comentarios privados; preferencias de planificación y estados. Los writes de Stories Rally y las propuestas con revisión humana siguen fuera del corte. CORS dev verificado para GET/POST/PUT/DELETE en rutas correspondientes. |
| Recordatorios | Route `/reminders`; `PersonalReminderController`. Warren persiste recurrencias y despacha a Parker. | CRUD, recurrencia, zona horaria, historial y acción tipada; Parker sigue siendo emisor, no dueño del calendario. | Primer corte implementado en Silver2: CRUD, recurrencias y acciones de diálogo; Warren mantiene estado y entrega. CORS de los orígenes dev de Silver2 probado. Falta probar contra el servicio en ejecución y definir el origen de producción. |
| Propuestas de tareas | Route `/personal-planning` y `PersonalTaskProposalController`. Las propuestas esperan aprobación/rechazo humano. | Revisar, aprobar o rechazar propuestas; no aplicar la propuesta automáticamente al recibirla. | Integrado en panel separado de Silver2: se muestra el cambio actual/propuesto y aprobación o rechazo requiere confirmación explícita. Warren conserva validación de estado pendiente, vigencia del item y efecto transaccional. CORS dev probado para GET/PUT. |
| Notificaciones de Warren | `NotificationBell` consulta `GET /api/notifications/work-items`, muestra cambios de User Stories y permite marcar leídas mediante `PATCH .../{id}/read`. | Presentar esos eventos en el centro **global** de notificaciones de Silver2. No conservar el bell/panel propio de Warren. Warren puede seguir siendo dueño de los registros y estados de lectura. | Primer corte implementado en el header global Silver2: adaptador tipado, actualización periódica, expandir detalle, unread/read y estados sin conexión. CORS del endpoint acepta los orígenes Silver2 4200 y tiene prueba de integración. Otras fuentes globales quedan pendientes. |
| Arquitectura de Warren | Route `/architecture` carga un documento HTML del propio frontend en un iframe. La API `/api/architecture-editor` solo lee/escribe archivos citados por un allowlist versionado, valida origen same-origin de Warren, rechaza symlinks y cambios concurrentes y limita el tamaño. | Decidir si el visor/editor técnico es capacidad de producto o herramienta de desarrollo. Si se integra, conservar el alcance de fuentes verificadas y el rechazo de escrituras obsoletas; nunca trasladar acceso general al filesystem. | A resolver; el iframe local no es un frontend externo, pero el editor sí escribe código del checkout Warren y su confianza same-origin no se transfiere a Silver2 automáticamente. |
| Apariencia Warren | Route `/appearance` persiste `mode` y paletas light/dark editables (seis colores cada una) bajo `warren.theme-configuration` en storage local. Silver2 tiene modos light/dark/auto y opciones de layout; no expone editor de las dos paletas de Warren. | Evitar una segunda preferencia de tema si se aprueba la equivalencia; conservar o decidir expresamente si se descartan colores personalizados y su persistencia por dispositivo. | A resolver con evidencia: Silver2 cubre cambio de modo, pero no existe paridad de customización de paletas. No declarar equivalencia completa ni migrar/descartar preferencias sin confirmación. |
| Jobs Bolt | Routes `/bolt`, `/bolt/prompts`; `BoltWorkflowController`, `BoltPromptController` y `BoltWorkspaceController` dentro de Warren. | Crear/ver/cancelar ejecuciones, configurar workspace/allowlist, revisar fases/progreso y prompts recurrentes/manuales. | Por integrar como área de Silver2 independiente. API/runner siguen acoplados a Warren hoy. |
| Confirmaciones Bolt | `POST /api/bolt/jobs/{id}/confirmations`; el runner requiere dos confirmaciones distintas para acciones de implementación/publicación. | Mantener confirmaciones separadas, vinculadas al plan exacto y mostradas antes de cada efecto. | Por integrar con pruebas de rechazo y repetición. La extracción de servicio es decisión abierta. |
| Motor/planificación Bolt | `Warren repository/bolt_runner`; scheduler, estado y endpoints viven en Warren. | Mantener manifiestos, trabajos, recuperación/cancelación y journal sin repetir ejecuciones de modelo de forma accidental. | A resolver en decisión de extracción de backend. |

## MJ, Murray y Parker

| Capacidad actual | Evidencia de UI/API actual | Resultado que debe conservar Silver2 | Estado / decisión |
|---|---|---|---|
| MJ — repositorios | UI React, `mountMjApp`, backend `/api/repositories`. | Importar/retirar referencia de repositorio, listar estado, diff, historial, ramas y cambios sin abrir la shell Vite. | Por integrar. Un spike aislado en `isolated local MJ mount experiment (not included here)` verificó mount/unmount/remount, bundle local Vite y aislamiento de CSS de host en harness dev/producción con API simulada; no prueba empaquetado Angular, API/CORS ni paridad. La decisión entre puente `mountMjApp` y portación Angular sigue pendiente. |
| MJ — operaciones Git | Backend/API de branches, stage/unstage, commit, fetch/pull/push/publish, stash y branch operations. | Mostrar efectos y estado vigente; conservar confirmaciones, clean-worktree guards y validación de rutas existentes. | Por integrar. Pruebas específicas para acciones destructivas/publicación. |
| MJ — Pull Requests | API integrada con `gh` autenticado del usuario; operaciones de lectura y escritura documentadas en README. | Mantener alcance, permisos y advertencias de las operaciones que pueden crear, modificar, fusionar o publicar PRs. | Por integrar. No trasladar credenciales `gh` a Silver2. |
| Murray — workspaces/análisis | `frontend/src/App.tsx`, `api.ts`; workspace, descubrimiento, registro y análisis Java. | Seleccionar workspace autorizado, descubrir proyectos y ejecutar/anotar generaciones de análisis. | Por integrar. No ampliar las raíces permitidas ni bajar las protecciones del backend. |
| Murray — explorador semántico | UI/API de símbolos, relaciones, source, flow impact, control-flow graph y navegación/paginación. | Buscar/navegar símbolos, expandir grafo, inspeccionar evidencia y código, gestionar límites/paginación y generaciones activas. | Por integrar. El backend no tiene autenticación y permite guardar fragmentos de código; mantener ámbito local confiable y allowlist. |
| Parker — envío de notificación | CLI `parker notify`; no hay UI ni API de red según README/requisitos. Warren tiene `ParkerNotificationClient` en backend y los recordatorios personales la invocan al llegar a su hora. | Silver2 debe poder usar Parker para enviar notificaciones. El alcance es intencionalmente acotado: no hace falta exponer la administración general de Parker ni llamar la CLI desde JavaScript. | Uso indirecto integrado mediante la ruta de recordatorios Warren. No se añadió envío manual ni API de red de Parker; el mecanismo local confirmado sigue siendo Warren. |
| Parker — servicio observador | LaunchAgent, watcher y sincronización allow-listed de documentación a Pandora. | No forma parte del alcance de uso de Parker desde Silver2; mantener watcher, sincronización y ciclo de vida fuera de la interfaz unificada. | Fuera de alcance actual, salvo nueva decisión explícita. |

## Silver2 y capacidades no migrables

| Elemento | Estado actual | Tratamiento propuesto |
|---|---|---|
| Home, navegación y temas | Silver2 ya tiene `AdminLayout`, `StartupService`, rutas de Home y tema global. El header ahora contiene un centro global persistente; los errores aún usan toasts transitorios. | Extender la navegación Silver2, no replicar shells Warren/MJ/Murray ni añadir una segunda preferencia de tema. El centro agrega primero eventos Warren y se ampliará con adaptadores de fuentes futuras; los toasts de error no lo sustituyen. |
| Concord | Assets estáticos bajo `public/concord-app/`, expuestos por ruta local. Hay cambios previos sin commit en Silver2. | Preservar íntegramente; no mezclar archivos/cambios Concord con los siguientes work units. El iframe local existente no habilita cargar frontends remotos. |
| Administración de procesos | Los servicios actuales se ejecutan por LaunchAgents, CLI o Docker Compose según producto. | Silver2 comunica disponibilidad, pero no inicia, detiene ni reinicia microservicios en esta fase. |

## Validación pendiente

- [ ] El usuario confirma el conjunto de capacidades que debe tener paridad funcional en el primer corte.
- [ ] Definir si el visor de arquitectura Warren forma parte de la experiencia Silver2.
- [ ] Confirmar que la preferencia de tema global de Silver2 reemplaza la de Warren.
- [ ] Definir el origen de producción y la estrategia de API para empaquetado; en desarrollo, los handlers ya integrados permiten únicamente los dos orígenes loopback explícitos de Silver2.
- [x] Integrar lectura y escrituras personales de Warren en Silver2; probar operaciones UI y CORS desde orígenes explícitos.
- [x] Integrar revisión separada de propuestas personales con confirmación explícita y validación del backend Warren.
- [x] Añadir en Silver2 la primera superficie Rally de lectura con CORS limitado a los GET de proyectos, equipos y Feature groups.
- [x] Integrar el flujo de recordatorios Warren en Silver2 para consumir el envío a Parker existente; el envío manual adicional sigue sin decidir y no se incluyó.
- [ ] Resolver la frontera de servicio Bolt antes de declarar que está separado del backend Warren.
- [x] Implementar el primer corte del centro global de notificaciones Silver2 con Warren como fuente inicial; mantener los eventos Warren en esa superficie única.
- [ ] Ejecutar los casos de aceptación de las filas **Por integrar** contra Silver2 y los servicios reales; las pruebas CORS y E2E parciales no equivalen a paridad funcional completa.

## Criterios de aceptación reproducibles — capacidades pendientes

Los casos siguientes convierten las filas pendientes en verificaciones observables. Ejecutarlos en un entorno local controlado con datos descartables o fixtures identificables; registrar versión, origen de Silver2, configuración de servicios y resultado. Los casos que impliquen efectos externos usan sandbox o datos cuyo impacto esté aprobado. **Definir el criterio no autoriza ejecutar publicaciones, deployments, escrituras Rally, operaciones Git ni cambios de configuración.**

### Warren — Rally

| ID | Preparación y acción | Aceptación observable |
|---|---|---|
| RAL-MILE-01 | Con proyecto configurado y al menos un Milestone con Stories asociadas, abrir Milestones, buscar por nombre y abrir el detalle. | La lista y el conjunto de Stories corresponden a la API Warren; búsqueda vacía, error del servicio y Milestone sin Stories tienen estados distinguibles, sin crear ni modificar datos Rally. |
| RAL-MILE-02 | Vincular y desvincular una Story de un Milestone desde la UI, confirmando antes de cada cambio; repetir con una Story de otro proyecto y con un ID inválido. | Solo se envía la asociación explícitamente confirmada; la lectura posterior refleja el resultado persistido. La API rechaza pertenencia cruzada/ID inválido y Silver2 muestra el error sin indicar éxito falso. |
| RAL-REL-01 | Preparar Stories elegibles y datos de planificación por ambiente/componente; abrir Release planning y asignar una Story a un paquete/ambiente. | La UI refleja el estado devuelto por Warren al recargar; añadir, quitar y transferir conserva pertenencia única y valida el destino. Los fallos dejan visible el estado confirmado por backend, no una actualización optimista engañosa. |
| RAL-REL-02 | En entorno de prueba autorizado, intentar deploy de un paquete con y sin Stories elegibles y cancelar la confirmación antes de ejecutar. Luego ejecutar únicamente con autorización del responsable. | Cancelar no invoca el deploy. Una ejecución autorizada presenta el resultado por Story/ambiente y errores parciales; refrescar conserva el resultado persistido y no duplica despliegues por reintento de lectura. |
| RAL-IMP-01 | Importar Markdown válido, Markdown inválido y un documento duplicado; editar contenido/definición y consultar sus errores o warnings. | Validaciones, contenido y estado coinciden con Warren; duplicados se detectan sin publicar ni generar una Story involuntariamente. |
| RAL-IMP-02 | Con un import válido, revisar el preview y cancelar; luego publicar en sandbox, incluyendo un caso de respuesta parcial/error del proveedor. | Sin confirmación no se llama a publicación. Tras publicar se muestran IDs/resultado devueltos por el backend; ante fallo parcial se informa qué quedó publicado y qué no, y reintentar no oculta ni duplica efectos. |
| RAL-ORG-01 | Configurar URL/workspace y credencial de prueba; probar conexión con credencial válida, inválida y campos incompletos; consultar la configuración después. | La prueba informa éxito/error accionable. La credencial no aparece en respuestas, DOM, logs del cliente ni mensajes; campos no secretos persisten según el contrato Warren. |
| RAL-PROJ-01 | Descubrir proyectos externos, mapear uno a un proyecto Warren, cambiar equipo/overrides y retirar el mapeo de un fixture. | Se conservan IDs Rally opacos; las validaciones de unicidad y valores inválidos se muestran. Retirar el mapeo no elimina el proyecto externo ni sus datos Rally. |
| RAL-TEAM-01 | Descubrir personas, mapear IDs a usuarios y asignar una persona a varios equipos; repetir con duplicado e ID desconocido. | Se conserva identidad Rally, se permiten membresías múltiples cuando el contrato lo permite y se rechazan duplicados/IDs inválidos sin pérdida de mapeos existentes. |

### Warren — Bolt

| ID | Preparación y acción | Aceptación observable |
|---|---|---|
| BOLT-JOB-01 | Con workspace/host/repository allowlists configuradas, registrar y consultar un job válido; intentar crear otro fuera de cada allowlist y uno con manifiesto/plan inválido. | Solo el job válido se registra. Los rechazos identifican el requisito faltante sin revelar rutas no autorizadas ni iniciar procesos. |
| BOLT-JOB-02 | En fixture descartable, comprobar el resumen del plan, confirmar Phase 1 una vez, intentar duplicar esa confirmación y confirmar Phase 2 solo después de Phase 1 verificada. | La confirmación se vincula al hash/acción exactos; confirmación repetida, anticipada, obsoleta o de acción distinta no habilita mutaciones. El estado expone fase y checkpoint vigentes. |
| BOLT-JOB-03 | Cancelar un job antes de iniciar y durante una fase soportada; recargar la pantalla y consultar el job. | Cancelación y fase terminal persisten; al reabrir no se reinicia trabajo completado ni se repite una ejecución por pérdida de UI. |
| BOLT-JOB-04 | En sandbox aislado, provocar fallo de verificación y luego un fallo de required checks después de crear una PR. | La primera detiene antes del commit no verificado; la segunda detiene la cadena y conserva la URL/checkpoint de PR creada. La UI distingue fallo, espera y proceso vivo sin presentar heartbeat como progreso de inferencia. |
| BOLT-PROMPT-01 | Crear/editar un prompt reusable, programar job por ID, cambiar el prompt antes de iniciar, ejecutar ahora y cancelar otro job. | La programación conserva ID estable y el job informa la versión resuelta al iniciar; se muestran estado/salida sin revelar prompt sensible en telemetría. Ejecución/cancelación actualiza el estado del backend. |
| BOLT-BOUNDARY-01 | Verificar con configuración de ejecución real qué proceso atiende `/api/bolt/*`, quién persiste estado Bolt en SQLite de Warren y `data/bolt/jobs.sqlite`, y qué ocurre al reiniciar Warren o el subprocess Python. | Documentar las fronteras y recuperación observadas. No declarar Bolt como servicio separado ni migrar stores hasta que se apruebe la frontera y exista plan de compatibilidad/rollback. |

### MJ

| ID | Preparación y acción | Aceptación observable |
|---|---|---|
| MJ-REPO-01 | Importar un repositorio Git válido, un subdirectorio suyo, una carpeta no Git y un bare repo; retirar la referencia importada y consultar el árbol local. | El repositorio/subdirectorio se identifica por ID estable; las carpetas inválidas se rechazan. Retirar MJ elimina solo la referencia, nunca el directorio ni su contenido. |
| MJ-REPO-02 | En repositorio fixture, consultar branch/status, diffs staged/unstaged, historial paginado y diff de commit. | Los datos corresponden a Git; cursor exclusivo continúa sin duplicar el commit de frontera; cambios grandes/binary/truncados se indican, no se presentan como contenido completo. |
| MJ-GIT-01 | Stage/unstage paths válidos y probar ruta absoluta, traversal, `.git` y symlink; después commit solo con índice staged. | Solo paths relativos seguros se modifican; commit incluye únicamente el índice, deja cambios unstaged intactos y rechaza índice vacío/conflictos/mensaje vacío. |
| MJ-GIT-02 | Probar checkout/branch/reset con árbol sucio, estado limpio y `expectedHead` obsoleto; para hard reset probar cancelar confirmación y luego confirmación explícita sobre fixture. | Operaciones que requieren limpieza se rechazan antes de modificar. Reset obsoleto falla; hard reset no ocurre sin confirmación explícita y el resultado coincide con el HEAD/working tree esperado. |
| MJ-GIT-03 | Probar fetch/pull/push/publish y jobs background con credenciales de prueba; cancelar un job remoto durante espera. | Pull solo fast-forward y árbol limpio; push publica solo commits; publish configura upstream cuando corresponde. Job muestra resultado/cancelación y no se lanzan dos mutaciones simultáneas del mismo repositorio. |
| MJ-GIT-04 | Probar merge/rebase/cherry-pick con operación limpia, conflicto, continue y abort; probar stash preview/restore con conflicto. | Conflictos conservan el estado Git para resolver o abortar; el estado se recupera tras reload. Stash fallido permanece disponible; preview no cambia worktree ni stash. |
| MJ-PR-01 | Con `gh auth status` válido en repositorio sandbox, leer PRs y probar create/edit/comment/merge/revert de acuerdo con permisos y autorización explícita; incluir expected head obsoleto. | Silver2 no copia ni expone credenciales `gh`; las rutas con efectos requieren elección/confirmación explícita. Merge con head obsoleto se rechaza y respuestas de `gh` se muestran sin afirmar efectos que no ocurrieron. |
| MJ-EMBED-01 | Cuando se seleccione estrategia de integración, probar build Angular/producción con MJ; montar/desmontar y repetir, tema, navegación por teclado y CSS global. | Cero dependencia de Vite remoto; sin fugas de estilos/listeners entre ciclos; accesibilidad y tema pasan los criterios acordados. El spike existente con Vite/API simulada no satisface este caso. |

### Murray

| ID | Preparación y acción | Aceptación observable |
|---|---|---|
| MUR-WORK-01 | Configurar una raíz permitida y una no permitida; intentar registrar workspace dentro, fuera, con path traversal y raíz inexistente; descubrir proyectos Maven/Gradle y registrar uno por vez. | Solo paths canónicos bajo allowlist se aceptan; descubrimiento se limita a hijos inmediatos y no analiza automáticamente al registrar. La UI no amplía el ámbito permitido. |
| MUR-AN-01 | Analizar fixture Java conocido y consultar generación, estado, conteos y diagnósticos; mientras haya análisis activo intentar navegar y repetir la solicitud. | La generación activa se identifica; la UI maneja análisis síncrono/largo y errores sin bloquear el shell. No se afirma revisión incremental ni éxito si generación falla. |
| MUR-GRAPH-01 | Buscar símbolos con distintos kinds/prefixes, paginar resultados y miembros; abrir relaciones, flow impact y CFG con fixture que incluya llamadas resueltas/no resueltas. | IDs/generación, direcciones y líneas corresponden a evidencia; paginación no duplica ni omite elementos; límites/truncamiento y llamadas no resueltas se hacen visibles, sin inventar nodos externos. |
| MUR-SOURCE-01 | Abrir fuente fresca y fuente modificada desde el índice; probar guardar fragmento con hash actual, hash obsoleto, fragmento inválido y path fuera de raíz. | La UI diferencia source stale por hash; solo una escritura autorizada con hash vigente se guarda. Hash obsoleto/path inválido se rechazan sin sobrescribir cambios ajenos y la respuesta actualiza generación/hash cuando sí se guarda. |
| MUR-RESILIENCE-01 | Apagar/arrancar Murray durante una consulta, usar workspace sin generación y abrir el módulo con API inaccesible. | Se muestran estados vacíos/error/reconexión con acción segura; no se rompe navegación de otros módulos ni se descarta selección/formulario sin aviso. |
| MUR-ORIGIN-01 | Después de resolver el origen/modo de Silver2, ejecutar las mismas lecturas y escrituras desde ese origen empaquetado contra Murray real. | Solo los orígenes mínimos autorizados funcionan; cualquier origen no registrado es rechazado. El allowlist MCP documentado no se considera prueba de CORS REST. |

### Warren — decisiones de alcance todavía abiertas

| ID | Preparación y acción | Aceptación observable |
|---|---|---|
| WAR-ARCH-01 | Resolver si el visor de arquitectura/editor es parte del producto Silver2. Si se incluye, abrir solo un archivo declarado en `verified-sources.json`, intentar ruta fuera del allowlist, symlink, archivo mayor a 1 MiB y archivo cambiado desde la lectura. | No se pueden leer/escribir paths no citados, symlinks ni contenido oversized; el cambio concurrente responde conflicto y preserva el contenido actual. La superficie no da acceso arbitrario al checkout Warren. Antes de implementar falta definir cómo se mantiene este contrato con el origen y la identidad Silver2. |
| WAR-APPEAR-01 | Comparar tema Silver2 y Warren: modo actual, cambios entre light/dark, paletas personalizadas, reinicio/recarga y almacenamiento. | Si se declara “No aplica”, queda confirmada la decisión sobre colores personalizados y sus preferencias locales. Si la preferencia debe conservarse, el diseño especifica ownership Silver2, migración local reversible y reset antes de portar código. |

### Estado de ejecución

- Ningún caso de esta sección se declara ejecutado por haber sido definido.
- Los casos con write deben usar sandbox/fixtures y quedar registrados con la evidencia persistida antes/después; las operaciones de producción requieren autorización independiente.
- `MJ-EMBED-01` y `MUR-ORIGIN-01` permanecen pendientes como aceptación completa de build/origen empaquetado y flujos reales; el montaje dev y las pruebas CORS descritas en la evidencia posterior son cortes parciales.
- En una primera inspección el acceso desde navegador Silver2 a `/api/bolt/*` no estaba permitido. La evidencia posterior registra la allowlist acotada actual para ambos orígenes en los tres controladores Bolt; el servicio Warren real estaba apagado y no se verificó HTTP en su proceso instalado.
- `BOLT-BOUNDARY-01` documenta evidencia operativa, pero su decisión de arquitectura permanece abierta.
- Warren Appearance permite personalizar seis campos de color para cada paleta y guarda ambas junto con el modo localmente; Silver2 ofrece modos `light`/`dark`/`auto` y personalización de layout, sin edición de paletas. La sustitución no es equivalente para usuarios con colores personalizados.
- El Architecture editor Warren no es solo un visor: su controlador puede escribir archivos del checkout, aunque restringidos a un allowlist de fuentes verificadas, same-origin, no symlink y control de edición concurrente. La confianza actual está ligada al origen Warren; no se puede trasladar a Silver2 sin decisión de alcance y diseño de frontera.
- Código actual confirma que los tres controladores Bolt son adaptadores del proceso Spring Warren. `BoltWorkflowService` mantiene scheduler/ejecutor en el backend Warren y lanza `python -m bolt.cli` como subprocess; la API/repositorio Warren persiste registros y confirmaciones en su SQLite, mientras el CLI recibe el store separado `Bolt runner local SQLite store`. El LaunchAgent backend inicia Warren, no un servicio Bolt independiente. Esto describe el estado del código/configuración; falta validar el comportamiento de reinicio del servicio instalado y decidir la extracción.

### Verificación local de calidad — 2026-11-30

Esta ejecución comprueba suites y builds existentes; **no equivale a ejecutar los casos de aceptación de integración anteriores** ni a probar los servicios con la instalación local real. Los backends Java se repitieron con Corretto 21.0.12.1, compatible con el toolchain documentado.

| Componente | Comando(s) | Resultado |
|---|---|---|
| Warren backend | `mvn test` desde `Warren repository/01_BACK` | 141 tests pasan, 0 fallas; incluye pruebas de CORS existentes para las rutas y orígenes que esas pruebas cubren. |
| Warren frontend | `npm test`; `npm run build` desde `Warren repository/00_FRONT` | 95 tests pasan; build pasa. Advertencias de Rollup por anotaciones de `zod` y chunk >500 kB; no se trataron como fallas. |
| Bolt runner | `python3 -m unittest discover -s tests -v` desde `Warren repository/bolt_runner` | 64 tests pasan, 0 fallas. |
| MJ frontend | `npm test`; `npm run check`; `npm run build` desde `MJ repository` | 44 tests pasan; check y build pasan. |
| MJ backend | `./mvnw test` desde `MJ repository/backend` | 149 tests pasan, 0 fallas. |
| Murray backend | `mvn test` desde `Murray repository` | 27 tests pasan; 2 pruebas PostgreSQL se omiten porque no hay Docker disponible. Build reactor pasa. |
| Murray frontend | `npm run build` desde `Murray repository/frontend` | TypeScript y build pasan. Advertencias de chunk >500 kB y directiva `use no memo` de dependencia; no se trataron como fallas. |
| Silver2 | `npm test -- --watch=false`, `npm run build`, `npx eslint "src/**/*.ts"`, `npx stylelint "src/**/*.scss"` | 71 tests pasan; build pasa con advertencias Sass existentes en `personal-planning.scss` y `rally.scss`; ESLint y Stylelint pasan sin salida. |

Resultado agregado: 591 tests pasan y 2 se omiten; todos los gates enumerados terminan con éxito salvo el primer intento de invocar `./mvnw` en Warren, donde no existe wrapper (se repitió correctamente con `mvn test`). Ninguna escritura de producto, servicio, allowlist, despliegue, Rally o Git fue realizada. Pendiente: pruebas PostgreSQL con Docker y pruebas funcionales/origen real descritas por los IDs de aceptación.

## Procedencia

- Warren frontend: `Warren repository/00_FRONT/src/app/App.tsx`, especialmente navegación/rutas y features bajo `src/features/`; `README.md` del frontend.
- Warren API: `Warren repository/01_BACK/src/main/java/com/warren/infrastructure/web/` (Organization, Portfolio, Import, PersonalPlanning, PersonalReminder, PersonalTaskProposal, Bolt y notificaciones).
- Bolt: `Warren repository/bolt_runner/README.md` y controladores Bolt del backend Warren.
- MJ: `MJ repository/README.md`, UI mount `mountMjApp` y sección API.
- Murray: `Murray repository/frontend/src/App.tsx`, `frontend/src/api.ts` y `README.md`.
- Criterios API Bolt: Warren `01_BACK/src/main/java/com/warren/infrastructure/web/Bolt{Workflow,Prompt,Workspace}Controller.java`, `bolt_runner/README.md`.
- Criterios API MJ: `MJ repository/README.md` y las rutas/documentación de API descritas allí.
- Criterios API Murray: `Murray repository/frontend/src/api.ts`, `frontend/src/App.tsx`, `server/src/main/java/dev/semanticexplorer/server/ApiController.java` y `README.md`.
- Evidencia Warren Appearance/Architecture: `Warren repository/00_FRONT/src/features/appearance/{AppearancePage.tsx,theme.ts}`, Silver2 `src/app/theme/customizer/`, y Warren `01_BACK/src/main/java/com/warren/infrastructure/web/ArchitectureEditorController.java`, `01_BACK/src/main/resources/architecture/verified-sources.json`.
- Resultados de suites/builds, 2026-11-30: Warren `01_BACK` y `00_FRONT`; `bolt_runner/tests`; MJ `backend` y frontend; Murray reactor Maven y frontend; Silver2 frontend. Los comandos y conteos están transcritos arriba; no equivalen a pruebas browser-origen o paridad end-to-end.
- Evidencia frontera Bolt: Warren `01_BACK/src/main/java/com/warren/infrastructure/bolt/BoltWorkflowService.java`, `infrastructure/persistence/BoltWorkflowRepository.java`, `src/main/resources/application.yml` y `scripts/install-launch-agents.sh`; configura un backend Warren con executor/CLI subprocess y stores SQLite diferenciados, no un LaunchAgent Bolt separado.
- Evidencia posterior de integración/CORS — 2026-11-30: Silver2 reiniciado en `127.0.0.1:4200` (HTTP 200). Chromium montó MJ en `/mj`, mostró `Warren repository`, conservó el título Silver2 y no produjo errores; preflight MJ POST permitido para `http://localhost:4200` y `http://127.0.0.1:4200`, rechazado (403) para origen no registrado. E2E del shell, MJ y Murray: 12/12 Chromium/Firefox/WebKit. Los tests Murray interceptan la API.
- Suites backend repetidas después de las allowlists: MJ 149 tests pasan; Murray 27 pasan y 2 PostgreSQL se omiten por ausencia de Docker; Warren 143 pasan. Son pruebas locales de código. Durante la verificación, Warren y Murray no tenían procesos HTTP escuchando; se evitó reiniciar Warren por sus posibles efectos programados y Murray no se inició, por lo que sus CORS reales siguen sin comprobarse.
- El script `npm start` de Silver2 se corrigió porque Angular rechazaba `--strictPort`; ejecutar el comando de larga duración bajo timeout finito lo mata al vencer el límite, por lo que el frontend quedó iniciado como proceso en segundo plano y comprobado en `127.0.0.1:4200`.
- Parker: `Parker repository/README.md`, `docs/architecture.md` y `docs/REQUIREMENTS.md`.
- Silver2: `AGENTS.md`, `src/app/app.routes.ts`, `src/app/core/bootstrap/startup.service.ts`, `README.md`.
- Notificaciones: Silver2 `src/app/theme/header/global-notification-center.*`, `src/app/core/notifications/warren-notifications.service.ts` y su spec; Warren `00_FRONT/src/features/notifications/NotificationBell.tsx`, backend `WorkItemChangeNotificationController.java` y `WorkItemNotificationCorsIntegrationTest.java`.
- Plan: [Plan de integración](integration-plan.md).
- Actualización de criterios: 2026-11-30. Los IDs RAL-*, BOLT-*, MJ-* y MUR-* son propuestas de aceptación derivadas de las APIs y README revisados; requieren ejecución real y no cambian alcance ni autorización.
- Fecha base del inventario: 2026-11-26.
