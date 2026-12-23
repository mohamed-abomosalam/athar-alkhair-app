import type { NextConfig } from "next";

const isCapacitorBuild = process.env.CAPACITOR_BUILD === "true";

const nextConfig: NextConfig = {
  output: isCapacitorBuild ? "export" : undefined,
  images: {
    unoptimized: true,
  },
  ...(!isCapacitorBuild
    ? {
        async rewrites() {
          return [
            {
              source: "/sb-proxy/:path*",
              destination: "https://brckslrszgnllvibkmqh.supabase.co/:path*",
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;
