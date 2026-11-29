# Commits

- Pequeños y enfocados en un solo cambio.
- Siguen [Conventional Commits](https://www.conventionalcommits.org/) (`feat: …`, `fix: …`, `refactor: …`).

# Convenciones

## Comentarios

- Se escriben para un lector humano con conocimientos técnicos. Lo que ese lector podría deducir leyendo el código o preguntándole a un LLM no se comenta. Solo vale la pena lo que no se infiere (contexto, restricciones externas, decisiones no obvias).
- Los docstrings de funciones arrancan con un verbo: "Devuelve…", "Formatea…", "Indica si…".
- No comentar lo que el nombre o el código ya explican, sobre todo en código interno. Dentro de una función, comentar el porqué y no el qué.
- Cortos e impersonales ("Se invalida…", no "Invalidamos…").

## Nombres

- Identificadores de dominio en castellano. Las convenciones informáticas que se suelen nombrar en inglés van en inglés.
- Booleanos (funciones y variables) con `es…`/`esta…` (`esPosterior`, `estaAutorizado`), salvo que ya se lean como pregunta (`usaCmd`).
- Constantes en `SCREAMING_CASE`, con prefijo para los límites: `MAX_PUNTAJE`, `MIN_PUNTAJE`.

## Organización

- Solo se testea la lógica de dominio, no la UI ni los helpers de formato.

## Verificación

- `pnpm typecheck` y `pnpm test`.
