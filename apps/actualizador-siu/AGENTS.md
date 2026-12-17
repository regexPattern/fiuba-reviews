# Actualizador SIU

Leé primero `../../AGENTS.md` y `../../CONTRIBUTING.md` (root del monorepo); lo de este archivo se suma a eso.

Herramienta administrativa local, sin autenticación, que aplica a la base las ofertas de comisiones que mandan los usuarios desde el SIU. Tres etapas: **preparación** (leer ofertas y emparejar docentes), **revisión** (decidir códigos de materia y revisar cátedras y docentes) y **aplicación** (escribir el resultado en la base).

## Estructura

El código se separa por capa y, dentro de cada capa, por etapa (`preparacion/`, `revision/`, `aplicacion/`). Lo compartido entre etapas va en la raíz de la capa o en `ui/shared/`.

- `src/app/`: solo ruteo.
- `src/model/`: lógica de dominio y sus tests; no importa de `ui/`, `server/` ni `app/`.
- `src/server/`: server actions, base y servicios externos: obtiene datos, llama al modelo y persiste. Lo que no es server action lleva `import "server-only"`.
- `src/ui/`: componentes; `ui/actualizador.tsx` elige la etapa visible.

## Logs

El modelo loguea el paso a paso en `debug` con `model/log.ts`. El server loguea en `info` y `warn` los hitos de cada etapa.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
