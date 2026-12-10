import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { listarPedidos } from "@/app/acciones/panel/pedidos";
import { requerirAdmin } from "@/infra/sesion";
import { filtroDe, hrefPedidos, leerVista } from "./filtros";
import { ListaPedidos } from "./ListaPedidos";

export const metadata: Metadata = { title: "Pedidos" };

async function Lista({ searchParams }: Pick<PageProps<"/panel/pedidos">, "searchParams">) {
  const vista = leerVista(await searchParams);
  await connection();
  await requerirAdmin(hrefPedidos(vista));
  const r = await listarPedidos(filtroDe(vista));
  if (!r.ok) {
    return (
      <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
        {r.mensaje}
      </p>
    );
  }
  return <ListaPedidos lista={r.lista} vista={vista} />;
}

export default function Pedidos({ searchParams }: PageProps<"/panel/pedidos">) {
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-texto-suave md:px-10">Cargando pedidos…</p>}>
      <Lista searchParams={searchParams} />
    </Suspense>
  );
}
