# Cómo contribuir

## Flujo de trabajo

Trabajá como quieras. Para proponer un cambio, abrí un PR a `main` y explicá qué problema resuelve, qué cambió y cómo lo verificaste. No hace falta abrir un issue antes.

Antes de pedir revisión, corré `pnpm format:check`, `pnpm lint`, `pnpm typecheck` y `pnpm test`. GitHub Actions ejecuta esos mismos chequeos en los PRs a `main`.

- Procurá que cada commit sea chico y autocontenido.
- Los mensajes siguen Conventional Commits en español, con la descripción en minúscula y en infinitivo.

Si querés saber en qué hace falta ayuda o conversar una idea antes de empezar, mirá los [issues de FIUBA Reviews](https://github.com/regexPattern/fiuba-reviews/issues).

## Convenciones

- Escribí en castellano rioplatense informal, con voseo. Vale para la UI, la documentación, los comentarios y los PRs.
- Nombrá el dominio con los términos de `GLOSSARY.md`, nunca con los sinónimos que marca para evitar. Vale para el código, los tests, la UI y los commits.
- El dominio va en español. Los nombres estándar de React, de UI y de las capas técnicas van en inglés (`label`, `formAction`, `onX` en props, `handleX` en sus handlers, `model`, `server`, `ui`).

## Comentarios

En los archivos que tocás, conservá solo los comentarios que explican una restricción externa comprobable o identifican un dato, como el nombre de una materia junto a su código SIU.

Si un comentario explica una decisión propia, expresala con un nombre o un test y borrá el comentario. Ante un «no tocar», averiguá qué se rompería y protegé esa regla con un tipo, una validación o un test.

Revisá también las excepciones de lint y TypeScript. Si ocultan un error, corregí la causa y quitá la excepción.

## Migraciones de la base

Usá las migraciones de Drizzle para los cambios de esquema y las transformaciones de datos que necesiten. Por ejemplo, al mover el rol del docente a cada cátedra, copiá los roles existentes antes de eliminar la columna anterior.

Hacé las correcciones puntuales de datos por separado en cada entorno. Dejá fuera del repo esos scripts y los respaldos. Conservá las migraciones que ya se aplicaron.
