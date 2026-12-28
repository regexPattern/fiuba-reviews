# Actualizador SIU

Leé primero [las instrucciones del monorepo](../../AGENTS.md) y la [guía de contribución](../../CONTRIBUTING.md). Estas instrucciones complementan las de la raíz.

El actualizador se ejecuta en forma local y no requiere autenticación. Usalo para actualizar la base con las ofertas del SIU que envían los estudiantes por FIUBA Reviews.

1. En la preparación, el actualizador lee las ofertas y busca candidatos para cada nombre SIU.
2. En la revisión, resolvés los códigos de las materias y revisás las cátedras y los docentes.
3. En la aplicación, el actualizador guarda los cambios en la base.

## Estructura

Organizá el código por capa y, dentro de cada capa, por etapa. Usá los directorios `preparacion/`, `revision/` y `aplicacion/`. Dejá lo que comparten varias etapas en la raíz de la capa o en `ui/shared/`.

- Reservá `src/app/` para las rutas.
- Escribí la lógica de dominio y sus tests en `src/model/`. No importes módulos de `ui/`, `server/` ni `app/` desde esa capa.
- En `src/server/` van las server actions y el acceso a la base y a los servicios externos. Esta capa obtiene los datos, llama al modelo y guarda los cambios. Agregá `import "server-only"` a los módulos que no sean server actions.
- Poné los componentes en `src/ui/`. El componente de `ui/actualizador.tsx` elige qué etapa mostrar.

## Logs

El modelo registra cada paso en `debug` con `model/log.ts`. El servidor registra los eventos principales de cada etapa en `info` y `warn`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
