"use client";

import { NOMBRES_EMPRESA_ENVIO } from "@/app/acciones/tipos";
import type { DetallePedidoPanel } from "@/app/acciones/tipos";
import { DetallePedido } from "@/app/panel/pedidos/[id]/DetallePedido";

// Despachar simulado: espera un poco y devuelve el pedido en camino. Con ?falla, da error.
export function DetalleDePrueba({ pedido }: { pedido: DetallePedidoPanel }) {
  return (
    <DetallePedido
      pedido={pedido}
      despachar={async (_id, numeroSeguimiento, empresa) => {
        await new Promise((r) => setTimeout(r, 400));
        if (location.search.includes("falla")) {
          return { ok: false, error: "conflicto", mensaje: "Error de prueba: no se guardó nada." };
        }
        return {
          ok: true,
          pedido: {
            ...pedido,
            estado: "despachado",
            estadoTexto: "Despachado",
            numeroSeguimiento,
            empresaEnvio: empresa ?? pedido.empresaEnvio,
            nombreEmpresaEnvio: empresa
              ? NOMBRES_EMPRESA_ENVIO[empresa]
              : pedido.nombreEmpresaEnvio,
            despachadoEn: new Date(),
            acciones: { ...pedido.acciones, despachar: false, marcarEntregado: true },
          },
        };
      }}
    />
  );
}
