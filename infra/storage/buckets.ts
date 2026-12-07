/**
 * Buckets de Supabase Storage.
 * - `imagenes`: público. Fotos de productos y banners del mail club. Se leen por URL pública.
 * - `privado`: privado. Archivos digitales y comprobantes de transferencia. Nunca se expone:
 *   se accede con links firmados que arma el servidor.
 * Ninguno tiene políticas para anon/authenticated sobre storage.objects: nadie puede listar ni
 * subir desde el navegador; las subidas las hace el servidor.
 */
export const BUCKETS = {
  imagenes: {
    id: "imagenes",
    publico: true,
    limiteBytes: 5 * 1024 * 1024,
    tipos: ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"],
  },
  privado: {
    id: "privado",
    publico: false,
    // Máximo por archivo en el plan gratis de Supabase.
    limiteBytes: 50 * 1024 * 1024,
    tipos: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/heic",
      "application/pdf",
      "application/zip",
    ],
  },
} as const;
