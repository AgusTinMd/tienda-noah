import { describe, expect, it } from "vitest";
import {
  cabecerasSeguridad,
  fotosRemotas,
  origenSupabase,
  politicaContenido,
} from "./cabeceras-seguridad";

const SUPA = "https://abc.supabase.co";
const valor = (clave: string, entorno = { supabaseUrl: SUPA }) =>
  cabecerasSeguridad(entorno).find((c) => c.key === clave)?.value;
const directiva = (csp: string, nombre: string) =>
  csp.split("; ").find((d) => d.startsWith(`${nombre} `)) ?? "";

describe("cabeceras de seguridad", () => {
  it("manda las cabeceras pedidas", () => {
    expect(valor("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(valor("X-Frame-Options")).toBe("DENY");
    expect(valor("X-Content-Type-Options")).toBe("nosniff");
    expect(valor("Content-Security-Policy")).toBe("frame-ancestors 'none'");
    expect(valor("Permissions-Policy")).toContain("camera=()");
    expect(valor("Permissions-Policy")).toContain("geolocation=()");
  });

  it("la CSP completa va solo en Report-Only", () => {
    const csp = valor("Content-Security-Policy-Report-Only")!;
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });

  it("deja las fotos y las subidas a Supabase del proyecto, y nada de otros proyectos", () => {
    const csp = politicaContenido({ supabaseUrl: `${SUPA}/` });
    expect(directiva(csp, "img-src")).toContain(SUPA);
    expect(directiva(csp, "connect-src")).toContain(SUPA);
    expect(csp).not.toContain("*.supabase.co");
  });

  it("deja volver de Mercado Pago y de Google sin JavaScript", () => {
    const accion = directiva(politicaContenido({}), "form-action");
    expect(accion).toContain("https://*.mercadopago.com.ar");
    expect(accion).toContain("https://accounts.google.com");
  });

  it("suma eval solo en desarrollo y vercel.live solo en las previews", () => {
    expect(politicaContenido({})).not.toContain("unsafe-eval");
    expect(politicaContenido({ desarrollo: true })).toContain("'unsafe-eval'");
    expect(politicaContenido({})).not.toContain("vercel.live");
    expect(directiva(politicaContenido({ previewVercel: true }), "script-src")).toContain(
      "https://vercel.live",
    );
  });

  it("en Report-Only no manda upgrade-insecure-requests, que el navegador ignora con un error", () => {
    for (const entorno of [{}, { desarrollo: true }, { previewVercel: true }]) {
      expect(politicaContenido(entorno)).not.toContain("upgrade-insecure-requests");
    }
  });
});

describe("fotosRemotas", () => {
  it("acepta solo el bucket público del proyecto configurado", () => {
    expect(fotosRemotas(SUPA)).toEqual([
      {
        protocol: "https",
        hostname: "abc.supabase.co",
        pathname: "/storage/v1/object/public/imagenes/**",
      },
    ]);
  });

  it("sin SUPABASE_URL válida no acepta ninguna", () => {
    expect(fotosRemotas(undefined)).toEqual([]);
    expect(fotosRemotas("no es una url")).toEqual([]);
    expect(origenSupabase("ftp://x.supabase.co")).toBeNull();
  });
});
