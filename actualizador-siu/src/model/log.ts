import { crearLogger, NIVELES, type Nivel } from "@fiuba-reviews/logger";

const nivel: Nivel = process.env.VITEST
  ? "error"
  : (NIVELES.find((n) => n === process.env.LOG_LEVEL) ?? "debug");

export const logger = crearLogger({ nivel, legible: true });
