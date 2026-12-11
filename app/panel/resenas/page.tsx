import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { aprobarResena, listarResenasPanel, rechazarResena } from "@/app/acciones/panel/resenas";
import type { EstadoResena } from "@/componentes/resenas";
import { requerirAdmin } from "@/infra/sesion";
import { ModeracionResenas } from "./ModeracionResenas";

export const metadata: Metadata = { title: "Reseñas" };

const ESTADOS: EstadoResena[] = ["pendiente", "aprobada", "rechazada"];

async function Lista({ searchParams }: Pick<PageProps<"/panel/resenas">, "searchParams">) {
  await connection();
  await requerirAdmin("/panel/resenas");
  const { estado: pedido } = await searchParams;
  const estado = ESTADOS.find((e) => e === pedido) ?? "pendiente";
  const r = await listarResenasPanel({ estado });
  if (!r.ok) {
    return (
      <p role="alert" className="px-4 pt-8 font-bold text-error md:px-10">
        {r.mensaje}
      </p>
    );
  }
  return (
    <ModeracionResenas
      key={estado}
      estado={estado}
      resenas={r.resenas}
      acciones={{ aprobar: aprobarResena, rechazar: rechazarResena }}
    />
  );
}

export default function Resenas({ searchParams }: PageProps<"/panel/resenas">) {
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-texto-suave md:px-10">Cargando…</p>}>
      <Lista searchParams={searchParams} />
    </Suspense>
  );
}
