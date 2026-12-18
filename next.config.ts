import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      { source: "/", destination: "/index.html" },
      { source: "/login", destination: "/login.html" },
      { source: "/admin", destination: "/admin.html" },
    ];
  },
};

export default nextConfig;
