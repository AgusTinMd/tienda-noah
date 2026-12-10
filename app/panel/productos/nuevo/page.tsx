import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { listarCategoriasPanel } from "@/app/acciones/panel/catalogo";
import { requerirAdmin } from "@/infra/sesion";
import { accionesProducto } from "../acciones";
import { Cargando, ErrorCarga } from "../Cargando";
import { FormularioProducto } from "../FormularioProducto";
import { hrefNuevoProducto } from "../vista";

export const metadata: Metadata = { title: "Nuevo producto" };

async function Nuevo() {
  await connection();
  await requerirAdmin(hrefNuevoProducto);
  const categorias = await listarCategoriasPanel();
  if (!categorias.ok) return <ErrorCarga mensaje={categorias.mensaje} />;
  return (
    <FormularioProducto
      producto={null}
      categorias={categorias.categorias}
      acciones={accionesProducto}
    />
  );
}

export default function NuevoProducto() {
  return (
    <Suspense fallback={<Cargando />}>
      <Nuevo />
    </Suspense>
  );
}
