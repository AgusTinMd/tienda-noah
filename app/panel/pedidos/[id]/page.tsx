import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { despacharPedido, verPedidoPanel } from "@/app/acciones/panel/pedidos";
import { requerirAdmin } from "@/infra/sesion";
import { hrefPedido } from "../filtros";
import { DetallePedido } from "./DetallePedido";

export const metadata: Metadata = { title: "Pedido" };

async function Detalle({ params }: Pick<PageProps<"/panel/pedidos/[id]">, "params">) {
  const { id } = await params;
  await connection();
  await requerirAdmin(hrefPedido(id));
  const r = await verPedidoPanel(id);
  if (!r.ok) {
    if (r.error === "no_existe") notFound();
    return (
      <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
        {r.mensaje}
      </p>
    );
  }
  return <DetallePedido key={r.pedido.id} pedido={r.pedido} despachar={despacharPedido} />;
}

export default function PedidoPanel({ params }: PageProps<"/panel/pedidos/[id]">) {
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-texto-suave md:px-10">Cargando el pedido…</p>}>
      <Detalle params={params} />
    </Suspense>
  );
}
