import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { requerirAdmin } from "@/infra/sesion";
import { accionesMailClub, mesesDisponibles } from "../acciones";
import { FormularioEdicion } from "../FormularioEdicion";
import { hrefNuevaEdicion } from "../vista";

export const metadata: Metadata = { title: "Nueva edición" };

async function Nueva() {
  await connection();
  await requerirAdmin(hrefNuevaEdicion);
  return (
    <FormularioEdicion
      edicion={null}
      acciones={accionesMailClub}
      meses={await mesesDisponibles()}
    />
  );
}

export default function NuevaEdicion() {
  return (
    <Suspense>
      <Nueva />
    </Suspense>
  );
}
