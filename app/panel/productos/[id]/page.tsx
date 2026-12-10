import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { listarCategoriasPanel, verProductoPanel } from "@/app/acciones/panel/catalogo";
import { requerirAdmin } from "@/infra/sesion";
import { accionesProducto } from "../acciones";
import { Cargando, ErrorCarga } from "../Cargando";
import { FormularioProducto } from "../FormularioProducto";
import { hrefProducto } from "../vista";

export const metadata: Metadata = { title: "Producto" };

async function Editar({ params }: Pick<PageProps<"/panel/productos/[id]">, "params">) {
  const { id } = await params;
  await connection();
  await requerirAdmin(hrefProducto(id));
  const [producto, categorias] = await Promise.all([verProductoPanel(id), listarCategoriasPanel()]);
  if (!producto.ok) {
    if (producto.error === "no_existe") notFound();
    return <ErrorCarga mensaje={producto.mensaje} />;
  }
  if (!categorias.ok) return <ErrorCarga mensaje={categorias.mensaje} />;
  return (
    <FormularioProducto
      key={producto.producto.id}
      producto={producto.producto}
      categorias={categorias.categorias}
      acciones={accionesProducto}
    />
  );
}

export default function EditarProducto({ params }: PageProps<"/panel/productos/[id]">) {
  return (
    <Suspense fallback={<Cargando texto="Cargando el producto…" />}>
      <Editar params={params} />
    </Suspense>
  );
}
