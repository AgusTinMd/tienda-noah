import { connection } from "next/server";
import { Suspense } from "react";
import { diaConFecha } from "@/componentes/tiempo";
import { requerirAdmin } from "@/infra/sesion";
import { ResumenInicio } from "./_piezas/ResumenInicio";
import { resumenDePrueba } from "./_prueba/datos";
import { hrefPanel } from "./navegacion";

const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] || nombre;

async function Inicio() {
  const admin = await requerirAdmin(hrefPanel);
  await connection();
  return (
    <ResumenInicio
      resumen={resumenDePrueba}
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
