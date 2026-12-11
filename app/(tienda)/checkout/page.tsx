import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PROVINCIAS } from "@/app/acciones/tipos";
import { Boton } from "@/componentes/Boton";
import { FormularioCheckout } from "../_compra/FormularioCheckout";
import { AvisoUltimoPedido } from "../_compra/UltimoPedido";
import { leerCarrito } from "../datos";

export const metadata: Metadata = {
  title: "Finalizar compra",
  robots: { index: false },
};

const detalleFormato = { fisico: "Físico", digital: "PNG" } as const;

async function Contenido() {
  const carrito = await leerCarrito();
  if (!carrito) {
    return (
      <p className="rounded-tarjeta bg-error-claro p-5 font-bold text-error contorno">
        No pudimos cargar tu carrito. Probá de nuevo en un rato.
      </p>
    );
  }
  if (!carrito.lineas.length) {
    return (
      <div className="flex flex-col gap-4">
        <AvisoUltimoPedido />
        <div className="rounded-tarjeta bg-banda p-6 text-center contorno">
          <p className="font-bold">Tu carrito está vacío.</p>
          <Boton href="/tienda" className="mt-4">
            Ir a la tienda
          </Boton>
        </div>
      </div>
    );
  }
  // Con productos agotados o sin stock suficiente se resuelve primero en el carrito.
  if (!carrito.listoParaComprar) redirect("/carrito");

  return (
    <FormularioCheckout
      lineas={carrito.lineas.map((linea) => ({
        clave: `${linea.productoId}-${linea.formato}`,
        nombre: linea.nombre,
        detalle:
          linea.cantidad > 1
            ? `${detalleFormato[linea.formato]} × ${linea.cantidad}`
            : detalleFormato[linea.formato],
        subtotal: linea.subtotal,
      }))}
      subtotal={carrito.subtotal}
      requiereEnvio={carrito.requiereEnvio}
      provincias={PROVINCIAS}
    />
  );
}

export default function Checkout() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-4 md:px-8 md:pt-8">
      <h1 className="mb-6 px-1 text-[1.75rem] md:text-4xl">Finalizar compra</h1>
      <Suspense
        fallback={
          <div aria-hidden="true" className="h-96 animate-pulse rounded-tarjeta bg-banda" />
        }
      >
        <Contenido />
      </Suspense>
    </div>
  );
}
