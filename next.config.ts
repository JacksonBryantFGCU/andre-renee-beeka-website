import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Sanity-hosted media (album art, portraits, gallery photos, press
    // covers) is served from the project's CDN host. next/image refuses any
    // remote source that isn't explicitly allow-listed here.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname: "/images/**",
      },
    ],
  },
  async headers() {
    return [
      {
        // The Checkout return page carries a `session_id` query parameter.
        // It already sets a page-level `robots: noindex` (see
        // `src/app/purchase/success/page.tsx`); these headers additionally
        // stop an intermediate cache from storing a response tied to one
        // customer's Session and stop the URL (with its query string) from
        // leaking via a Referer header if this page ever gains an outbound
        // link. See README "HTTP caching and privacy headers" for the full
        // reasoning, including why the Session ID is not scrubbed from the
        // visible URL via `history.replaceState`.
        source: "/purchase/success",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
