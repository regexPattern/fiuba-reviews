# Convenciones

Se suman a las del `AGENTS.md` del root.

## Comentarios

- No comentar decisiones de UI (estilos, espaciados, clases). No hace falta explicar por qué hace falta una clase o un truco de CSS/layout (un `relative`, una grilla apilada, etc.).

## Nombres

- Los nombres estándar de React y de UI van en inglés (`label`, `rootProps`, `formAction`, `Shortcut`).
- Callbacks en inglés: `onX` para las props, `handleX` para las funciones que las manejan.
- Schemas de zod en PascalCase con prefijo `Schema` (`SchemaPuntaje`). Las funciones que los crean arrancan con un verbo (`crearSchemaCalificacion`).

## Organización

- Los logs van con `logger` (pino) de `@/server/logger`: `log.info({ ...campos }, "Mensaje.")`.
