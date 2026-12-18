import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { guardarDatosLegalesPanel, verDatosLegalesPanel } from "@/app/acciones/panel/datos-legales";
import { requerirAdmin } from "@/infra/sesion";
import { secciones } from "../navegacion";
import { FormularioDatosLegales } from "./FormularioDatosLegales";
import { leerParaPanel } from "./leer";

export const metadata: Metadata = { title: "Datos legales" };

async function DatosLegales() {
  await connection();
  await requerirAdmin(secciones.datosLegales.href);
  // Si la base falla (o falta la migración de datos_legales), se avisa acá y el menú sigue.
  const r = await leerParaPanel(verDatosLegalesPanel);
  if (!r.ok) {
    return (
      <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
        {r.mensaje}
      </p>
    );
  }
  return <FormularioDatosLegales vista={r.vista} guardar={guardarDatosLegalesPanel} />;
}

export default function PaginaDatosLegales() {
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-texto-suave md:px-10">Cargando…</p>}>
      <DatosLegales />
    </Suspense>
  );
}
