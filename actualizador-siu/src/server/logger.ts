import "server-only";
import pino from "pino";
import pretty from "pino-pretty";
import { env } from "@/env";

export const logger = pino(
  { level: env.LOG_LEVEL },
  process.env.NODE_ENV === "development" ? pretty() : undefined
);
