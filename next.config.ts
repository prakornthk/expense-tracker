import type { NextConfig } from "next";

/**
 * Static export — PWA local-first (ADR-0003): ไม่มี server, ไม่มี API
 * deploy เป็น static hosting ล้วน (มติ 10)
 */
const nextConfig: NextConfig = {
  output: "export",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
