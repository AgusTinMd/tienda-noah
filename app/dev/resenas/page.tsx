import type { Metadata } from "next";
import { Suspense } from "react";
import { ResenasProducto, ResumenEnFicha } from "@/componentes/ResenasProducto";
import type { EstadoResena, ResenaPublica } from "@/componentes/resenas";
import { ModeracionDePrueba, PedidosDePrueba } from "./Pantallas";

// Vista previa de las reseñas con datos y acciones simuladas. No está enlazada.
export const metadata: Metadata = {
  title: "Reseñas (vista previa)",
  robots: { index: false, follow: false },
};

const resenas: ResenaPublica[] = [
  {
    id: "1",
    autor: "Cami",
    puntaje: 5,
    texto: "Llegó súper bien cuidado y es más lindo en persona.",
    creadaEn: new Date("2026-12-02T12:00:00-03:00"),
  },
  {
    id: "2",
    autor: "Lu",
    puntaje: 4,
    texto: "Los colores son hermosos. Tardó un poco en llegar.",
    creadaEn: new Date("2026-11-20T12:00:00-03:00"),
  },
  {
    id: "3",
    autor: "Martina",
    puntaje: 5,
    texto: "Lo regalé y fue un éxito.",
    creadaEn: new Date("2026-11-11T12:00:00-03:00"),
  },
];
const resumen = { promedio: 4.7, cantidad: 3 };
const sinResenas = { promedio: null, cantidad: 0 };

async function Vista({ searchParams }: Pick<PageProps<"/dev/resenas">, "searchParams">) {
  const { pantalla, estado } = await searchParams;
  if (pantalla === "cuenta") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <PedidosDePrueba />
      </div>
    );
  }
  if (pantalla === "panel") {
    const e = (["aprobada", "rechazada"] as const).find((x) => x === estado);
    return <ModeracionDePrueba estado={(e ?? "pendiente") as EstadoResena} />;
  }
  const vacia = pantalla === "sin-resenas";
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <h1 className="text-[1.9rem] md:text-5xl">Gato naranja</h1>
      <p className="mt-2 text-xl font-extrabold md:text-2xl">$ 4.500</p>
      <ResumenEnFicha resumen={vacia ? sinResenas : resumen} />
      <ResenasProducto resumen={vacia ? sinResenas : resumen} resenas={vacia ? [] : resenas} />
    </div>
  );
}

/**
 * ?pantalla=producto (por defecto), sin-resenas, cuenta (dejar reseña desde un pedido) o
 * panel&estado=pendiente|aprobada|rechazada (moderación). ?falla: errores.
 */
export default function VistaResenas({ searchParams }: PageProps<"/dev/resenas">) {
  return (
    <Suspense>
      <Vista searchParams={searchParams} />
    </Suspense>
  );
}
