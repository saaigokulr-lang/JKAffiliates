import type { NextConfig } from "next";

// Use CommonJS-style __dirname and require('path') so the compiled
// next.config doesn't mix ESM/CommonJS and avoids the `exports is not
// defined in ES module scope` runtime error.
const path = require('path')
const projectRoot = path.resolve(__dirname)

const nextConfig: NextConfig = {
  turbopack: {
    root: projectRoot,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'mlszrccnrqunowjihfjg.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'm.media-amazon.com',
      },
      {
        protocol: 'https',
        hostname: 'images-na.ssl-images-amazon.com',
      },
    ],
  },
};

export default nextConfig;
