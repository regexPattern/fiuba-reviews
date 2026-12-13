# Cómo contribuir

## Flujo de trabajo

- Se sigue trunk-based development: `main` es el tronco y se trabaja directamente sobre él, sin ramas ni pull requests.
- Cada commit es un cambio chico y autocontenido que deja `main` funcionando: antes de commitear tienen que pasar `pnpm typecheck` y `pnpm test`.
- Los mensajes siguen Conventional Commits en castellano, con la descripción en minúscula y en infinitivo: `refactor: separar agruparPorDocentes de planificarCatedras`. El hook de commitizen lo verifica.
- El hook de pre-commit corre `oxfmt --check`; si falla, `pnpm format` arregla el formato.

## Vocabulario

El dominio se nombra con los términos de `GLOSSARY.md`, en el código, los tests, la UI y los mensajes de commit. No se usan los sinónimos que el glosario marca para evitar.

## Convenciones de código

- Comentarios para lógica y decisiones no obvias.
- El dominio se nombra en castellano. Los nombres estándar de React, UI y capas técnicas van en inglés (`label`, `formAction`, `onX` en props, `handleX` en sus handlers, `model`, `server`, `ui`).
- Logs con `logger` de `@/server/logger`: `log.info({ ...campos }, "ofertas leídas")`. Mensaje en minúscula y sin puntuación final. Dos ideas se separan con coma.
