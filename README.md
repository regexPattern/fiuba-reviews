# FIUBA Reviews

En [FIUBA Reviews](https://fiuba-reviews.regexpattern.dev) podés ver qué cátedras dictan cada materia de la Facultad de Ingeniería de la UBA. Antes de inscribirte, leé las reseñas de quienes ya cursaron con cada docente. Después de cursar, podés dejar la tuya.

![FIUBA Reviews](https://assets.regexpattern.dev/fiuba-reviews/README.webp)

Cuando entré a la facu, usaba [Dolly](https://github.com/lugfi/dolly) para elegir con quién cursar. Dolly cerró, pero en FIUBA Reviews todavía podés consultar sus calificaciones y leer comentarios desde 2014.

## Cómo se organiza el repositorio

Usamos pnpm para administrar el monorepo. En [`apps`](apps/) están [el sitio web](apps/sitio-web/) y [el actualizador del SIU](apps/actualizador-siu/). Las dos aplicaciones comparten los paquetes de [`packages`](packages/).

## API pública

La API es de solo lectura. Para consultar las cátedras de una materia y sus horarios, usá `/api/v1/materias/{codigo}/catedras`. Por ejemplo, [Análisis Matemático II](https://fiuba-reviews.regexpattern.dev/api/v1/materias/CB001/catedras) tiene el código `CB001`. La [especificación OpenAPI](https://fiuba-reviews.regexpattern.dev/api/v1/openapi.json) describe los campos de la respuesta.

## Cómo contribuir

Consultá la [guía de contribución](CONTRIBUTING.md) para proponer un cambio por pull request.

## Licencia

Podés usar el código de este repositorio para continuar el proyecto o empezar otro según los términos de la [licencia MIT](LICENSE).
