# Seguimiento de issues en GitHub

Los [issues de FIUBA Reviews](https://github.com/regexPattern/fiuba-reviews/issues) son públicos. Ahí compartimos las especificaciones. Si el trabajo incluye información reservada, consultá con `regexPattern` antes de publicarla.

Agregá `--repo regexPattern/fiuba-reviews` a cada comando de `gh` para trabajar en el repositorio correcto incluso desde un fork.

## Consultar un issue

Buscá con `gh issue list` y los filtros que correspondan. Usá `gh issue view <número> --json number,title,body,labels,comments,state,blockedBy` para revisar el alcance, los criterios de aceptación y los bloqueos antes de implementar.

## Publicar un issue

Si te piden registrar trabajo, buscá duplicados antes de usar `gh issue create --title "<título>" --body-file <archivo>`. Escribí en español el problema y el resultado esperado. Incluí los criterios de aceptación cuando corresponda. Si una skill te pide publicar una especificación, ponela en el cuerpo del issue.

## Dividir el trabajo

Si partís de un issue existente, creá los subissues con `gh issue create --parent <número>`. Para indicar una dependencia, usá `--blocked-by` al crear el issue o `gh issue edit <número> --add-blocked-by <bloqueante>` después.

## Actualizar un issue

Aplicá las [etiquetas de triage](triage-labels.md) con `gh issue edit`. Cuando corresponda informar el resultado, resumí el cambio y enlazá el pull request con `gh issue comment <número> --body-file <archivo>`. Si te piden cerrar el issue, registrá el motivo y ejecutá `gh issue close <número>`.

## Pull requests as a triage surface

**PRs as a request surface: no.** Revisá cada propuesta en su pull request. Las skills de triage solo se aplican a los issues de GitHub.
