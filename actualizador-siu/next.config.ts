import type { NextConfig } from "next";
import "./src/env";

const nextConfig: NextConfig = {
  transpilePackages: ["@fiuba-reviews/db", "@fiuba-reviews/parser-siu"],
  typedRoutes: true
};

export default nextConfig;
