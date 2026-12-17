import type { NextConfig } from "next";

// All /api/* traffic is served by the Elysia server (server/, Bun).
// Override the target with ELYSIA_URL (e.g. in containers/preview).
const elysiaUrl = (process.env.ELYSIA_URL ?? "http://127.0.0.1:3001").replace(/\/$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${elysiaUrl}/api/:path*` }];
  },
  reactCompiler: true,
  cacheComponents:false,
  experimental: {
    // Barrel-file libraries get rewritten to per-module imports — much
    // faster dev compiles and smaller client bundles for icons/charts.
    optimizePackageImports: ["lucide-react", "recharts"],
  },
  images: {
    unoptimized: process.env.NODE_ENV === 'development',
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
  // removing this will lead to preview issues within ideavo iframe.
  allowedDevOrigins: ['**.app', '**.dev', '**.ai'],
  typescript: {
    // Type safety is verified separately with `bun run typecheck`.
    ignoreBuildErrors: true,
  },
  turbopack: {
    rules: {
      "*.{jsx,tsx}": {
        condition: { not: 'foreign' },
        loaders: [require.resolve('@ideavo/webpack-tagger')],
      },
    },
  },
} as NextConfig;

export default nextConfig;
