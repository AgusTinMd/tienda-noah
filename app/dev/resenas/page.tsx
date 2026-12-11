import type { Metadata } from "next";
import { Suspense } from "react";
import { ResenasProducto, ResumenEnFicha } from "@/componentes/ResenasProducto";
import type { EstadoResena, ResenasDeProducto } from "@/componentes/resenas";
import { MiResenaDePrueba, ModeracionDePrueba } from "./Pantallas";

// Vista previa de las reseñas con datos y acciones simuladas. No está enlazada.
export const metadata: Metadata = {
  title: "Reseñas (vista previa)",
  robots: { index: false, follow: false },
};

const conResenas: ResenasDeProducto = {
  cantidad: 3,
  promedio: 4.7,
  resenas: [
    {
      nombre: "Cami",
      puntaje: 5,
      texto: "Llegó súper bien cuidado y es más lindo en persona.",
      fecha: new Date("2026-12-02T12:00:00-03:00"),
    },
    {
      nombre: "Lu",
      puntaje: 4,
      texto: "Los colores son hermosos. Tardó un poco en llegar.",
      fecha: new Date("2026-11-20T12:00:00-03:00"),
    },
    { nombre: "Martina", puntaje: 5, texto: "", fecha: new Date("2026-11-11T12:00:00-03:00") },
  ],
};
const sinResenas: ResenasDeProducto = { cantidad: 0, promedio: null, resenas: [] };

async function Vista({ searchParams }: Pick<PageProps<"/dev/resenas">, "searchParams">) {
  const { pantalla, mia } = await searchParams;
  if (pantalla === "panel") {
    const { estado } = await searchParams;
    const e = (["aprobada", "rechazada"] as const).find((x) => x === estado);
    return <ModeracionDePrueba estado={(e ?? "pendiente") as EstadoResena} />;
  }
  const datos = pantalla === "sin-resenas" ? sinResenas : conResenas;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
      <h1 className="text-[1.9rem] md:text-5xl">Gato naranja</h1>
      <p className="mt-2 text-xl font-extrabold md:text-2xl">$ 4.500</p>
      <ResumenEnFicha resumen={datos} />
      <ResenasProducto
        datos={datos}
        mia={mia === "no" ? null : <MiResenaDePrueba caso={String(mia ?? "puede")} />}
      />
    </div>
  );
}

/**
 * ?pantalla=producto (por defecto) o sin-resenas, con ?mia=puede|pendiente|aprobada|rechazada|no
 * ("Tu reseña"); ?pantalla=panel&estado=pendiente|aprobada|rechazada (moderación). ?falla: errores.
 */
export default function VistaResenas({ searchParams }: PageProps<"/dev/resenas">) {
  return (
    <Suspense>
      <Vista searchParams={searchParams} />
    </Suspense>
  );
}
