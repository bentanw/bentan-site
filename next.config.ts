import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import vercel from "./vercel.json" with { type: "json" };

export default function nextConfig(phase: string): NextConfig {
  const config: NextConfig = { output: "export" };

  // A static export can't redirect by itself: Vercel applies the rules in vercel.json, and `next dev` applies
  // the same ones here. Temporary in dev, so browsers don't cache them for localhost.
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    config.redirects = () =>
      vercel.redirects.map(({ source, destination }) => ({ source, destination, permanent: false }));
  }

  return config;
}
