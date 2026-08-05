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
};

export default nextConfig;
