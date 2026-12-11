import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { requerirAdmin } from "@/infra/sesion";
import { ModeracionResenas } from "./ModeracionResenas";
import { aprobarResena, rechazarResena, resenasPendientes } from "./sin-conectar";

export const metadata: Metadata = { title: "Reseñas" };

async function Lista() {
  await connection();
  await requerirAdmin("/panel/resenas");
  const resenas = await resenasPendientes();
  return (
    <ModeracionResenas
      resenas={resenas}
      acciones={{ aprobar: aprobarResena, rechazar: rechazarResena }}
    />
  );
}

export default function Resenas() {
  return (
    <Suspense fallback={<p className="px-4 pt-8 text-texto-suave md:px-10">Cargando…</p>}>
      <Lista />
    </Suspense>
  );
}
