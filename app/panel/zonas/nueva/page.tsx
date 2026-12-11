import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { requerirAdmin } from "@/infra/sesion";
import { accionesZonas } from "../acciones";
import { FormularioZona } from "../FormularioZona";
import { hrefNuevaZona } from "../vista";

export const metadata: Metadata = { title: "Nueva zona" };

async function Nueva() {
  await connection();
  await requerirAdmin(hrefNuevaZona);
  return <FormularioZona zona={null} acciones={accionesZonas} />;
}

export default function NuevaZona() {
  return (
    <Suspense>
      <Nueva />
    </Suspense>
  );
}
