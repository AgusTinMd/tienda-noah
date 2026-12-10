import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { listarProductosPanel, ordenarProductos } from "@/app/acciones/panel/catalogo";
import { requerirAdmin } from "@/infra/sesion";
import { Cargando, ErrorCarga } from "../Cargando";
import { OrdenProductos } from "../OrdenProductos";
import { hrefOrdenProductos } from "../vista";

export const metadata: Metadata = { title: "Ordenar productos" };

async function Orden() {
  await connection();
  await requerirAdmin(hrefOrdenProductos);
  const r = await listarProductosPanel();
  if (!r.ok) return <ErrorCarga mensaje={r.mensaje} />;
  return <OrdenProductos productos={r.productos} guardar={ordenarProductos} />;
}

export default function OrdenarProductos() {
  return (
    <Suspense fallback={<Cargando />}>
      <Orden />
    </Suspense>
  );
}
