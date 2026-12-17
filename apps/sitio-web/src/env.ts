import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";
import { NIVELES } from "@fiuba-reviews/logger/niveles";

export const env = createEnv({
  server: {
    DATABASE_URL: z.url(),

    REVALIDATE_SECRET: z.string().min(32),
    LOG_LEVEL: z.enum(NIVELES).default("info"),

    TURNSTILE_SECRET_KEY: z.string().min(1),

    OPENAI_API_KEY: z.string().min(1),

    POSTHOG_HOST: z.url().default("https://us.i.posthog.com"),
    POSTHOG_ASSETS_HOST: z.url().default("https://us-assets.i.posthog.com")
  },
  client: {
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(1),

    NEXT_PUBLIC_BASE_URL: z.url(),

    NEXT_PUBLIC_CONTACTO_LINKEDIN: z.string().min(1),
    NEXT_PUBLIC_CONTACTO_GITHUB: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
    NEXT_PUBLIC_CONTACTO_EMAIL: z.email(),

    NEXT_PUBLIC_POSTHOG_KEY: z.string().startsWith("phc_").optional(),
    NEXT_PUBLIC_POSTHOG_RUTA_PROXY: z
      .string()
      .regex(/^\/[\w-]+$/)
      .default("/k"),
    NEXT_PUBLIC_POSTHOG_UI_HOST: z.url().default("https://us.posthog.com"),
    NEXT_PUBLIC_POSTHOG_URL_ESTADISTICAS: z.url()
  },
  runtimeEnv: {
    DATABASE_URL: process.env.DATABASE_URL,

    REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
    LOG_LEVEL: process.env.LOG_LEVEL,

    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,

    OPENAI_API_KEY: process.env.OPENAI_API_KEY,

    NEXT_PUBLIC_BASE_URL:
      process.env.NEXT_PUBLIC_BASE_URL ||
      (process.env.NEXT_PUBLIC_VERCEL_URL && `https://${process.env.NEXT_PUBLIC_VERCEL_URL}`),

    NEXT_PUBLIC_CONTACTO_LINKEDIN: process.env.NEXT_PUBLIC_CONTACTO_LINKEDIN,
    NEXT_PUBLIC_CONTACTO_GITHUB: process.env.NEXT_PUBLIC_CONTACTO_GITHUB,
    NEXT_PUBLIC_CONTACTO_EMAIL: process.env.NEXT_PUBLIC_CONTACTO_EMAIL,

    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
    NEXT_PUBLIC_POSTHOG_RUTA_PROXY: process.env.NEXT_PUBLIC_POSTHOG_RUTA_PROXY,
    POSTHOG_HOST: process.env.POSTHOG_HOST,
    POSTHOG_ASSETS_HOST: process.env.POSTHOG_ASSETS_HOST,
    NEXT_PUBLIC_POSTHOG_UI_HOST: process.env.NEXT_PUBLIC_POSTHOG_UI_HOST,
    NEXT_PUBLIC_POSTHOG_URL_ESTADISTICAS: process.env.NEXT_PUBLIC_POSTHOG_URL_ESTADISTICAS
  },
  emptyStringAsUndefined: true,
  skipValidation: process.env.SKIP_ENV_VALIDATION === "1"
});
