"use client";

import { ResenasDePedido } from "@/app/(tienda)/_resenas/ResenasDePedido";
import { ModeracionResenas } from "@/app/panel/resenas/ModeracionResenas";
import type { ResenaPendiente, ResultadoDejarResena } from "@/componentes/resenas";

// Acciones simuladas de reseñas. Con ?falla responden con un error.

const esperar = () => new Promise((r) => setTimeout(r, 400));
const falla = () => location.search.includes("falla");

async function dejar(): Promise<ResultadoDejarResena> {
  await esperar();
  return falla()
    ? {
        ok: false,
        error: "datos_invalidos",
        campo: "texto",
        mensaje: "Revisá el texto: no puede tener links.",
      }
    : { ok: true };
}

export function PedidosDePrueba() {
  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-tarjeta p-4 contorno">
        <p className="font-extrabold">NS-0987 · Entregado · un producto</p>
        <ResenasDePedido
          pedidoToken="prueba-0987"
          productos={[{ productoId: "p1", nombre: "Gato naranja", resena: null }]}
          dejar={dejar}
        />
      </div>
      <div className="rounded-tarjeta p-4 contorno">
        <p className="font-extrabold">NS-1012 · Entregado · varios productos</p>
        <ResenasDePedido
          pedidoToken="prueba-1012"
          productos={[
            { productoId: "p2", nombre: "Print café", resena: null },
            {
              productoId: "p3",
              nombre: "Gato gris (PNG)",
              resena: { estado: "aprobada", puntaje: 5 },
            },
            {
              productoId: "p4",
              nombre: "Llavero luna",
              resena: { estado: "rechazada", puntaje: 2 },
            },
          ]}
          dejar={dejar}
        />
      </div>
    </div>
  );
}

const pendientes: ResenaPendiente[] = [
  {
    id: "r1",
    producto: { nombre: "Print café", slug: "print-cafe" },
    autor: "Cami",
    email: "cami@ejemplo.com",
    pedidoNumero: "NS-1043",
    puntaje: 5,
    texto: "Llegó súper bien cuidado y es más lindo en persona.",
    creadaEn: new Date("2026-12-09T18:20:00-03:00"),
  },
  {
    id: "r2",
    producto: { nombre: "Gato naranja", slug: "gato-naranja" },
    autor: "Lu",
    email: "lu@ejemplo.com",
    pedidoNumero: "NS-0987",
    puntaje: 4,
    texto: "Los colores son hermosos.\nTardó un poco en llegar, pero valió la pena.",
    creadaEn: new Date("2026-12-10T09:05:00-03:00"),
  },
];

export function ModeracionDePrueba({ vacia }: { vacia: boolean }) {
  const r = async () => (
    await esperar(),
    falla()
      ? { ok: false as const, error: "no_existe" as const, mensaje: "Esa reseña ya no está." }
      : { ok: true as const }
  );
  return (
    <ModeracionResenas resenas={vacia ? [] : pendientes} acciones={{ aprobar: r, rechazar: r }} />
  );
}
