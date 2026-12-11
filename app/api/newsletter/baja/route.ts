import { NextResponse } from "next/server";
import { newsletter } from "@/infra/newsletter";
import { RUTAS } from "@/infra/rutas";

/*
 * Baja con un clic del newsletter (RFC 8058). Es la URL de la cabecera List-Unsubscribe: Gmail
 * y Yahoo mandan un POST con el cuerpo "List-Unsubscribe=One-Click" y el token en la URL. No pide
 * sesión. Un GET (un cliente que abre el link) va a la página de baja, que pide confirmar.
 */

const tokenDe = (request: Request) => new URL(request.url).searchParams.get("token") ?? "";

export async function POST(request: Request) {
  const r = await newsletter.darDeBaja(tokenDe(request).slice(0, 200));
  return r.ok
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ ok: false, error: r.error }, { status: 404 });
}

export async function GET(request: Request) {
  return NextResponse.redirect(new URL(RUTAS.bajaNewsletter(tokenDe(request)), request.url));
}
