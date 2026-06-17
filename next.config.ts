import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["pdfjs-dist", "@prisma/client", "@napi-rs/canvas"],
  transpilePackages: ["react-pdf"],
  allowedDevOrigins: ["192.168.67.20", "localhost", "127.0.0.1"],
  turbopack: {},
};

export default nextConfig;
