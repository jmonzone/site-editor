import path from "node:path";
import type { NextConfig } from "next";

// `npm run studio` runs from studio/. The repo root holds the package source and the node_modules it shares.
const root = path.resolve(process.cwd(), "..");

const nextConfig: NextConfig = {
  devIndicators: false,
  agentRules: false,
  outputFileTracingRoot: root,
  // The package source imports "./schema.js" for "./schema.ts", as Node needs in its build. Turbopack can't map
  // that, so Site Editor runs on webpack, which can: package edits show up live, with no build step.
  webpack(config) {
    config.resolve.extensionAlias = { ".js": [".ts", ".tsx", ".js"] };
    return config;
  },
};

export default nextConfig;
