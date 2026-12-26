import type { NextConfig } from "next";
import { obtenerEstrellasGithub } from "./src/build/estrellas-github";
import { obtenerRedireccionesSitioAnterior } from "./src/build/redirecciones-sitio-anterior";
import { env } from "./src/env";

/*
 * Sin variables de entorno (en el CI, con `SKIP_ENV_VALIDATION`) no hay base ni repo que consultar.
 * `next typegen` igual carga esta config y evalúa `redirects()`.
 */
const HAY_ENTORNO = process.env.SKIP_ENV_VALIDATION !== "1";

export default async function config(): Promise<NextConfig> {
  const estrellas = HAY_ENTORNO
    ? await obtenerEstrellasGithub(env.NEXT_PUBLIC_CONTACTO_GITHUB)
    : null;

  return {
    transpilePackages: ["@fiuba-reviews/db", "@fiuba-reviews/logger", "@fiuba-reviews/parser-siu"],
    cacheComponents: true,
    partialPrefetching: true,
    typedRoutes: true,
    /*
     * Regex que no matchea ningún User-Agent. Por defecto, los bots que no soportan metadata en
     * streaming (Bingbot, LinkedInBot, etc.) esquivan el prerender y fuerzan un render en una
     * función que consulta la base y la mantiene despierta. Acá la metadata ya está en el `<head>`
     * del prerender, así que se les sirve el mismo HTML que a cualquiera.
     */
    htmlLimitedBots: /(?!)/,
    allowedDevOrigins: ["*.local", "192.168.*.*"],
    skipTrailingSlashRedirect: true,
    env: { ESTRELLAS_GITHUB: estrellas === null ? "" : String(estrellas) },
    async headers() {
      return [
        {
          source: "/api/v1/:path*",
          headers: [{ key: "Access-Control-Allow-Origin", value: "*" }]
        }
      ];
    },
    async redirects() {
      return HAY_ENTORNO ? obtenerRedireccionesSitioAnterior(env.DATABASE_URL) : [];
    },
    async rewrites() {
      return [
        {
          source: `${env.NEXT_PUBLIC_POSTHOG_RUTA_PROXY}/static/:path*`,
          destination: `${env.POSTHOG_ASSETS_HOST}/static/:path*`
        },
        {
          source: `${env.NEXT_PUBLIC_POSTHOG_RUTA_PROXY}/:path*`,
          destination: `${env.POSTHOG_HOST}/:path*`
        }
      ];
    }
  };
}
