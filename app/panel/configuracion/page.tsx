import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  guardarConfiguracionPanel,
  verConfiguracionPanel,
} from "@/app/acciones/panel/configuracion";
import { requerirAdmin } from "@/infra/sesion";
import { secciones } from "../navegacion";
import { FormularioConfiguracion } from "./FormularioConfiguracion";

export const metadata: Metadata = { title: "Configuración" };

async function Configuracion() {
  await connection();
  await requerirAdmin(secciones.configuracion.href);
  const r = await verConfiguracionPanel();
  if (!r.ok) {
    return (
      <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
        {r.mensaje}
      </p>
    );
  }
  return (
    <FormularioConfiguracion
      configuracion={r.configuracion}
      admins={r.admins}
      guardar={guardarConfiguracionPanel}
    />
  );
}

export default function PaginaConfiguracion() {
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-texto-suave md:px-10">Cargando…</p>}>
      <Configuracion />
    </Suspense>
  );
}
