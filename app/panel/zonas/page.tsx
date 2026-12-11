import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { listarZonas } from "@/app/acciones/panel/zonas";
import { requerirAdmin } from "@/infra/sesion";
import { accionesZonas } from "./acciones";
import { ListaZonas } from "./ListaZonas";
import { hrefZonas } from "./vista";

export const metadata: Metadata = { title: "Zonas de envío" };

async function Lista() {
  await connection();
  await requerirAdmin(hrefZonas);
  const r = await listarZonas();
  if (!r.ok) {
    return (
      <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
        {r.mensaje}
      </p>
    );
  }
  return (
    <ListaZonas zonas={r.zonas} provinciasSinZona={r.provinciasSinZona} acciones={accionesZonas} />
  );
}

export default function Zonas() {
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-texto-suave md:px-10">Cargando…</p>}>
      <Lista />
    </Suspense>
  );
}
