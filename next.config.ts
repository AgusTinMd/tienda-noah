import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Fotos del bucket público de Supabase Storage. next/image las redimensiona y las sirve
    // en WebP/AVIF (las transformaciones de Supabase no están en el plan gratis).
    // Solo el bucket "imagenes": el bucket privado nunca pasa por acá.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/imagenes/**",
      },
    ],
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
