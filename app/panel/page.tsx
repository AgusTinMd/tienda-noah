import { connection } from "next/server";
import { Suspense } from "react";
import { diaConFecha } from "@/componentes/tiempo";
import { requerirAdmin } from "@/infra/sesion";
import { ResumenInicio } from "./_piezas/ResumenInicio";
import { leerArrepentimientosPendientes, leerResumen } from "./datos";
import { hrefPanel } from "./navegacion";

const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] || nombre;

async function Inicio() {
  await connection();
  const admin = await requerirAdmin(hrefPanel);
  const [resumen, arrepentimientos] = await Promise.all([
    leerResumen(),
    leerArrepentimientosPendientes(),
  ]);
  if (!resumen) {
    return (
      <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
        No pudimos cargar el resumen. Recargá la página.
      </p>
    );
  }
  return (
    <ResumenInicio
      resumen={resumen}
      arrepentimientos={arrepentimientos}
      nombre={primerNombre(admin.nombre)}
      fecha={diaConFecha(new Date())}
    />
  );
}

export default function InicioPanel() {
  return (
    <Suspense>
      <Inicio />
    </Suspense>
  );
}
