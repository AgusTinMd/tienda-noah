import type { NextConfig } from "next";
import { cabecerasSeguridad, fotosRemotas } from "./infra/cabeceras-seguridad";

const supabaseUrl = process.env.SUPABASE_URL;

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Fotos del bucket público de Supabase Storage. next/image las redimensiona y las sirve
    // en WebP/AVIF (las transformaciones de Supabase no están en el plan gratis).
    // Solo el bucket "imagenes" del proyecto de SUPABASE_URL: el bucket privado nunca pasa por acá.
    remotePatterns: fotosRemotas(supabaseUrl),
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: cabecerasSeguridad({
          supabaseUrl,
          desarrollo: process.env.NODE_ENV === "development",
          previewVercel: process.env.VERCEL_ENV === "preview",
        }),
      },
    ];
  },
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
