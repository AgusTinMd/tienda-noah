import type { Metadata } from "next";
import { Suspense } from "react";
import { cliente } from "@/cliente";
import { Contador, MarcoPanel } from "@/app/panel/_piezas/MarcoPanel";
import { pendientesDe, ResumenInicio } from "@/app/panel/_piezas/ResumenInicio";
import { DetallePedido } from "@/app/panel/pedidos/[id]/DetallePedido";
import { leerVista } from "@/app/panel/pedidos/filtros";
import { ListaPedidos } from "@/app/panel/pedidos/ListaPedidos";
import {
  detallesDePrueba,
  listaDePrueba,
  listaVacia,
  resumenDePrueba,
  resumenVacio,
} from "./datos";

// Vista previa del panel con datos de prueba, sin sesión. No está enlazada y no se indexa.
export const metadata: Metadata = {
  title: "Panel (vista previa)",
  robots: { index: false, follow: false },
};

type Parametros = Awaited<PageProps<"/dev/panel">["searchParams"]>;

function Pantalla({ p }: { p: Parametros }) {
  const pantalla = typeof p.pantalla === "string" ? p.pantalla : "inicio";
  if (pantalla === "pedidos") {
    const vista = leerVista(p);
    return (
      <ListaPedidos lista={p.vacia !== undefined ? listaVacia : listaDePrueba} vista={vista} />
    );
  }
  const detalle = detallesDePrueba[pantalla];
  if (detalle) return <DetallePedido pedido={detalle} />;
  return (
    <ResumenInicio
      resumen={p.vacio !== undefined ? resumenVacio : resumenDePrueba}
      nombre="Noah"
      fecha="Miércoles 9 de diciembre"
    />
  );
}

async function Vista({ searchParams }: Pick<PageProps<"/dev/panel">, "searchParams">) {
  const p = await searchParams;
  const pantalla = typeof p.pantalla === "string" ? p.pantalla : "inicio";
  return (
    <MarcoPanel
      nombreTienda={cliente.nombre}
      contador={(className) => (
        <Contador cantidad={pendientesDe(resumenDePrueba)} className={className} />
      )}
      salir={<span className="font-extrabold text-texto-suave">Salir</span>}
      ruta={pantalla === "inicio" ? "/panel" : "/panel/pedidos"}
    >
      <Pantalla p={p} />
    </MarcoPanel>
  );
}

/**
 * ?pantalla=inicio (con ?vacio), pedidos (con ?vacia, ?ver=, ?q=), revision, camino o
 * mercado-pago. Las acciones llaman al servidor de verdad: sin sesión de admin muestran el error.
 */
export default function VistaPanel({ searchParams }: PageProps<"/dev/panel">) {
  return (
    <Suspense>
      <Vista searchParams={searchParams} />
    </Suspense>
  );
}
