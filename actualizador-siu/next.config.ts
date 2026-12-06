import type { NextConfig } from "next";
import "./src/env";

const nextConfig: NextConfig = {
  transpilePackages: ["@fiuba-reviews/db", "@fiuba-reviews/logger", "@fiuba-reviews/parser-siu"],
  typedRoutes: true,
  experimental: {
    // La revisión de todas las materias se aplica en un solo pedido, que pasa el 1 MB por defecto.
    // La herramienta corre solo en local.
    serverActions: { bodySizeLimit: "20mb" }
  }
};

export default nextConfig;
