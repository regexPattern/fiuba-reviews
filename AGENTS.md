## Agent skills

### Issue tracker

Los issues y specs viven como archivos markdown locales en `.scratch/<feature>/`. Ver `docs/agents/issue-tracker.md`.

### Triage labels

Vocabulario por defecto de cinco roles (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), registrado como línea `Status:` en cada issue. Ver `docs/agents/triage-labels.md`.

### Domain docs

Contexto único: un `GLOSSARY.md` y `docs/adr/` en la raíz del repo. Ver `docs/agents/domain.md`.

## Convenciones de código

- Comentarios para lógica y decisiones no obvias.
- El dominio se nombra en castellano. Los nombres estándar de React, UI y capas técnicas van en inglés (`label`, `formAction`, `onX` en props, `handleX` en sus handlers, `model`, `server`, `ui`).
- Logs con `logger` de `@/server/logger`: `log.info({ ...campos }, "ofertas leídas")`. Mensaje en minúscula y sin puntuación final. Dos ideas se separan con coma.
