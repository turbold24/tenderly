import type { NextConfig } from "next";

// Rendering: every page is rendered on the server per request for now
// (`dynamic = "force-dynamic"` in src/app/layout.tsx). Static generation and
// ISR stay off until approved; see "Rendering behaviour" in README.md.

// Staging and pull request previews (VERCEL_ENV=preview, see "Staging" in
// README.md) are copies of the site on the staging database. Vercel keeps its own
// *.vercel.app addresses out of search engines but not a domain assigned to a
// branch (demo.tenderly.mn), so every response there says so itself.
const isPreview = process.env.VERCEL_ENV === "preview";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers() {
    if (!isPreview) return [];
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
