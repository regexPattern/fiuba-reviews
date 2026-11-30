import "server-only";
import pino from "pino";
import { env } from "@/env";
import { formatearLog } from "@/server/formato-log";

export const logger = pino(
  { level: env.LOG_LEVEL, base: undefined },
  { write: (linea: string) => process.stdout.write(`${formatearLog(linea)}\n`) }
);
