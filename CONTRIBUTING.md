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
- Un comentario solo puede decir lo que el código no dice. Hay tres casos, y cualquier otro comentario se borra:
  - una restricción de una dependencia externa que no controlamos,
  - el porqué de una decisión no obvia,
  - una etiqueta de datos, como el nombre de la materia junto a un código SIU.

## Migraciones de la base

Usá las migraciones de Drizzle para los cambios de esquema y las transformaciones de datos que necesiten. Por ejemplo, al mover el rol del docente a cada cátedra, copiá los roles existentes antes de eliminar la columna anterior.

Hacé las correcciones puntuales de datos por separado en cada entorno. Dejá fuera del repo esos scripts y los respaldos. Conservá las migraciones que ya se aplicaron.
