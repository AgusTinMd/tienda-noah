import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { cliente } from "@/cliente";
import { requerirAdmin } from "@/infra/sesion";
import { BotonSalir } from "../(tienda)/_cuenta/BotonSalir";
import { MarcoPanel } from "./_piezas/MarcoPanel";
import { pendientesDe, resumenDePrueba } from "./_prueba/datos";
import { hrefPanel } from "./navegacion";

export const metadata: Metadata = {
  title: { default: "Panel", template: `%s · Panel · ${cliente.nombre}` },
  robots: { index: false, follow: false },
};

/** Sin sesión manda a ingresar; con una cuenta que no es admin responde 404. */
async function SoloAdmin({ children }: { children: ReactNode }) {
  await requerirAdmin(hrefPanel);
  return children;
}

function Cargando() {
  return <p className="px-4 pt-8 text-texto-suave md:px-10">Cargando…</p>;
}

export default function LayoutPanel({ children }: LayoutProps<"/panel">) {
  return (
    <MarcoPanel
      nombreTienda={cliente.nombre}
      pendientes={pendientesDe(resumenDePrueba)}
      salir={<BotonSalir estilo="enlace" />}
    >
      <Suspense fallback={<Cargando />}>
        <SoloAdmin>{children}</SoloAdmin>
      </Suspense>
    </MarcoPanel>
  );
}
