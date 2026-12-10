import { crearLogger, NIVELES, type Nivel } from "@fiuba-reviews/logger";

/*
 * No usa `@/env` ni el logger de `server/` para que el modelo se pueda importar en los tests sin
 * las variables de entorno del servidor. En los tests solo se muestran errores.
 */
const nivel: Nivel = process.env.VITEST
  ? "error"
  : (NIVELES.find((n) => n === process.env.LOG_LEVEL) ?? "debug");

export const logger = crearLogger({ nivel, legible: true });
