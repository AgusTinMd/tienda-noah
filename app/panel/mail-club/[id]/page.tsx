import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { verEdicion } from "@/app/acciones/panel/mail-club";
import { requerirAdmin } from "@/infra/sesion";
import { accionesMailClub, mesesDisponibles } from "../acciones";
import { FormularioEdicion } from "../FormularioEdicion";
import { hrefEdicion } from "../vista";

export const metadata: Metadata = { title: "Edición del mail club" };

async function Editar({ params }: Pick<PageProps<"/panel/mail-club/[id]">, "params">) {
  const { id } = await params;
  await connection();
  await requerirAdmin(hrefEdicion(id));
  const [r, meses] = await Promise.all([verEdicion(id), mesesDisponibles()]);
  if (!r.ok) {
    if (r.error === "no_existe") notFound();
    return (
      <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
        {r.mensaje}
      </p>
    );
  }
  return (
    <FormularioEdicion
      key={r.edicion.id}
      edicion={r.edicion}
      acciones={accionesMailClub}
      meses={meses}
    />
  );
}

export default function EditarEdicion({ params }: PageProps<"/panel/mail-club/[id]">) {
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-texto-suave md:px-10">Cargando…</p>}>
      <Editar params={params} />
    </Suspense>
  );
}
