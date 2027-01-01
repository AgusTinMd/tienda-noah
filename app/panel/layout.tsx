import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { cliente } from "@/cliente";
import { requerirAdmin } from "@/infra/sesion";
import { BotonSalir } from "../(tienda)/_cuenta/BotonSalir";
import { Contador, MarcoPanel } from "./_piezas/MarcoPanel";
import { pendientesDe } from "./_piezas/ResumenInicio";
import { leerArrepentimientosPendientes, leerResumen } from "./datos";
import { hrefPanel } from "./navegacion";

export const metadata: Metadata = {
  title: { default: "Panel", template: `%s · Panel · ${cliente.nombre}` },
  robots: { index: false, follow: false },
};

/** Sin sesión manda a ingresar; con una cuenta que no es admin responde 404. */
async function SoloAdmin({ children }: { children: ReactNode }) {
  await connection();
  await requerirAdmin(hrefPanel);
  return children;
}

async function Pendientes({ className }: { className: string }) {
  const resumen = await leerResumen();
  return resumen ? <Contador cantidad={pendientesDe(resumen)} className={className} /> : null;
}

async function Arrepentimientos({ className }: { className: string }) {
  return <Contador cantidad={await leerArrepentimientosPendientes()} className={className} />;
}

function Cargando() {
  return <p className="px-4 pt-8 text-texto-suave md:px-10">Cargando…</p>;
}

export default function LayoutPanel({ children }: LayoutProps<"/panel">) {
  return (
    <MarcoPanel
      nombreTienda={cliente.nombre}
      contador={(className) => (
        <Suspense fallback={null}>
          <Pendientes className={className} />
        </Suspense>
      )}
      contadorArrepentimientos={(className) => (
        <Suspense fallback={null}>
          <Arrepentimientos className={className} />
        </Suspense>
      )}
      salir={<BotonSalir estilo="enlace" />}
    >
      <Suspense fallback={<Cargando />}>
        <SoloAdmin>{children}</SoloAdmin>
      </Suspense>
    </MarcoPanel>
  );
}
