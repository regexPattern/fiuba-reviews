# Cómo contribuir

## Flujo de trabajo

1. Trabajá en una rama. Si necesitás un fork, creá la rama ahí.
2. Antes de pedir revisión, corré `pnpm format:check`, `pnpm lint`, `pnpm typecheck` y `pnpm test`. GitHub Actions ejecuta esos mismos chequeos en los PRs a `main`.
3. Abrí un PR a `main` y explicá qué problema resuelve, qué cambió y cómo lo verificaste. Podés proponer el cambio directamente en el PR.

- Procurá que cada commit sea chico y autocontenido.
- Los mensajes siguen Conventional Commits en español, con la descripción en minúscula y en infinitivo.

Si querés saber en qué hace falta ayuda o conversar una idea antes de empezar, mirá los [issues de FIUBA Reviews](https://github.com/regexPattern/fiuba-reviews/issues).

## Vocabulario

El dominio se nombra con los términos de `GLOSSARY.md`, en el código, los tests, la UI y los mensajes de commit. No se usan los sinónimos que el glosario marca para evitar.

## Convenciones de código

- Comentarios para lógica y decisiones no obvias.
- El dominio se nombra en español. Los nombres estándar de React, UI y capas técnicas van en inglés (`label`, `formAction`, `onX` en props, `handleX` en sus handlers, `model`, `server`, `ui`).
- Logs con `logger` de `@/server/logger`: `log.info({ ...campos }, "ofertas leídas")`. Mensaje en minúscula y sin puntuación final. Dos ideas se separan con coma.
