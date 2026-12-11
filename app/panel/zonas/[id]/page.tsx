import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { listarZonas } from "@/app/acciones/panel/zonas";
import { requerirAdmin } from "@/infra/sesion";
import { accionesZonas } from "../acciones";
import { FormularioZona } from "../FormularioZona";
import { hrefZona } from "../vista";

export const metadata: Metadata = { title: "Zona de envío" };

async function Editar({ params }: Pick<PageProps<"/panel/zonas/[id]">, "params">) {
  const { id } = await params;
  await connection();
  await requerirAdmin(hrefZona(id));
  // El contrato no tiene "ver una zona": son pocas, así que se busca en la lista.
  const r = await listarZonas();
  if (!r.ok) {
    return (
      <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
        {r.mensaje}
      </p>
    );
  }
  const zona = r.zonas.find((z) => z.id === id);
  if (!zona) notFound();
  return <FormularioZona key={zona.id} zona={zona} acciones={accionesZonas} />;
}

export default function EditarZona({ params }: PageProps<"/panel/zonas/[id]">) {
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-texto-suave md:px-10">Cargando…</p>}>
      <Editar params={params} />
    </Suspense>
  );
}
