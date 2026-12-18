import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { listarArrepentimientos } from "@/app/acciones/panel/arrepentimientos";
import { requerirAdmin } from "@/infra/sesion";
import { ListaArrepentimientos } from "./ListaArrepentimientos";
import { hrefArrepentimientos, leerVista } from "./vista";

export const metadata: Metadata = { title: "Arrepentimientos" };

async function Lista({ searchParams }: Pick<PageProps<"/panel/arrepentimientos">, "searchParams">) {
  await connection();
  await requerirAdmin(hrefArrepentimientos());
  const vista = leerVista(await searchParams);
  const r = await listarArrepentimientos({
    estado: vista.estado === "todas" ? null : vista.estado,
    pagina: vista.pagina,
  });
  if (!r.ok) {
    return (
      <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
        {r.mensaje}
      </p>
    );
  }
  return <ListaArrepentimientos vista={vista} lista={r.lista} />;
}

export default function Arrepentimientos({ searchParams }: PageProps<"/panel/arrepentimientos">) {
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-texto-suave md:px-10">Cargando…</p>}>
      <Lista searchParams={searchParams} />
    </Suspense>
  );
}
