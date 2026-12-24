import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  // Adds ?dpl=dev to file addresses, so browsers drop copies saved before the no-store rule below.
  deploymentId: dev ? "dev" : undefined,
  agentRules: false,
  poweredByHeader: false,
  async headers() {
    return [
      // Dev files keep their names after an edit, and Cloudflare lets browsers hold them for hours.
      ...(dev
        ? [
            {
              source: "/_next/static/:path*",
              headers: [{ key: "cache-control", value: "no-store" }],
            },
          ]
        : []),
      {
        source: "/:path*",
        headers: [
          { key: "x-content-type-options", value: "nosniff" },
          { key: "x-frame-options", value: "DENY" },
          { key: "referrer-policy", value: "strict-origin-when-cross-origin" },
          {
            key: "permissions-policy",
            value: "microphone=(self), camera=(), geolocation=()",
          },
        ],
      },
    ];
  },
  allowedDevOrigins: [process.env.ALLOWED_DEV_ORIGIN || "localhost:3000"],
};

export default nextConfig;
