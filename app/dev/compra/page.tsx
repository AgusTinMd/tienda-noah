import type { Metadata } from "next";
import { AvisoUltimoPedido } from "@/app/(tienda)/_compra/UltimoPedido";

// Vista previa del aviso del último pedido con el carrito vacío. No está enlazada.
export const metadata: Metadata = {
  title: "Compra (vista previa)",
  robots: { index: false, follow: false },
};

/**
 * Muestra el aviso tal como aparece en /carrito y /checkout vacíos. Lee el pedido guardado en este
 * navegador (`noah:ultimo-pedido` en localStorage): si no hay uno, no se ve nada.
 */
export default function VistaCompra() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:px-8">
      <AvisoUltimoPedido className="mx-auto max-w-md" />
      <section className="mx-auto mt-16 max-w-md rounded-grande bg-fondo p-6 text-center contorno">
        <h2 className="text-2xl">Tu carrito está vacío</h2>
      </section>
    </div>
  );
}
