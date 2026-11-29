import type { NextConfig } from "next";
import { env } from "./src/env";

const nextConfig: NextConfig = {
  transpilePackages: ["@fiuba-reviews/db", "@fiuba-reviews/parser-siu"],
  cacheComponents: true,
  partialPrefetching: true,
  typedRoutes: true,
  allowedDevOrigins: ["*.local", "192.168.*.*"],
  skipTrailingSlashRedirect: true,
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

export default nextConfig;
