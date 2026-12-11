import type { Metadata } from "next";
import { Suspense } from "react";
import { Boton } from "@/componentes/Boton";
import { formatearPrecio } from "@/componentes/formato";
import { GatoAsomado } from "@/componentes/GatoAsomado";
import { ResumenCompra } from "@/componentes/ResumenCompra";
import { LineasCarrito } from "../_compra/LineasCarrito";
import { AvisoUltimoPedido } from "../_compra/UltimoPedido";
import { leerCarrito } from "../datos";

export const metadata: Metadata = {
  title: "Tu carrito",
  robots: { index: false },
};

function CarritoVacio() {
  return (
    <>
      <AvisoUltimoPedido className="mx-auto mt-6 max-w-md" />
      <section className="relative mx-auto mt-16 max-w-md rounded-grande bg-fondo p-6 text-center contorno">
        <GatoAsomado gato="naranja" lado="centro" ancho={80} />
        <h2 className="text-2xl">Tu carrito está vacío</h2>
        <p className="mt-2 leading-relaxed">
          Date una vuelta por la tienda y elegí lo que te guste.
        </p>
        <Boton href="/tienda" className="mt-5">
          Ir a la tienda
        </Boton>
      </section>
    </>
  );
}

async function Contenido() {
  const carrito = await leerCarrito();
  if (!carrito) {
    return (
      <p className="rounded-tarjeta bg-error-claro p-5 font-bold text-error contorno">
        No pudimos cargar tu carrito. Probá de nuevo en un rato.
      </p>
    );
  }
  if (!carrito.lineas.length) return <CarritoVacio />;

  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_340px] md:gap-10">
      <div>
        {carrito.avisos.length ? (
          <ul
            aria-label="Cambios en tu carrito"
            className="mb-4 space-y-2 rounded-tarjeta bg-acento-claro p-4 text-sm font-bold contorno"
          >
            {carrito.avisos.map((aviso) => (
              <li key={`${aviso.tipo}-${aviso.productoId}-${aviso.formato}`}>{aviso.mensaje}</li>
            ))}
          </ul>
        ) : null}
        <LineasCarrito lineas={carrito.lineas} />
      </div>
      <ResumenCompra
        className="md:sticky md:top-6"
        filas={[
          { etiqueta: "Subtotal", valor: formatearPrecio(carrito.subtotal) },
          {
            etiqueta: "Envío",
            valor: (
              <span className="font-semibold text-texto-suave">
                {carrito.requiereEnvio ? "Se calcula con tu provincia" : "Sin envío: es digital"}
              </span>
            ),
          },
        ]}
      >
        <Boton href="/checkout" ancho disabled={!carrito.listoParaComprar}>
          Iniciar compra
        </Boton>
        {!carrito.listoParaComprar ? (
          <p className="text-sm font-bold">Revisá los productos marcados para seguir.</p>
        ) : null}
        <Boton href="/tienda" variante="contorno" ancho>
          Seguir comprando
        </Boton>
      </ResumenCompra>
    </div>
  );
}

export default function Carrito() {
  return (
    <div className="mx-auto max-w-5xl px-4 pt-4 md:px-8 md:pt-8">
      <h1 className="mb-4 px-1 text-[1.75rem] md:text-4xl">Tu carrito</h1>
      <Suspense
        fallback={
          <div aria-hidden="true" className="h-64 animate-pulse rounded-tarjeta bg-banda" />
        }
      >
        <Contenido />
      </Suspense>
    </div>
  );
}
