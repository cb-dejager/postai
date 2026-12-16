import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: [
    "@napi-rs/canvas",
    "pdfjs-dist",
    "tesseract.js",
    "@tesseract.js-data/nld",
    "@tesseract.js-data/deu",
  ],
  outputFileTracingIncludes: {
    "/*": [
      "./node_modules/tesseract.js/**/*",
      "./node_modules/tesseract.js-core/**/*",
      "./node_modules/wasm-feature-detect/**/*",
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs", // PDF.js loads this dynamically in Node.
      "./node_modules/@tesseract.js-data/nld/4.0.0_best_int/*.traineddata.gz",
      "./node_modules/@tesseract.js-data/deu/4.0.0_best_int/*.traineddata.gz",
    ],
  },
  // The restricted-preview E2E host is 127.0.0.1 while app pages use localhost.
  // Permit only that loopback origin for Next's development HMR resources.
  allowedDevOrigins: ["127.0.0.1"],
  // Keep the Next.js dev launcher from covering real controls in small-screen E2E runs.
  devIndicators: false,
};

export default nextConfig;
