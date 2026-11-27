import type { NextConfig } from "next";

// cacheComponents desactivado a propósito: toda la app es por usuario y dinámica
// (lee la sesión de Supabase en cada request).
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
