"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Boton } from "@/componentes/Boton";
import { IconoPedidos } from "@/componentes/iconos";
import { CLAVE, leerUltimoPedido, olvidarPedido, recordarPedido } from "./ultimo-pedido";

/** Escucha cambios del pedido guardado hechos en otra pestaña. */
function suscribir(avisar: () => void) {
  const alCambiar = (e: StorageEvent) => {
    if (e.key === null || e.key === CLAVE) avisar();
  };
  window.addEventListener("storage", alCambiar);
  return () => window.removeEventListener("storage", alCambiar);
}

const enNavegador = () => {
  const p = leerUltimoPedido();
  return p ? `${p.token}\n${p.numero}` : null;
};

/**
 * Con el carrito vacío, el link al último pedido abierto de este navegador (si hay uno). Cubre a
 * quien vuelve de Mercado Pago con "atrás": desde la página del pedido puede pagar o reintentar.
 * En el servidor no se muestra nada: el dato vive solo en el navegador.
 */
export function AvisoUltimoPedido({ className }: { className?: string }) {
  const guardado = useSyncExternalStore(suscribir, enNavegador, () => null);
  if (!guardado) return null;
  const [token, numero] = guardado.split("\n");
  return (
    <section
      aria-labelledby="titulo-ultimo-pedido"
      className={`flex flex-col items-start gap-3 rounded-tarjeta bg-acento-claro p-5 text-left contorno sm:flex-row sm:items-center ${className ?? ""}`}
    >
      <span aria-hidden="true" className="shrink-0">
        <IconoPedidos tamano={28} />
      </span>
      <div className="flex-1">
        <h2 id="titulo-ultimo-pedido" className="text-lg">
          Tu pedido {numero}
        </h2>
        <p className="text-sm leading-relaxed">
          Si saliste antes de terminar de pagar, desde acá lo retomás.
        </p>
      </div>
      <Boton href={`/pedido/${encodeURIComponent(token)}`} variante="oscuro" tamano="chico">
        Ver mi pedido
      </Boton>
    </section>
  );
}

/**
 * En la página del pedido: lo recuerda mientras siga abierto (pendiente de pago o en revisión) y
 * lo olvida cuando deja de estarlo. No muestra nada.
 */
export function RecordarPedido({
  token,
  numero,
  abierto,
}: {
  token: string;
  numero: string;
  abierto: boolean;
}) {
  useEffect(() => {
    if (abierto) recordarPedido({ token, numero });
    else olvidarPedido(token);
  }, [token, numero, abierto]);
  return null;
}
