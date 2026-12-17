# Issue tracker en GitHub

Los issues y las especificaciones que se comparten viven en [GitHub Issues de FIUBA Reviews](https://github.com/regexPattern/fiuba-reviews/issues). Son públicos. Usá `gh` con `--repo regexPattern/fiuba-reviews` para apuntar al repositorio correcto incluso desde un fork. Si el trabajo contiene contexto reservado, consultá con `regexPattern` antes de publicarlo.

- **Consultar**. Usá `gh issue view <número> --json number,title,body,labels,comments,state,blockedBy`. Revisá el alcance, los criterios de aceptación y los bloqueos antes de implementar. Para encontrar issues existentes, usá `gh issue list` con los filtros que correspondan.
- **Publicar**. Si te piden registrar trabajo, buscá duplicados y usá `gh issue create --title "<título>" --body-file <archivo>`. Escribí el problema, el resultado esperado y, cuando corresponda, los criterios de aceptación en español. Si una skill te pide publicar una spec, ponela en el cuerpo del issue.
- **Dividir trabajo**. Si partís de un issue existente, creá los tickets con `gh issue create --parent <número>`. Para dependencias, usá `--blocked-by` al crear el issue o `gh issue edit <número> --add-blocked-by <bloqueante>`.
- **Actualizar**. Usá `gh issue edit` para aplicar el [mapeo de triage](triage-labels.md). Cuando corresponda actualizar un issue con el resultado, usá `gh issue comment <número> --body-file <archivo>` para resumir el cambio y enlazar el PR. Si te piden cerrarlo, registrá el motivo y ejecutá `gh issue close <número>`.

## Pull requests as a triage surface

**PRs as a request surface: no.** Las propuestas por PR se revisan en el propio PR. El triage de las skills se aplica a GitHub Issues.

## Wayfinding operations

- Creá el mapa como un issue con la etiqueta `wayfinder:map` y cada decisión como un sub-issue con la etiqueta `wayfinder:<tipo>` que indique la skill.
- Registrá los bloqueos con las dependencias de GitHub. Para elegir el próximo ticket, recorré los sub-issues del mapa en orden y elegí el primero que esté abierto, sin asignar y con todos los bloqueantes cerrados.
- Reclamá el ticket con `gh issue edit <número> --add-assignee @me`. Al resolverlo, registrá la decisión en un comentario, cerrá el sub-issue y enlazalo desde el mapa con un resumen breve.
