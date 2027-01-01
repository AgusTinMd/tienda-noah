import type { Metadata } from "next";
import { Suspense } from "react";
import { AvisoUltimoPedido } from "@/app/(tienda)/_compra/UltimoPedido";
import { CheckoutDePrueba } from "./CheckoutDePrueba";

// Vista previa del aviso del último pedido con el carrito vacío. No está enlazada.
export const metadata: Metadata = {
  title: "Compra (vista previa)",
  robots: { index: false, follow: false },
};

/**
 * Muestra el aviso tal como aparece en /carrito y /checkout vacíos. Lee el pedido guardado en este
 * navegador (`noah:ultimo-pedido` en localStorage): si no hay uno, no se ve nada.
 * ?pantalla=checkout: el checkout con envío de prueba (CP 4000: dos empresas; 5000: una; 9999: ninguna).
 */
async function Vista({ searchParams }: Pick<PageProps<"/dev/compra">, "searchParams">) {
  const { pantalla } = await searchParams;
  if (pantalla === "checkout")
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 md:px-8">
        <h1 className="mb-6 text-[2rem]">Finalizar compra</h1>
        <CheckoutDePrueba />
      </div>
    );
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:px-8">
      <AvisoUltimoPedido className="mx-auto max-w-md" />
      <section className="mx-auto mt-16 max-w-md rounded-grande bg-fondo p-6 text-center contorno">
        <h2 className="text-2xl">Tu carrito está vacío</h2>
      </section>
    </div>
  );
}

export default function VistaCompra({ searchParams }: PageProps<"/dev/compra">) {
  return (
    <Suspense>
      <Vista searchParams={searchParams} />
    </Suspense>
  );
}
