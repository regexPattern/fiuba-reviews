# Issue tracker: Markdown local

Los issues y specs de este repo viven como archivos markdown en `.scratch/`.

Los valores que leen las skills (`Status:`, `Type:`, `Blocked by:` y sus valores) se mantienen en inglés; el contenido de los issues se escribe en español.

## Convenciones

- Un directorio por feature: `.scratch/<feature-slug>/`
- La spec es `.scratch/<feature-slug>/spec.md`
- Los issues de implementación son un archivo por ticket en `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numerados desde `01`; nunca un único archivo con todos los tickets
- El estado de triage se registra con una línea `Status:` cerca del inicio de cada issue (ver `triage-labels.md` para los valores)
- Los comentarios y el historial de conversación se agregan al final del archivo bajo un encabezado `## Comentarios`

## Cuando una skill dice "publish to the issue tracker"

Crear un archivo nuevo en `.scratch/<feature-slug>/` (creando el directorio si hace falta).

## Cuando una skill dice "fetch the relevant ticket"

Leer el archivo en la ruta indicada. Normalmente el usuario pasa la ruta o el número del issue directamente.

## Operaciones de wayfinding

Las usa `/wayfinder`. El **mapa** es un archivo con un archivo **hijo** por ticket.

- **Mapa**: `.scratch/<effort>/map.md` (con las secciones Notas / Decisiones hasta ahora / Niebla).
- **Ticket hijo**: `.scratch/<effort>/issues/NN-<slug>.md`, numerado desde `01`, con la pregunta en el cuerpo. Una línea `Type:` registra el tipo de ticket (`research`/`prototype`/`grilling`/`task`); una línea `Status:` registra `claimed`/`resolved`.
- **Bloqueos**: una línea `Blocked by: NN, NN` cerca del inicio. Un ticket está desbloqueado cuando todos los archivos que lista están `resolved`.
- **Frontera**: recorrer `.scratch/<effort>/issues/` buscando archivos abiertos, desbloqueados y sin reclamar; gana el de menor número.
- **Reclamar**: poner `Status: claimed` y guardar antes de cualquier trabajo.
- **Resolver**: agregar la respuesta bajo un encabezado `## Respuesta`, poner `Status: resolved` y luego agregar un puntero de contexto (resumen + enlace) a Decisiones hasta ahora en `map.md`.
