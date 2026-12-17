import "server-only";
import { env } from "@/env";
import { crearLogger } from "@fiuba-reviews/logger";

export const logger = crearLogger({
  nivel: env.LOG_LEVEL,
  legible: process.env.NODE_ENV === "development"
});
