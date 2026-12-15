import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["@napi-rs/canvas", "pdfjs-dist"],
  // The restricted-preview E2E host is 127.0.0.1 while app pages use localhost.
  // Permit only that loopback origin for Next's development HMR resources.
  allowedDevOrigins: ["127.0.0.1"],
  // Keep the Next.js dev launcher from covering real controls in small-screen E2E runs.
  devIndicators: false,
};

export default nextConfig;
