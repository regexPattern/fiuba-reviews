# FIUBA Reviews

[FIUBA Reviews](https://fiuba-reviews.regexpattern.dev) es un sitio donde los estudiantes de la Facultad de Ingeniería de la UBA califican y comentan a los docentes de cada materia. La idea es que, antes de inscribirte a una materia, podás ver qué cátedras la dictan y qué opinan de cada docente quienes ya la cursaron.

![FIUBA Reviews](https://assets.regexpattern.dev/fiuba-reviews/README.webp)

El sitio arrancó con los comentarios y calificaciones heredados de [Dolly FIUBA](https://github.com/lugfi/dolly), el sitio de reseñas que había cuando yo entré a la facultad. En 2023 empecé a proponerle mejoras y, con el [aval de sus autores](https://github.com/lugfi/dolly/issues/80), terminó siendo un proyecto nuevo casi desde cero. Ahora que Dolly cerró, FIUBA Reviews intenta continuar su legado como una herramienta de y para los futuros ingenieros e ingenieras de la FIUBA.

## Acerca del repositorio

Este proyecto es un monorepo de pnpm con dos aplicaciones y algunos paquetes compartidos.

- [`apps/sitio-web/`](apps/sitio-web) es el sitio público. En su mayor parte se genera de forma estática parcial, con cacheo de consultas dinámicas.
- [`apps/actualizador-siu/`](apps/actualizador-siu) es una herramienta de administración que se usa para incorporar las ofertas de comisiones del SIU a la base de datos de FIUBA Reviews.
- [`packages/db/`](packages/db) tiene el esquema de Postgres y las migraciones, con Drizzle.
- [`packages/parser-siu/`](packages/parser-siu) convierte el texto copiado del SIU en datos estructurados. Sos libre de ocupar este paquete si estás construyendo alguna app que lea la oferta del SIU.
- [`packages/logger/`](packages/logger) es el logger común usado en las dos aplicaciones.

## Contribuir

Consultá la [guía de contribución](CONTRIBUTING.md) para proponer un cambio por pull request.
