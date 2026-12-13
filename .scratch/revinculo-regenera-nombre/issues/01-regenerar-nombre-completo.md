# Un revínculo vuelve a generar el nombre completo del docente

Status: needs-triage
Type: task

## Problema

Un revínculo hoy solo cambia el nombre SIU del docente (`revincularDocente` en `actualizador-siu/src/server/db/queries/vinculos.ts`). El nombre completo (`nombres`, `apellidos`) queda como estaba, así que si se generó a partir de un nombre SIU incompleto, sigue mostrando esa versión.

Ejemplo: una docente de Álgebra Lineal figuraba en una oferta anterior con su nombre incompleto ("Er…") y en la nueva aparece completo ("Groer…"). Es la misma docente, así que corresponde un revínculo, pero su nombre completo tiene que salir del nombre SIU nuevo.

## Qué se espera

- En la revisión, los revínculos reciben un nombre propuesto igual que las altas (`nombres-generados.ts`), revisable con los mismos motivos (`dudoso`, `por-regla`, `sin-formato`).
- La acción `revincular` de la planificación lleva el `NombreGenerado`, y la aplicación actualiza `nombres` y `apellidos` junto con `nombreSiu`.
- La fecha de vínculo y las reseñas no cambian.

## Preguntas abiertas

- ¿El nombre corto también se actualiza? En un alta se guarda `nombre = apellidos`, pero en un docente heredado de Dolly el nombre corto es el que ya conocían los estudiantes y forma el nombre de cátedra.
