# Documentación de dominio

Cómo deben consumir las skills de ingeniería la documentación de dominio de este repo al explorar el código.

## Antes de explorar, leer

- **`GLOSSARY.md`** en la raíz del repo.
- **`docs/adr/`**: leer los ADRs que toquen el área en la que se va a trabajar.

Si alguno de estos archivos no existe, **seguir sin decir nada**. No señalar su ausencia ni sugerir crearlos de antemano. La skill `/domain-modeling` (a la que se llega vía `/grill-with-docs` e `/improve-codebase-architecture`) los crea a medida que se resuelven términos o decisiones.

El glosario y los ADRs se escriben en español, igual que el resto del proyecto.

## Estructura

Repo de contexto único: aunque es un monorepo pnpm (`sitio-web`, `actualizador-siu`, `packages/*`), todos los paquetes comparten un mismo dominio.

```
/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-<decision>.md
│   └── 0002-<decision>.md
├── sitio-web/
├── actualizador-siu/
└── packages/
```

## Usar el vocabulario del glosario

Cuando la salida nombre un concepto del dominio (en el título de un issue, una propuesta de refactor, una hipótesis, el nombre de un test), usar el término tal como lo define `GLOSSARY.md`. No derivar hacia sinónimos que el glosario explícitamente evita.

Si el concepto que se necesita todavía no está en el glosario, es una señal: o se está inventando lenguaje que el proyecto no usa (reconsiderar) o hay un hueco real (anotarlo para `/domain-modeling`).

## Señalar conflictos con ADRs

Si la salida contradice un ADR existente, señalarlo explícitamente en vez de ignorarlo en silencio:

> _Contradice el ADR-0007 (<título>), pero vale la pena reabrirlo porque…_
