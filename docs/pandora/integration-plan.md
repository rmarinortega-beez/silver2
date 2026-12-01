---
type: project
status: proposed
source: mixed
---

# Integración del ecosistema en Silver2

## Resumen ejecutivo

Silver2 debe ser el único frontend de usuario: navegación y páginas integradas en su aplicación Angular, sin cargar las aplicaciones web de Warren, MJ o Murray desde sus servidores ni mostrarlas en iframes. Los backends continúan siendo servicios locales independientes. Los bloqueos de arquitectura que quedan son concretar cómo se consumen las APIs desde el origen local de Silver2 y evaluar cómo extraer la gestión de Bolt a un backend propio.

Este documento es un plan de trabajo, no una aprobación de las propuestas de extracción ni un contrato definitivo de API. El código de cada repositorio sigue siendo la evidencia del comportamiento implementado.

## Estado y autoridad de las afirmaciones

| Categoría | Contenido |
|---|---|
| Decisión explícita del usuario | Un solo frontend local integrado en Silver2; backends como servicios separados; separar Rally del resto de Warren y sacar la gestión de Bolt a un backend propio si es técnicamente viable. Silver2 debe poder usar Parker sin incorporar gestión amplia del servicio. Las notificaciones de Warren se presentan en el centro global de notificaciones de Silver2, no en un panel propio de Warren. |
| Hechos verificados en repositorios | Silver2 es Angular standalone, aloja Concord localmente y ahora tiene un primer centro global de notificaciones en el header, conectado al adaptador de eventos de Warren. Warren tiene frontend React y backend Spring Boot que sirve la UI compilada en producción; Bolt y Rally API residen hoy en Warren. MJ expone `mountMjApp`. Murray tiene UI React y backend/API propios. Parker es un servicio macOS/CLI sin frontend ni API de red; Warren ya invoca esa CLI desde su backend para entregar recordatorios. |
| Propuesta de este plan | Integrar por capacidades detrás de rutas Silver2, establecer contratos de API y pruebas de paridad, y posponer cambios de persistencia o despliegue hasta acordar fronteras y propiedad de datos. |
| Pregunta abierta | Qué tecnología de UI se usará para MJ, cómo se enrutarán/protegerán las APIs desde el origen local de Silver2, qué mecanismo local mínimo permitirá invocar directamente Parker y si es viable extraer Bolt con ownership/recuperación seguros. |

## Avance de ejecución

- **Fase 0 — primer inventario técnico:** preparado en [Matriz de paridad inicial](parity-matrix.md). Se trazaron pantallas y flujos observados en el frontend actual y sus límites de backend.
- **Pendiente para cerrar Fase 0:** validar el alcance de paridad y decidir qué capacidades actuales deben mantenerse, reemplazarse por equivalentes Silver2 o quedar fuera. La matriz es propuesta y no equivale a aprobación del usuario.
- **Fase 1 — primer corte de notificaciones:** implementado el centro global en Silver2, con consulta/lectura de notificaciones Warren, estados de indisponibilidad, sondeo y CORS acotado para los orígenes de desarrollo `localhost:4200` y `127.0.0.1:4200`.
- **Recordatorios Warren — primer corte implementado:** Silver2 ofrece una ruta de recordatorios con CRUD, recurrencia, zona horaria, acciones de diálogo y vista de historial; la API de Warren conserva programación/estado y usa su cliente backend existente para invocar Parker. El navegador no llama a la CLI de Parker. CORS se limita a los dos orígenes de desarrollo; los orígenes de producción siguen sin definirse.
- **Fase 2 — Warren personal:** Silver2 presenta tareas personales, estados, capturas, comentarios, preferencias e historial de tareas archivadas; admite las operaciones personales que ofrece Warren. Las propuestas tienen un panel de revisión separado y exigen confirmación explícita para aprobar o rechazar; Warren conserva sus validaciones de pending/status y vigencia de la tarea. Rally-story writes siguen fuera de este corte.
- Silver2 mantiene cambios locales previos de Concord y del centro global; se preservaron sin mezclarlos en esta unidad.

## Objetivo y límites

### Dentro del alcance

- Un único shell y navegación Silver2 para Warren (Rally y capacidades no-Rally), Bolt, Parker, MJ, Murray y futuras incorporaciones.
- Mantener el comportamiento de usuario de cada producto y consumir sus servicios de backend por contratos explícitos.
- Acordar disponibilidad, errores, configuración, permisos, salud de servicio y pruebas de aceptación por capacidad.

### Fuera de alcance por ahora

- Fusionar bases de datos, repositorios, despliegues o ciclos de vida de los backends.
- Cambiar el modelo de datos, completar el desacople de Rally, activar otro proveedor o migrar datos como efecto implícito de integrar la UI.
- Hacer que Silver2 inicie, detenga o reinicie servicios. La guía vigente de Silver2 preserva una aplicación frontend independiente de los backends.
- Reemplazar la interfaz operativa de un módulo con un iframe o una pestaña que navegue a otro servidor frontend. Concord es una integración local existente, no un precedente para cargar los frontends de este plan como aplicaciones remotas.

## Inventario de capacidades y fronteras actuales

| Área | Capacidades que la integración debe cubrir | Estado observado y límite |
|---|---|---|
| Warren — Rally | Organización y credenciales; proyectos, equipos y personas; Feature/User Story/Task; importación y publicación Markdown; milestones; planificación y paquetes de release; marcas de despliegue. | La UI React vive en `Warren repository/00_FRONT`; el backend Spring Boot en `01_BACK` ofrece estas APIs y persiste en SQLite. Rally es el único proveedor implementado. La propuesta de contrato neutral en Pandora está marcada `proposed`, no es un contrato aprobado. |
| Warren — resto | Planificación personal, capturas e ideas, tareas, recordatorios, propuestas de tareas para revisión, avisos/notificaciones y otras capacidades no específicas del proveedor. | Actualmente comparte backend y aplicación con Rally. Los recordatorios los persiste Warren y se entregan a través de Parker; Parker no almacena calendarios ni recurrencias. Clasificar cada pantalla y endpoint antes de moverlos. |
| Bolt | Configurar workspaces y allowlists; revisar planes y estado de jobs; progreso; confirmaciones explícitas; ejecuciones de prompts reutilizables. | El runner vive en `Warren repository/bolt_runner`; el backend Warren contiene las rutas, persistencia y planificación de jobs. La meta confirmada es extraer la gestión a un backend propio si es viable; la separación requiere una frontera de servicio real, no solo mover la pantalla, y un plan de ownership/recuperación compatible. |
| MJ | Importar/retirar referencias a repositorios; estado, cambios, diff, historial, ramas, operaciones Git y gestión de Pull Requests. | UI React reutilizable con `mountMjApp(element, options)` y backend Spring Boot en `127.0.0.1:51937`. La UI puede montarse dentro de Silver2 sin cargar su shell Vite. El backend opera sobre repositorios locales; sus rutas mutables requieren conservar confirmaciones y validaciones existentes. |
| Murray | Registrar workspaces autorizados; descubrir y analizar proyectos Java; explorar símbolos, llamadas, evidencia, grafo y código. | UI React en `Murray repository/frontend`; API y almacenamiento propios. El acceso a workspace es de lectura/escritura y no hay autenticación: debe seguir limitado a raíces explícitamente autorizadas y a la máquina de confianza. |
| Parker | Invocar el envío de notificaciones desde una capacidad integrada en Silver2. | Servicio de usuario macOS instalado mediante `launchd`, observador de documentación y CLI. No escucha en red y el requisito documentado excluye expresamente API, servidor, base de datos e historial. No existe hoy un frontend Parker que se pueda integrar; el nuevo alcance no incluye administrar su watcher ni LaunchAgent. |
| Silver2 | Shell, rutas, navegación y experiencia común. | Angular standalone basado en Ng-Matero; conserva `AdminLayout`, `core/`, `shared/`, `routes/` y `theme/`. Concord está servido como recursos locales y aislados. La guía del repo prohíbe depender de otros workspaces en runtime. |

## Arquitectura objetivo propuesta

1. **Silver2 posee toda la presentación y navegación.** Cada capacidad se abre como ruta o sección dentro de la aplicación. No se cargan URLs de frontends independientes ni se usa un iframe como mecanismo de integración.
2. **Los servicios conservan propiedad de dominio y datos.** Warren, MJ, Murray, Parker y el servicio Bolt (si se extrae) mantienen sus persistencias, operaciones y ciclos de vida.
3. **La UI consume adaptadores de API por servicio.** En Silver2, cada feature tendrá un cliente tipado separado (por ejemplo, `warren-rally`, `warren-planning`, `bolt`, `mj`, `murray`, `parker`) y estados uniformes de carga, indisponibilidad y error. No se crean modelos compartidos de negocio por comodidad; solo contratos de integración explícitos y versionables.
4. **No añadir un backend anfitrión por defecto.** La guía actual mantiene Silver2 independiente de backend. Antes de codificar, decidir entre CORS local estricto por origen y proxy de desarrollo/paquete. Si luego se justifica un gateway/BFF, será un componente explícito con alcance y seguridad propios, no una fusión de backends.
5. **La separación de módulos es lógica y operativa, no necesariamente tecnológica.** Una UI React montada como componente local dentro de Silver2 puede ser una etapa de transición si sus assets forman parte del build de Silver2 y no dependen de un servidor frontend aparte. Para mantener cohesión y evitar dos shells, preferir páginas Angular nuevas cuando la reescritura no ponga en riesgo la paridad; MJ ya ofrece una API de montaje que permite evaluar un adaptador embebido de bajo riesgo.
6. **Silver2 presenta las notificaciones de Warren en su centro global.** No se conserva un bell/panel de notificaciones independiente dentro del módulo Warren. Warren puede seguir siendo propietario de sus registros y estados de lectura; Silver2 reúne su presentación global junto con las notificaciones de otras capacidades.
7. **Parker se integra para usar su capacidad, no para administrar todo el servicio.** El alcance confirmado es que Silver2 pueda invocar Parker para enviar notificaciones; no implica trasladar a Silver2 la vigilancia/sincronización de documentos, el ciclo de vida del LaunchAgent, preferencias amplias ni un dashboard de Parker.
8. **Una acción de interfaz no amplía permisos.** Mantener límites loopback, validación de origen, allowlists de filesystem/repositorios, confirmaciones para efectos Git/publicación/ejecución y protección de secretos. Silver2 no debe recibir ni persistir credenciales de proveedor que actualmente pertenecen al backend.

## Fases de ejecución y puertas de salida

### Fase 0 — Baseline y mapa de paridad

- Crear inventario de pantallas, acciones, endpoints, efectos persistentes, permisos y datos visibles por área.
- Distinguir explícitamente Rally, capacidades Warren no-Rally y Bolt; etiquetar cada elemento como conservar, retirar con aprobación o pendiente de confirmar.
- Guardar capturas/recorridos de referencia y pruebas de aceptación de los flujos críticos antes de mover UI.
- Resolver si el alcance incluye todas las capacidades actuales o un primer corte priorizado; no usar “integrar el frontend” como motivo para omitir funciones.

**Salida:** mapa aprobado de capacidades y checklist de paridad. El inventario inicial está preparado; se mantiene pendiente la validación del alcance. Servicios y datos actuales permanecen intactos.

### Fase 1 — Contrato de integración y shell

- Fijar origen/puerto de Silver2 en cada modo de ejecución y la estrategia de llamadas API por servicio.
- Revisar CORS actual de Warren para cada API y habilitar únicamente los handlers integrados para los orígenes exactos de desarrollo `localhost:4200` y `127.0.0.1:4200`; las allowlists siguen siendo por controlador/ruta, no globales.
- Determinar cómo Murray publica su API a una UI servida por Silver2; el Compose actual publica el frontend en loopback y mantiene API/PostgreSQL en red privada, mientras el modo local tiene API propia.
- Definir descubrimiento de servicios, health/readiness, configuración sin secretos en el bundle, fallos cuando un servicio no esté disponible y las necesidades de empaquetado local.
- Extender el centro global por adaptadores cuando se integren nuevas fuentes; el primer corte implementado consulta Warren, presenta unread/read y preserva el marcado leído en el backend. No crear una bandeja paralela en Warren.
- Diseñar la invocación mínima local de Parker desde Silver2. Parker hoy solo expone CLI, así que esta decisión debe preservar la frontera local y no convertirlo en gestor general de servicios.
- Establecer namespaces, navegación e internacionalización respetando la arquitectura Silver2 y sus idiomas actuales.

**Salida:** primer contrato para notificaciones Warren implementado. Los orígenes loopback exactos también se configuraron y probaron en los handlers usados por las integraciones implementadas; quedan pendientes los servicios reales no disponibles, otros contratos/orígenes y el mecanismo de uso de Parker fuera de los recordatorios Warren.

### Fase 2 — Warren dividido en capacidades; extracción de Bolt

- Separar la experiencia Warren en tres áreas de navegación Silver2: Rally, Warren personal/otras capacidades y Bolt.
- Para Rally, conservar el backend propietario de configuración, integración de proveedor, credencial cifrada y persistencia hasta que exista una decisión de arquitectura distinta.
- Migrar la lista/bell actual de cambios de User Stories a la superficie global de notificaciones de Silver2. Conservar las operaciones de consulta y marcado como leído en Warren mientras el backend siga siendo su propietario; no replicar esa lista dentro de la navegación Warren.
- Evaluar extracción de Bolt como servicio desplegable separado: API, scheduler, persistencia/jobs, workspaces/allowlists, confirmaciones y operación del runner. Definir ownership de estado e idempotencia antes de mover jobs activos.
- Conservar contrato y comportamiento durante migración; introducir compatibilidad/adaptadores antes de retirar rutas actuales. No trasladar ni renombrar columnas o bases de datos como parte de la integración de frontend.
- Migrar las pantallas en incrementos, empezando por flujos de lectura y después operaciones con efectos; contrastar respuestas y resultados con la UI de referencia.
- Lectura y escritura personal implementadas en Silver2 para tareas, estados, capturas, comentarios y preferencias. La revisión de propuestas se integra en un panel separado con confirmación explícita; Warren retiene el gate de dominio. No se integran los cambios que publican o modifican Stories en Rally.
- Primer corte Rally de solo lectura: proyectos/equipos configurados y grupos Feature/Stories en Silver2. CORS de Silver2 se añade solo a los handlers GET requeridos; no habilita los endpoints de organización ni de cartera mutables. El GET de grupos observa Stories localmente en Warren, sin escribir en Rally. La paridad más amplia sigue pendiente.
- Primer write de Rally: edición de campos de User Story en Silver2 (título, descripción, notas, schedule state, estimate, flags blocked/ready, criterios y owner) con confirmación humana y envío diferencial por PATCH. Warren valida la lista de campos, los valores, la pertenencia al proyecto y que el owner esté configurado; CORS PATCH se limita a `/stories/{storyId}`. No incluye Tasks, publicación, cambios de asociaciones de milestones, releases ni deployments.
- Segundo corte Rally: consulta y edición de Tasks bajo User Story. Silver2 usa los endpoints existentes de Warren para cargar Tasks y editar nombre, estado, descripción, notas y owner con confirmación humana y PATCH diferencial. Warren valida fields/valores/owner y pertenencia de Task a la Story; CORS se amplía únicamente a GET/PATCH de `stories/{storyId}/tasks`. No incluye crear/eliminar Tasks, cambios de asociaciones de milestones, releases, deployments ni publicación Markdown.
- Tercer corte Rally: filtros múltiples del dashboard por estado y responsable, combinables entre sí y con el filtro de texto. La semántica sigue Warren: estados vacíos equivalen a todos, estado ausente se trata como `New`, responsables vacíos equivalen a todos y Stories aceptadas sin responsable no aparecen bajo `Unassigned`. No requiere endpoints ni escrituras nuevos; gestión de asociaciones de milestones, releases, deployments y publicación Markdown permanecen fuera del corte.
- Cuarto corte Rally: primera personalización local de Feature cards en Silver2: ocultar/mostrar y reordenar con controles accesibles; las preferencias se guardan por proyecto en el navegador, sin nuevas APIs ni writes a Rally. Este corte no afirma paridad completa con el editor Warren (tarjetas por miembro, tamaños, widgets de estado/stale y asignaciones siguen pendientes).
- Quinto corte Rally: detalle de solo lectura de User Story con metadatos y texto ya incluidos en la respuesta de Feature groups. El contenido se representa como texto escapado por Angular; no se agregan endpoints ni writes. Deployments asociados no se incorporan porque siguen fuera del alcance vigente.
- Sexto corte Rally: tarjetas de workload para cada miembro configurado del equipo, agrupando sus Stories del resultado actual y respetando los filtros activos. El orden y la visibilidad se guardan localmente por proyecto dentro de la preferencia de layout existente; no requiere endpoint ni write a Rally.
- Séptimo corte Rally: tarjeta Unassigned de solo lectura basada en los Feature groups existentes. Incluye Stories sin Rally user ID válido o cuyo ID no está en el roster del equipo, además de Features vacías; excluye Stories Accepted y respeta los filtros activos. La visibilidad se guarda por proyecto en la preferencia local existente. Sin endpoints ni writes nuevos a Rally.
- Octavo corte Rally: tarjeta Project overview opcional para el proyecto actual, con Stories abiertas, bloqueadas, stale, en progreso y aceptadas derivados de los datos y filtros actuales. Stale usa LastUpdateDate o CreationDate con umbral de siete días, en línea con Warren. Oculta por defecto y configurable por proyecto en `localStorage`; sin endpoints ni writes. Resúmenes por estado y tarjetas stale/assignment siguen pendientes.
- Noveno corte Rally: tarjeta Stories by state opcional, con conteos New/Defined/In-Progress/Completed/Accepted derivados de las Stories después de los filtros activos; las Stories sin ScheduleState cuentan como New, siguiendo Warren. Oculta por defecto, su visibilidad se guarda por proyecto; sin endpoints ni writes. La tarjeta de Stories stale y las tarjetas de assignment continúan pendientes.
- Décimo corte Rally: tarjeta Stale Stories opcional, oculta por defecto, con filtros locales adicionales por estado y responsable, detalle de solo lectura y preferencias por proyecto. Replica Warren: stale si supera estrictamente siete días, fecha `LastUpdateDate ?? CreationDate`, exclusión de timestamp inválido y orden de más antiguo a más reciente. No agrega endpoints ni writes a Rally. La personalización básica de Feature cards, tarjetas de equipo y Unassigned, además de los resúmenes Project overview/Stories by state, quedó cubierta en los cortes previos.
- Undécimo corte Rally de solo lectura: ruta Milestones en Silver2 para buscar milestones del proyecto Warren seleccionado y consultar las User Stories asociadas. CORS permite únicamente los GET de búsqueda y stories asociadas desde `http://localhost:4200` y `http://127.0.0.1:4200`, con pruebas de rechazo de orígenes externos. No expone la búsqueda de Stories ni writes de asociación, y no envía cambios a Rally.
- Duodécimo corte Rally: búsqueda de Stories y vinculación/desvinculación de asociación con Milestone desde la ruta dedicada. Cada cambio requiere confirmación nativa modal; antes de reemplazar asociaciones, Silver2 lee las existentes y preserva las que no cambian. CORS se amplía solo para búsqueda de Stories GET, asociaciones actuales GET y PUT dedicado de asociación, con origen loopback Silver2 exacto; se prueban los flujos frontend con mocks y CORS sin ejecutar writes Rally reales.

**Salida:** módulos de Silver2 separados desde la perspectiva de usuario; Bolt tiene una frontera y dueño de servicio aprobados, o el bloqueo se documenta explícitamente sin afirmar que ya está desacoplado.

### Fase 3 — Integrar MJ

- Usar `mountMjApp` para montar el bundle local dentro de una ruta Angular, aislar estilos y destruir el mount al abandonar la ruta.
- Validar tema, altura/resize, navegación, internacionalización requerida y peticiones API desde el origen Silver2.
- Si el spike compromete accesibilidad, estilos o build, planificar migración de presentación por pantallas sin cambiar el backend ni la API Git.
- Probar particularmente stage/unstage, commit, checkout, ramas, reset, publicación y Pull Requests; las operaciones de escritura conservan las reglas de confirmación y estado limpio.

**Salida:** primer montaje MJ local disponible en `/mj`, sin abrir su shell Vite; la paridad funcional y las operaciones Git/PR siguen pendientes de aceptación específica.

### Fase 4 — Integrar Murray y usar Parker desde Silver2

- Integrar las vistas de Murray sin exponer su frontend independiente. El bundle local ya está montado en `/murray` con Shadow DOM; nunca relajar su allowlist ni publicar el API/database en la red.
- Probar navegación de workspace, análisis, paginación, expansión del grafo, evidencia, código fuente y fallos/tiempos largos.
- Integrar únicamente el uso de Parker para enviar notificaciones desde Silver2. No añadir gestión de watcher, sincronización, LaunchAgent, preferencias extensas ni administración de procesos salvo nueva decisión.
- Diseñar un invocador local mínimo y seguro para Parker: el producto actual solo ofrece CLI y sus requisitos excluyen API de red. No llamar al CLI desde JavaScript ni convertir Parker silenciosamente en un servicio de red; evaluar un bridge nativo o un endpoint estrictamente local solo si su frontera queda autorizada.

**Salida:** Murray integrado con el mismo límite de confianza; Silver2 puede invocar el envío de notificaciones de Parker por el mecanismo local que se apruebe, sin presentar una consola de gestión de Parker.

### Fase 5 — Paridad, operación y migración de uso

- Ejecutar pruebas unitarias de clientes, pruebas de contrato contra cada backend y end-to-end de navegación y flujos críticos.
- Verificar build limpio de Silver2 y empaquetado final: no depender de Vite/apps remotas, rutas de desarrollo o carpetas de otros repositorios.
- Probar servicios apagados/arrancando, timeout, errores, configuración inválida y recuperación sin perder formularios ni duplicar operaciones.
- Documentar cómo instalar/arrancar cada backend por separado, direcciones y salud, configuración, logs y recuperación; Silver2 solo detecta e informa disponibilidad.
- Retirar la navegación habitual hacia frontends antiguos únicamente tras aprobar y completar la matriz de paridad. Mantener reversión por servicio y conservar datos.

**Salida:** criterios de aceptación cumplidos y revisión de seguridad/calidad separada para cada cambio de backend y frontend.

## Pruebas de paridad y aceptación

- Cada capacidad presente hoy tiene fila en el inventario con su prueba de referencia y su equivalente integrado; las diferencias requieren decisión explícita.
- Las capacidades aún pendientes cuentan con escenarios reproducibles identificados por dominio/ID en [Matriz de paridad inicial](parity-matrix.md); definirlos no equivale a ejecutarlos ni autoriza efectos externos.
- La UI integrada no inicia una aplicación web remota ni depende de que Vite esté activo.
- La indisponibilidad de un backend no rompe el shell ni las rutas de otros módulos; se muestra servicio/función afectada y acción de recuperación segura.
- CORS/origen, loopback, secretos, filesystem allowlists y operaciones mutables se prueban desde el origen real de Silver2, no solo desde `localhost` de desarrollo.
- Los flujos con publicación Rally, confirmación/ejecución Bolt, operaciones Git/MJ, análisis/escritura de Murray y notificación Parker tienen pruebas de efectos y de rechazo.
- Los datos existentes sobreviven a actualizar Silver2 y a actualizar o reiniciar cada microservicio; no hay migración de datos sin plan específico y respaldo/rollback.

## Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| “Un frontend” interpretado como “una sola base de código/tecnología” lleva a reescritura masiva. | Integrar presentación en Silver2 por etapas; portación Angular o mount local son decisiones de implementación, con paridad y coste demostrados. |
| El origen Silver2 no está permitido por los backends actuales. | Resolver orígenes, cookies/headers y proxy antes de las pantallas; probar con el origen empaquetado, no relajar CORS globalmente. |
| Bolt parece separado en el menú pero sigue acoplado a rutas, tablas, scheduler y runner Warren. | Tratar extracción de servicio como trabajo backend y puerta de arquitectura; auditar jobs activos, propiedad de datos, reinicio y compatibilidad. |
| Desacople de Rally todavía propuesto se confunde con decisión aprobada. | Mantener la nota de Warren como propuesta y no basar el primer release en un proveedor neutral no aprobado. |
| Murray puede modificar repositorios y carece de autenticación. | Conservar acceso local de confianza y allowlists; Silver2 no amplía el workspace accesible. |
| Parker solo ofrece CLI y no tiene API/UI; sus requisitos excluyen red. | Mantener el alcance mínimo de invocación confirmado por el usuario y diseñar un mecanismo local acotado; no exponer funciones administrativas ni abrir una API de red por defecto. |
| Migrar UI pierde funcionalidad o semántica de confirmación. | Checklist por feature y aceptación basada en efectos observables, no en semejanza visual. |
| Dependencias de React/Angular, CSS o tema colisionan. | Spike aislado de `mountMjApp`, bundle y estilos scoped; no añadir dependencias runtime de workspaces ajenos. |

## Decisiones pendientes antes de comprometer fases

1. ¿Qué estrategia de API local se adopta para Silver2, siempre servida en localhost: acceso directo con CORS de allowlist o proxy? ¿Cuál será el origen exacto (esquema, hostname y puerto) en cada modo de ejecución?
2. ¿Es viable sacar la gestión de Bolt a un backend propio? El análisis debe cubrir API, scheduler, runner, stores, ownership de estado, recuperación y compatibilidad/migración; no declarar la separación hasta que la frontera de servicio esté implementada.
3. ¿Qué alcance funcional exacto del Warren no-Rally se integra en el primer corte y qué capacidades quedan fuera?
4. ¿Se acepta `mountMjApp` como puente embebido inicial o se prefiere portar cada pantalla a Angular? Recomendar elegirlo tras un spike comparativo con build, tema, accesibilidad y mantenimiento.
5. ¿Qué mecanismo local seguro y acotado permitirá invocar directamente Parker desde Silver2, dado que el producto actual solo expone CLI y no API de red? El uso indirecto existente desde recordatorios Warren no implica que Silver2 invoque Parker directamente.

### Aclaraciones confirmadas por el usuario — 2026-12-01

- Silver2 será siempre una aplicación web local servida en `localhost`; no se contempla un contenedor de escritorio. Esto resuelve la anterior duda sobre modo local/escritorio. Sigue pendiente elegir acceso directo con CORS acotado o proxy y fijar el origen exacto (esquema, hostname y puerto), que debe coincidir con las allowlists de cada API.
- “Separar Bolt” significa sacar su gestión a un backend propio, si el análisis técnico confirma que es viable. El objetivo de separación de servicio queda confirmado; siguen pendientes el diseño de extracción y la viabilidad respecto de API, scheduler, runner, stores SQLite, workspaces/allowlists, confirmaciones, recuperación y compatibilidad/migración de estado.
- Se mantienen las decisiones previas: frontend único en Silver2; backends como servicios separados; alcance de Parker limitado a poder usar el envío de notificaciones, sin trasladar su administración general; notificaciones de Warren en el centro global de Silver2.
- Estas aclaraciones no cierran la estrategia de integración de MJ (montaje local de `mountMjApp` frente a portación Angular), el mecanismo local específico para invocar Parker desde Silver2, ni la priorización del alcance Warren no-Rally para cada corte.

### Evidencia revisada para las decisiones de origen y empaquetado — 2026-11-30

- Silver2 consume Warren mediante URL absoluta de entorno (`warrenApiUrl`); desarrollo y producción tienen como valor por defecto `http://127.0.0.1:38473`. El README condiciona su uso a CORS y deja sin definir el origen de producción.
- Warren concede CORS por controlador/ruta. Algunos handlers de organización y portafolio usados en Silver2 permiten `localhost:4200` y `127.0.0.1:4200`, pero el resto mantiene listas heredadas distintas; no se debe extrapolar una allowlist universal.
- MJ API y Murray API se enlazan a loopback (`51937` y, por defecto, `8080`); sus proxies de Vite cubren desarrollo (`/api`), no acreditan CORS ni un proxy de producción. El allowlist de origen de Murray documentado en `application.yml` corresponde al endpoint MCP, no demuestra CORS para sus endpoints REST.
- Los controladores `BoltWorkflowController`, `BoltPromptController` y `BoltWorkspaceController` permiten actualmente `localhost:38417`, `127.0.0.1:38417` y `localhost:5173`, no los orígenes de desarrollo Angular `localhost:4200`/`127.0.0.1:4200`. La interfaz Silver2 no puede asumir acceso browser a esas rutas; cualquier allowlist nueva queda bloqueada por la decisión de origen/ejecución.
- La frontera Bolt actual no es un servicio independiente: las rutas REST y el scheduler viven en el backend Spring de Warren; `BoltWorkflowService` ejecuta `python -m bolt.cli` como subprocess. El backend persiste jobs y confirmaciones en el SQLite configurado para Warren y pasa al CLI otro store (`Bolt runner local SQLite store`) para estado operativo/checkpoints. El LaunchAgent instalado supervisa solo el backend Warren, que a su vez puede reiniciar como unidad; no hay LaunchAgent Bolt separado. La extracción debe decidir ownership y migración/compatibilidad para ambos stores, scheduler y recuperación, no solo mover el runner. Evidencia: Warren `BoltWorkflowService`, `BoltWorkflowRepository`, `application.yml` y `scripts/install-launch-agents.sh`.
- Warren Appearance guarda localmente el modo y seis colores configurables por cada paleta light/dark; Silver2 ofrece modos `light`/`dark`/`auto` y opciones de layout, pero no editor de paletas. Por lo tanto, usar el tema global Silver2 evitaría duplicar el modo, pero no conserva actualmente toda preferencia visual Warren; hace falta confirmar si los colores personalizados quedan fuera o se incorporan al ownership global.
- La ruta Architecture Warren sirve un HTML local, pero el backend también ofrece editor de código: solo acepta archivos en `verified-sources.json`, bloquea rutas fuera del checkout y symlinks, exige origen Warren/same-origin, detecta escrituras obsoletas y limita requests a 1 MiB. No equivale a un visor puramente pasivo. La inclusión en Silver2 requiere decisión de alcance y un modelo de confianza explícito; no ampliar el filesystem allowlist.
- El POC de montaje de MJ demuestra build Vite y ciclo de vida con API stub, no resuelve el bundling Angular ni el origen/API real.
- Por tanto, no se amplían allowlists CORS ni se incorpora un proxy/BFF por inferencia. Se requiere acordar primero el modo estable de ejecución de Silver2 y su origen; después se puede probar cada API con allowlists mínimos. La evidencia se verificó en Silver2 `src/environments/{environment,environment.prod}.ts`, Warren `OrganizationController`, `PortfolioController` y controladores de capacidades, MJ `backend/src/main/resources/application.properties`, Murray `server/src/main/resources/application.yml` y `frontend/vite.config.ts`.

La interfaz conceptual de las notificaciones de Warren ya está decidida: deben aparecer en el centro global de Silver2, no en uno propio de Warren. El primer adaptador global está implementado; quedan fuentes futuras.

### Evidencia de integración y CORS — 2026-11-30, verificación posterior

- Se reinició Silver2 con `npm start` y quedó escuchando en `127.0.0.1:4200`; la respuesta de `/` fue HTTP 200. Se corrigió su script `start`, que antes pasaba `--strictPort`, argumento no reconocido por la CLI Angular.
- MJ ya no rechaza el alias IPv4: desde Chromium en `http://127.0.0.1:4200/mj`, el mount real cargó el repositorio `Warren repository`, conservó el título `Silver2` y no generó errores de consola/página. El preflight POST de importación responde 200 tanto para `localhost:4200` como `127.0.0.1:4200`; un origen no registrado responde 403. La respuesta real GET `/api/repositories` también incluye el allow-origin exacto.
- Las pruebas backend actuales pasan: MJ `./mvnw -q test` (149 tests, incluido el test REST CORS); Murray `mvn -q test` (27 pasan, 2 PostgreSQL omitidos por falta de Docker); Warren `mvn test` (143 pasan, incluidos Bolt y pruebas de CORS de las rutas integradas).
- Murray (`127.0.0.1:8080`) y Warren (`127.0.0.1:38473`) no estaban escuchando durante la comprobación HTTP real; sus resultados de CORS son de suites de integración/unitarias, no de procesos instalados. No se reiniciaron: el backend Warren puede ejecutar tareas programadas y el usuario no autorizó efectos operativos externos.
- E2E Silver2 Chromium/Firefox/WebKit: 12 pasaron, incluyendo el mount MJ y el mount aislado Murray. El test de Murray intercepta su API; no acredita conectividad con un backend Murray real.
- Esto verifica arranque, CORS y el primer montaje, no completa los casos MJ/Murray de la matriz ni la paridad funcional, el origen empaquetado de producción o los flujos con efectos.

El spike aislado de MJ en `isolated local MJ mount experiment (not included here)` verificó el mount/unmount y el aislamiento básico de CSS en desarrollo y en una build Vite de producción con API simulada. No se promovió código. La decisión de integrar con `mountMjApp` o portar las pantallas a Angular permanece abierta: faltan empaquetado Angular, contrato de API/origen, tema real, accesibilidad y paridad funcional.

El 2026-11-30 se añadieron a la matriz casos de aceptación propuestos para capacidades pendientes de Rally, Bolt, MJ y Murray. Son criterios derivados de las rutas/API y README de los repositorios; todavía requieren ejecución con servicios reales, fixtures/sandbox y evidencia registrada. Los casos que dependen del origen empaquetado siguen bloqueados por la decisión de modo/origen; la prueba no autoriza operaciones Rally/Git/deploy sobre datos reales.

El 2026-11-30 se ejecutaron las suites y builds existentes de Silver2, Warren backend/frontend, Bolt runner, MJ backend/frontend y Murray backend/frontend. Resultado: 591 tests pasan y 2 pruebas PostgreSQL se omiten por falta de Docker; los builds pasan con advertencias de bundle/dependencias y budgets Sass anotadas en la matriz. Los backends Java se validaron con Corretto 21.0.12.1. Esta evidencia es de calidad local del código fuente, no acredita integración Silver2, CORS desde el origen empaquetado ni paridad E2E; ver [Matriz de paridad inicial](parity-matrix.md).

## Secuencia recomendada de entregables

1. Inventario de capacidades y pruebas de paridad.
2. Contratos, estrategia de origen/seguridad y prueba técnica de montaje de MJ.
3. Rutas y shell/adaptadores de Silver2 más módulo Warren no-Rally de bajo riesgo.
4. Flujos Rally y luego Bolt, con una decisión explícita y un plan de extracción compatible.
5. MJ y Murray integrados; resolución del contrato Parker.
6. Verificación de paridad, seguridad, instalación local y reversión.

La secuencia no implica autorización para desplegar, eliminar frontends existentes o migrar datos. Cada cambio de servicio y cada operación de publicación/despliegue conserva su propia autorización.

## Protocolos aplicables

- `engineering.protocols.catalog` — aprobado, reglas de precedencia y autoridad.
- `engineering.nexus.filesystem` — aprobado, aplicación parcial; identidad y ubicación.
- `engineering.projects.identity` — aprobado; proyectos, componentes y servicios son entidades distintas.
- `engineering.environments.configuration` — aprobado, implementación pendiente; configuración y secretos.
- `engineering.services.runtime-ports` — aprobado, implementación pendiente; endpoints, salud, puertos y arranque.
- `engineering.security.permissions` — aprobado, implementación pendiente; confianza, permisos y mínimo privilegio.
- `engineering.data.lifecycle` — aprobado, implementación pendiente; propiedad, migración y recuperación de datos.
- `engineering.quality.reproducible-builds` — aprobado, implementación pendiente; pruebas y builds.
- `engineering.deployment.lifecycle` — aprobado, implementación pendiente; autoridad operativa y despliegue separado.

La instrucción explícita del usuario (un solo frontend en Silver2) prevalece sobre el diseño anterior de Silver, que proponía iframes a frontends independientes. Las notas anteriores de Silver no se reescriben: esa arquitectura no es el objetivo de Silver2.

## Procedencia

- Instrucción del usuario, 2026-11-26: integrar Warren separando Rally, Bolt separado de Warren, el resto de Warren, Parker, MJ, Murray y futuras incorporaciones; frontend único en Silver2 y backends como microservicios, con posible división del backend de Warren.
- Aclaración del usuario, 2026-11-26: Silver2 solo necesita poder usar Parker; las notificaciones que Warren gestiona deben integrarse en las notificaciones globales de Silver2, sin un panel independiente de Warren.
- Implementación de recordatorios, 2026-11-26: Silver2 gestiona recordatorios Warren mediante su API existente; Warren sigue siendo dueño del calendario y emisor hacia Parker.
- Implementación de Warren personal, 2026-11-26: Silver2 incorpora las escrituras personales disponibles en la API Warren; Rally y propuestas mantienen límites y gates separados.
- Silver2: `AGENTS.md`, `README.md`, `src/app/app.routes.ts`, `src/app/routes/concord/concord.ts`.
- Recordatorios: Silver2 `src/app/routes/reminders/`, `src/app/app.routes.ts`, `src/app/core/bootstrap/startup.service.ts`; Warren `01_BACK/src/main/java/com/warren/infrastructure/web/PersonalReminderController.java` y `PersonalReminderCorsIntegrationTest.java`.
- Warren personal: Silver2 `src/app/routes/personal-planning/`; Warren `01_BACK/src/main/java/com/warren/infrastructure/web/PersonalPlanningController.java` y `PersonalPlanningReadCorsIntegrationTest.java`.
- Warren: `Warren repository/README.md`, `00_FRONT/README.md`, `01_BACK/README.md`, `bolt_runner/README.md`.
- MJ: `MJ repository/README.md`.
- Murray: `Murray repository/README.md`.
- Parker: `Parker repository/README.md`, `docs/architecture.md`, `docs/REQUIREMENTS.md`.
- Rally: una nota de Pandora sobre el desacople de Rally, con estado `proposed`.
- Silver: una nota histórica de Pandora para el proyecto Silver anterior proponía una integración mediante iframe; ese diseño no se adopta para Silver2.
- Protocolos: catálogo transversal de Pandora y protocolos indicados arriba.
- Fecha de análisis: 2026-11-26.
