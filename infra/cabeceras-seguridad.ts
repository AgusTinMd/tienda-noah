/**
 * Cabeceras de seguridad de toda la app (las usa next.config.ts). Sin dependencias: se evalúan al
 * armar la configuración, antes de que exista el resto de la app.
 *
 * La CSP va en modo Report-Only: el navegador avisa en la consola lo que bloquearía, sin bloquear
 * nada. Cuando se vea en producción que no hay avisos de cosas legítimas, se pasa a
 * Content-Security-Policy. Lo que sí se aplica desde ya es que nadie pueda meter la tienda (ni el
 * panel) en un iframe: X-Frame-Options más `frame-ancestors` en una CSP mínima, porque los
 * navegadores ignoran `frame-ancestors` en Report-Only.
 */

export interface EntornoCabeceras {
  /** URL del proyecto de Supabase (SUPABASE_URL): fotos del bucket y subidas del panel. */
  supabaseUrl?: string;
  /** Desarrollo local: Next necesita eval para el refresco en caliente. */
  desarrollo?: boolean;
  /** Preview de Vercel: la barra de comentarios carga cosas de vercel.live. */
  previewVercel?: boolean;
}

/** Origen (https://ref.supabase.co) del proyecto de Supabase, o null si falta o no es una URL. */
export function origenSupabase(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : null;
  } catch {
    return null;
  }
}

const VERCEL_LIVE = "https://vercel.live";

/** La política completa, para Content-Security-Policy-Report-Only. */
export function politicaContenido({
  supabaseUrl,
  desarrollo = false,
  previewVercel = false,
}: EntornoCabeceras): string {
  const supabase = origenSupabase(supabaseUrl);
  const extra = (...fuentes: (string | null | false)[]) =>
    fuentes
      .filter((f): f is string => !!f)
      .map((f) => ` ${f}`)
      .join("");

  return [
    "default-src 'self'",
    // Next mete scripts en línea para hidratar: sin nonces hace falta 'unsafe-inline'.
    `script-src 'self' 'unsafe-inline'${extra(desarrollo && "'unsafe-eval'", previewVercel && VERCEL_LIVE)}`,
    `style-src 'self' 'unsafe-inline'${extra(previewVercel && VERCEL_LIVE)}`,
    // next/image sirve las fotos desde /_next/image; el panel muestra algunas directo del bucket.
    `img-src 'self' data: blob:${extra(supabase, previewVercel && VERCEL_LIVE, previewVercel && "https://vercel.com")}`,
    `font-src 'self' data:${extra(previewVercel && VERCEL_LIVE)}`,
    // El panel sube las fotos y archivos directo a Storage con una URL firmada.
    `connect-src 'self'${extra(supabase, desarrollo && "ws:", previewVercel && VERCEL_LIVE, previewVercel && "wss://ws-us3.pusher.com")}`,
    `frame-src 'self'${extra(previewVercel && VERCEL_LIVE)}`,
    "object-src 'none'",
    "base-uri 'self'",
    // Sin JavaScript, el formulario sigue a Mercado Pago o a Google con una redirección.
    "form-action 'self' https://*.mercadopago.com.ar https://*.mercadopago.com https://accounts.google.com",
    "frame-ancestors 'none'",
    // Falta "upgrade-insecure-requests" a propósito: los navegadores la ignoran en Report-Only y
    // dejan un error en la consola de cada página. Sumarla (salvo en desarrollo, que va por http)
    // cuando la política pase a Content-Security-Policy.
  ].join("; ");
}

/** Funciones del navegador que la tienda no usa: apagadas para la página y cualquier iframe. */
export const POLITICA_PERMISOS = [
  "accelerometer=()",
  "autoplay=()",
  "browsing-topics=()",
  "camera=()",
  "display-capture=()",
  "geolocation=()",
  "gyroscope=()",
  "hid=()",
  "magnetometer=()",
  "microphone=()",
  "midi=()",
  "payment=()",
  "serial=()",
  "usb=()",
].join(", ");

export function cabecerasSeguridad(entorno: EntornoCabeceras): { key: string; value: string }[] {
  return [
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Permissions-Policy", value: POLITICA_PERMISOS },
    { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
    { key: "Content-Security-Policy-Report-Only", value: politicaContenido(entorno) },
  ];
}

/**
 * Fotos remotas que acepta next/image: solo el bucket público "imagenes" del proyecto de
 * Supabase configurado. Sin SUPABASE_URL no se acepta ninguna (sin base tampoco hay fotos).
 */
export function fotosRemotas(supabaseUrl: string | undefined) {
  const origen = origenSupabase(supabaseUrl);
  if (!origen) return [];
  const u = new URL(origen);
  return [
    {
      protocol: u.protocol.replace(":", "") as "https" | "http",
      hostname: u.hostname,
      ...(u.port ? { port: u.port } : {}),
      pathname: "/storage/v1/object/public/imagenes/**",
    },
  ];
}
