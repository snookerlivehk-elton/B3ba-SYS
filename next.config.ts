import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdfkit/fontkit resolve ICC/font assets via file: URLs; Turbopack's
  // bundled fs rejects URL paths ("path argument must be string… Received URL").
  // Keep them as real Node requires under next dev --turbopack and next start.
  serverExternalPackages: ["pdfkit", "fontkit"],
  outputFileTracingIncludes: {
    "/**": [
      "./assets/fonts/**",
      "./public/vh-systems-logo.jpg",
      "./node_modules/pdfkit/js/data/**",
    ],
  },
  // /compare dual PDF／image OCR posts base64 page rasters in the Server Action
  // body (default 1MB). Keep in sync with src/lib/ocr/serverActionBodyLimit.ts.
  experimental: {
    serverActions: {
      bodySizeLimit: "20mb",
    },
  },
};

export default nextConfig;
