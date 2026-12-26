import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";
import { NIVELES } from "@fiuba-reviews/logger/niveles";

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    LOG_LEVEL: z.enum(NIVELES).default("debug"),
    OPENAI_API_KEY: z.string().min(1),
    SITIO_WEB_URL: z.url().optional(),
    REVALIDATE_SECRET: z.string().min(32).optional()
  },
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    LOG_LEVEL: process.env.LOG_LEVEL,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    SITIO_WEB_URL: process.env.SITIO_WEB_URL,
    REVALIDATE_SECRET: process.env.REVALIDATE_SECRET
  },
  emptyStringAsUndefined: true,
  skipValidation: process.env.SKIP_ENV_VALIDATION === "1"
});
