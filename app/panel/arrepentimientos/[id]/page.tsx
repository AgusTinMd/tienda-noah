import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  cambiarEstadoArrepentimiento,
  verArrepentimiento,
} from "@/app/acciones/panel/arrepentimientos";
import { requerirAdmin } from "@/infra/sesion";
import { hrefArrepentimiento } from "../vista";
import { DetalleArrepentimiento } from "./DetalleArrepentimiento";

export const metadata: Metadata = { title: "Arrepentimiento" };

async function Detalle({ params }: Pick<PageProps<"/panel/arrepentimientos/[id]">, "params">) {
  const { id } = await params;
  await connection();
  await requerirAdmin(hrefArrepentimiento(id));
  const r = await verArrepentimiento(id);
  if (!r.ok) {
    if (r.error === "no_existe") notFound();
    return (
      <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
        {r.mensaje}
      </p>
    );
  }
  return (
    <DetalleArrepentimiento
      key={r.solicitud.id}
      solicitud={r.solicitud}
      guardar={cambiarEstadoArrepentimiento}
    />
  );
}

export default function ArrepentimientoPanel({
  params,
}: PageProps<"/panel/arrepentimientos/[id]">) {
  return (
    <Suspense
      fallback={<p className="px-4 pt-8 text-texto-suave md:px-10">Cargando la solicitud…</p>}
    >
      <Detalle params={params} />
    </Suspense>
  );
}
