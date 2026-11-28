import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),
    REVALIDATE_SECRET: z.string().min(32),
    LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info")
  },
  client: {
    NEXT_PUBLIC_BASE_URL: z.url(),
    NEXT_PUBLIC_CONTACTO_LINKEDIN: z.string().min(1),
    NEXT_PUBLIC_CONTACTO_GITHUB: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
    NEXT_PUBLIC_CONTACTO_CORREO: z.email(),
    NEXT_PUBLIC_URL_ESTADISTICAS: z.url(),
    NEXT_PUBLIC_POSTHOG_KEY: z.string().startsWith("phc_").optional(),
    NEXT_PUBLIC_POSTHOG_HOST: z.url().default("https://us.i.posthog.com"),
    NEXT_PUBLIC_POSTHOG_UI_HOST: z.url().default("https://us.posthog.com")
  },
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,
    REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
    LOG_LEVEL: process.env.LOG_LEVEL,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
    NEXT_PUBLIC_CONTACTO_LINKEDIN: process.env.NEXT_PUBLIC_CONTACTO_LINKEDIN,
    NEXT_PUBLIC_CONTACTO_GITHUB: process.env.NEXT_PUBLIC_CONTACTO_GITHUB,
    NEXT_PUBLIC_CONTACTO_CORREO: process.env.NEXT_PUBLIC_CONTACTO_CORREO,
    NEXT_PUBLIC_URL_ESTADISTICAS: process.env.NEXT_PUBLIC_URL_ESTADISTICAS,
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    NEXT_PUBLIC_POSTHOG_UI_HOST: process.env.NEXT_PUBLIC_POSTHOG_UI_HOST
  },
  emptyStringAsUndefined: true,
  skipValidation: process.env.SKIP_ENV_VALIDATION === "1"
});
