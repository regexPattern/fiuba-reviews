import "server-only";
import { env } from "@/env";
import { crearLogger } from "@fiuba-reviews/logger";

// Corre solo en local, así que siempre se loguea para la terminal.
export const logger = crearLogger({ nivel: env.LOG_LEVEL, legible: true });
