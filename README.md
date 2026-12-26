# FIUBA Reviews

[FIUBA Reviews](https://fiuba-reviews.regexpattern.dev) es un sitio donde los estudiantes de la Facultad de Ingeniería de la UBA califican y comentan a los docentes de cada materia. La idea es que, antes de inscribirte a una materia, podás ver qué cátedras la dictan y qué opinan de cada docente quienes ya la cursaron.

![FIUBA Reviews](https://assets.regexpattern.dev/fiuba-reviews/README.webp)

El sitio arrancó con los comentarios y calificaciones heredados de [Dolly FIUBA](https://github.com/lugfi/dolly), el sitio de reseñas que había cuando yo entré a la facultad. Ahora que Dolly cerró, FIUBA Reviews intenta continuar su legado como una herramienta de y para los futuros ingenieros e ingenieras de la FIUBA.

## Acerca del repositorio

Este proyecto es un monorepo de pnpm con dos aplicaciones en el directorio [`apps`](apps/) y algunos paquetes compartidos en el directorio [`packages`](packages/).

## API pública

El sitio tiene una API de solo lectura para consultar las cátedras de cada materia, con los horarios que se conocen de cada una. Está documentada con OpenAPI en [`/api/v1/openapi.json`](https://fiuba-reviews.regexpattern.dev/api/v1/openapi.json).

## Contribuir

Consultá la [guía de contribución](CONTRIBUTING.md) para proponer un cambio por pull request.

## Licencia

Todo el código de este repositorio es de código abierto y se distribuye bajo la [licencia MIT](LICENSE). Podés tomar lo que quieras de él, sea para continuar este proyecto o para empezar uno nuevo.
