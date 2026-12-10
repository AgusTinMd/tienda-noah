import type { Metadata } from "next";
import { Suspense } from "react";
import { cliente } from "@/cliente";
import { MarcoPanel } from "@/app/panel/_piezas/MarcoPanel";
import { ResumenInicio } from "@/app/panel/_piezas/ResumenInicio";
import { pendientesDe, resumenDePrueba, resumenVacio } from "@/app/panel/_prueba/datos";

// Vista previa del panel con datos de prueba, sin sesión. No está enlazada y no se indexa.
export const metadata: Metadata = {
  title: "Panel (vista previa)",
  robots: { index: false, follow: false },
};

async function Vista({ searchParams }: { searchParams: PageProps<"/dev/panel">["searchParams"] }) {
  const { vacio } = await searchParams;
  const resumen = vacio !== undefined ? resumenVacio : resumenDePrueba;
  return (
    <MarcoPanel
      nombreTienda={cliente.nombre}
      pendientes={pendientesDe(resumen)}
      salir={<span className="font-extrabold text-texto-suave">Salir</span>}
      ruta="/panel"
    >
      <ResumenInicio resumen={resumen} nombre="Noah" fecha="Miércoles 9 de diciembre" />
    </MarcoPanel>
  );
}

/** `?vacio` muestra el inicio sin pendientes. */
export default function VistaPanel({ searchParams }: PageProps<"/dev/panel">) {
  return (
    <Suspense>
      <Vista searchParams={searchParams} />
    </Suspense>
  );
}
