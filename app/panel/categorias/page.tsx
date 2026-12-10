import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { listarCategoriasPanel } from "@/app/acciones/panel/catalogo";
import { requerirAdmin } from "@/infra/sesion";
import { secciones } from "../navegacion";
import { accionesCategorias } from "../productos/acciones";
import { Cargando, ErrorCarga } from "../productos/Cargando";
import { Categorias } from "../productos/Categorias";

export const metadata: Metadata = { title: "Categorías" };

async function Lista() {
  await connection();
  await requerirAdmin(secciones.categorias.href);
  const r = await listarCategoriasPanel();
  if (!r.ok) return <ErrorCarga mensaje={r.mensaje} />;
  return <Categorias categorias={r.categorias} acciones={accionesCategorias} />;
}

export default function PaginaCategorias() {
  return (
    <Suspense fallback={<Cargando />}>
      <Lista />
    </Suspense>
  );
}
