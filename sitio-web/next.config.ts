import type { NextConfig } from "next";
import { obtenerEstrellasGithub } from "./src/build/estrellas-github";
import { obtenerRedireccionesSitioAnterior } from "./src/build/redirecciones-sitio-anterior";
import { env } from "./src/env";

export default async function config(): Promise<NextConfig> {
  const estrellas = await obtenerEstrellasGithub(env.NEXT_PUBLIC_CONTACTO_GITHUB);

  return {
    transpilePackages: ["@fiuba-reviews/db", "@fiuba-reviews/parser-siu"],
    cacheComponents: true,
    partialPrefetching: true,
    typedRoutes: true,
    allowedDevOrigins: ["*.local", "192.168.*.*"],
    skipTrailingSlashRedirect: true,
    env: { ESTRELLAS_GITHUB: estrellas === null ? "" : String(estrellas) },
    async redirects() {
      return obtenerRedireccionesSitioAnterior(env.DATABASE_URL);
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
