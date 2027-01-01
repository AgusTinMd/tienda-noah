import { NextResponse } from "next/server";
import { descargas } from "@/infra/descargas";
import { RUTAS } from "@/infra/rutas";

/*
 * Link de descarga de un archivo digital: /api/descargas/<id>?t=<token del pedido>&v=<vence>.
 * Registra la descarga (cantidad y primera fecha: un digital descargado no tiene arrepentimiento,
 * art. 1116 CCyC) y redirige a un link firmado corto del archivo en Storage. No pide sesión: la
 * llave es el token del pedido, el mismo de /pedido/<token>.
 */

const SIN_CACHE = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

/** Los navegadores marcan así lo que piden por adelantado, sin que la persona haga clic. */
function esPrefetch(h: Headers): boolean {
  const proposito = `${h.get("sec-purpose") ?? ""} ${h.get("purpose") ?? ""}`;
  return /prefetch/i.test(proposito) || h.has("next-router-prefetch");
}

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const url = new URL(request.url);
  const r = await descargas.bajar(
    {
      descargaId: id.slice(0, 100),
      token: (url.searchParams.get("t") ?? "").slice(0, 200),
      vence: Number(url.searchParams.get("v") ?? ""),
    },
    !esPrefetch(request.headers),
  );
  if (r.ok) return NextResponse.redirect(r.url, { status: 302, headers: SIN_CACHE });
  if (r.error === "vencido") {
    return NextResponse.redirect(new URL(RUTAS.seguimiento(r.token), request.url), {
      headers: SIN_CACHE,
    });
  }
  return new NextResponse("Este link de descarga no es válido.", {
    status: 404,
    headers: { ...SIN_CACHE, "Content-Type": "text/plain; charset=utf-8" },
  });
}

/** Un HEAD (un verificador de links) no baja nada ni cuenta como descarga. */
export async function HEAD() {
  return new NextResponse(null, { status: 204, headers: SIN_CACHE });
}
