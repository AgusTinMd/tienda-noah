import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { listarCategoriasPanel, listarProductosPanel } from "@/app/acciones/panel/catalogo";
import { requerirAdmin } from "@/infra/sesion";
import { Cargando, ErrorCarga } from "./Cargando";
import { ListaProductos } from "./ListaProductos";
import { filtroProductos, hrefProductos, leerVistaProductos } from "./vista";

export const metadata: Metadata = { title: "Productos" };

async function Lista({ searchParams }: Pick<PageProps<"/panel/productos">, "searchParams">) {
  const vista = leerVistaProductos(await searchParams);
  await connection();
  await requerirAdmin(hrefProductos(vista));
  const [productos, categorias] = await Promise.all([
    listarProductosPanel(filtroProductos(vista)),
    listarCategoriasPanel(),
  ]);
  if (!productos.ok) return <ErrorCarga mensaje={productos.mensaje} />;
  if (!categorias.ok) return <ErrorCarga mensaje={categorias.mensaje} />;
  const conFiltro = Boolean(vista.busqueda || vista.categoria || vista.archivados);
  return (
    <ListaProductos
      productos={productos.productos}
      categorias={categorias.categorias}
      vista={vista}
      hayProductos={productos.productos.length > 0 || conFiltro}
    />
  );
}

export default function Productos({ searchParams }: PageProps<"/panel/productos">) {
  return (
    <Suspense fallback={<Cargando texto="Cargando productos…" />}>
      <Lista searchParams={searchParams} />
    </Suspense>
  );
}
