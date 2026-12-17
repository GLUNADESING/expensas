import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // La interfaz es una sola página (public/index.html) que lee y guarda en /api/estado
  async rewrites() {
    return [{ source: "/", destination: "/index.html" }];
  },
};

export default nextConfig;
