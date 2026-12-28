# Cómo contribuir

## Flujo de trabajo

Para proponer un cambio, abrí un pull request a `main`. Explicá qué problema resuelve, qué cambiaste y cómo lo verificaste. No hace falta abrir un issue antes.

Antes de pedir una revisión, corré los mismos chequeos que ejecuta GitHub Actions en cada pull request a `main`.

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
```

Procurá que cada commit sea chico y autocontenido. Usá Conventional Commits y escribí la descripción en español, en minúscula y en infinitivo.

Si buscás una tarea o querés conversar una idea, mirá los [issues de FIUBA Reviews](https://github.com/regexPattern/fiuba-reviews/issues).

## Convenciones

- Usá el voseo y el castellano rioplatense informal en la interfaz, la documentación, los comentarios y los pull requests.
- Usá los términos de [`GLOSSARY.md`](GLOSSARY.md) en el código, los tests, la interfaz y los commits. Evitá los sinónimos que señala el glosario.
- Escribí los nombres del dominio en español. Conservá en inglés los nombres estándar de React, de la interfaz y de las capas técnicas. Por ejemplo, usá `label`, `formAction` y `onX` para las props, `handleX` para los handlers y `model`, `server` y `ui` para las capas.

## Comentarios

En los archivos que tocás, conservá solo los comentarios que explican una restricción externa comprobable o identifican un dato, como el nombre de una materia junto a su código SIU.

Si un comentario explica una decisión propia, expresala con un nombre o un test y borrá el comentario. Si dice "no tocar", averiguá qué se rompería y protegé esa regla con un tipo, una validación o un test.

Revisá también las excepciones de lint y TypeScript. Si ocultan un error, corregí la causa y quitá la excepción.

## Migraciones de la base

Usá las migraciones de Drizzle para cambiar el esquema y transformar los datos que requiera el cambio. Por ejemplo, si pasás el rol del docente a cada cátedra, copiá los roles existentes antes de eliminar la columna anterior.

Corregí los datos puntuales por separado en cada entorno. Dejá esos scripts y los respaldos fuera del repositorio. Conservá las migraciones que ya se aplicaron.
