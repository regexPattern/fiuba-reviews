# Las materias no identificadas no deberían figurar en el sitio

Status: needs-triage
Type: task

## Problema

Una materia no identificada (código provisorio `XX###`) no se muestra en el sitio. Pero ningún punto del código de `sitio-web` las excluye:

- La vista `materia_vigente` las incluye: en la base local están las 12, con `cantidad_catedras = 0`.
- `getMateriasVigentes()` (`sitio-web/src/server/db/queries/materias.ts`) no filtra, y la usan la búsqueda del header, el `sitemap.ts` y el `generateStaticParams` de `/materias/[codigo]`, así que cada una tendría página e indexación (por ejemplo `/materias/XX010`).

En el sitio en producción no aparecen, así que falta averiguar por qué (¿la base de producción difiere?) antes de decidir dónde filtrar.

## Qué se espera

- Las materias no identificadas quedan fuera de `materia_vigente` (o de lo que consume el sitio), de la búsqueda, del sitemap y de las páginas estáticas.
- La regla vive en un solo lugar, preferentemente en la vista, para que el sitio no tenga que conocer el formato del código provisorio.
