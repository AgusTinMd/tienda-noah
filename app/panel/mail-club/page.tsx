import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { listarEdiciones } from "@/app/acciones/panel/mail-club";
import { requerirAdmin } from "@/infra/sesion";
import { ListaEdiciones } from "./ListaEdiciones";
import { hrefMailClub } from "./vista";

export const metadata: Metadata = { title: "Mail club" };

async function Lista() {
  await connection();
  await requerirAdmin(hrefMailClub);
  const r = await listarEdiciones();
  if (!r.ok) {
    return (
      <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
        {r.mensaje}
      </p>
    );
  }
  return <ListaEdiciones ediciones={r.ediciones} />;
}

export default function MailClub() {
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-texto-suave md:px-10">Cargando…</p>}>
      <Lista />
    </Suspense>
  );
}
