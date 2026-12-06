import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";
import { NIVELES } from "@fiuba-reviews/logger/niveles";

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    LOG_LEVEL: z.enum(NIVELES).default("debug"),
    /** Sin la clave, los candidatos de docentes se ordenan solo por parecido del nombre. */
    OPENAI_API_KEY: z.string().min(1).optional()
  },
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    LOG_LEVEL: process.env.LOG_LEVEL,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY
  },
  emptyStringAsUndefined: true,
  skipValidation: process.env.SKIP_ENV_VALIDATION === "1"
});
