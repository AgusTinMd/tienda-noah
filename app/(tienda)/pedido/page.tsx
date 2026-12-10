import type { Metadata } from "next";
import { GatoAsomado } from "@/componentes/GatoAsomado";
import { BuscarPedido } from "../_compra/BuscarPedido";

export const metadata: Metadata = {
  title: "Seguir mi pedido",
  robots: { index: false },
};

export default function SeguirPedido() {
  return (
    <div className="mx-auto max-w-xl px-4 pt-20 md:pt-24">
      <section className="relative rounded-grande bg-fondo p-6 contorno">
        <GatoAsomado gato="negro" lado="derecha" ancho={80} />
        <h1 className="text-[1.75rem] md:text-4xl">Seguir mi pedido</h1>
        <p className="mt-2 mb-5 leading-relaxed">
          No hace falta tener cuenta: pegá el link del pedido y te mostramos cómo va.
        </p>
        <BuscarPedido />
      </section>
    </div>
  );
}
