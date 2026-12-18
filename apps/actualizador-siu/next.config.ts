import type { NextConfig } from "next";
import "./src/env";

const nextConfig: NextConfig = {
  transpilePackages: ["@fiuba-reviews/db", "@fiuba-reviews/logger", "@fiuba-reviews/parser-siu"],
  typedRoutes: true,
  experimental: {
    serverActions: { bodySizeLimit: "20mb" }
  }
};

export default nextConfig;
