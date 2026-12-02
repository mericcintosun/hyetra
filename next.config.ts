import fs from "fs";
import path from "path";
import type { NextConfig } from "next";

// Uploaded brand images (public/brand/*.png) are listed once, at build time, so that
// components can choose between an uploaded image and its SVG fallback without touching
// the file system at request time (public/ is not readable inside a serverless function).
const brandDir = path.join(process.cwd(), "public", "brand");
const brandFiles = fs.existsSync(brandDir)
  ? fs
      .readdirSync(brandDir)
      .filter((f) => f.endsWith(".png"))
      .map((f) => f.slice(0, -4))
  : [];

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_BRAND_FILES: brandFiles.join(",") },
  // Server-only Solana packages load from node_modules at runtime instead of being bundled,
  // which keeps one @solana/web3.js copy and avoids bundling Node-only code paths.
  // web3.js and spl-token are listed too, so the app and the SDK share the same runtime module.
  serverExternalPackages: ["@pm-amm/sdk", "@anchor-lang/core", "@solana/web3.js", "@solana/spl-token"],
};

export default nextConfig;
