import type { NextConfig } from "next";

// Rendering: every page is rendered on the server per request for now
// (`dynamic = "force-dynamic"` in src/app/layout.tsx). Static generation and
// ISR stay off until approved; see "Rendering behaviour" in README.md.
const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
