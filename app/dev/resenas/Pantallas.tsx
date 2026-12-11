"use client";

import { ResenasDePedido } from "@/app/(tienda)/_resenas/ResenasDePedido";
import { ModeracionResenas } from "@/app/panel/resenas/ModeracionResenas";
import type {
  EstadoResena,
  ResenaPanel,
  ResultadoDejarResena,
  ResultadoModerar,
} from "@/componentes/resenas";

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
        mensaje: "Revisá el texto: tiene que tener entre 10 y 1000 caracteres.",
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

const resenas: ResenaPanel[] = [
  {
    id: "r1",
    producto: { nombre: "Print café", slug: "print-cafe" },
    autor: "Cami",
    email: "cami@ejemplo.com",
    pedidoNumero: "NS-1043",
    puntaje: 5,
    texto: "Llegó súper bien cuidado y es más lindo en persona.",
    creadaEn: new Date("2026-12-09T18:20:00-03:00"),
    estado: "pendiente",
    motivoRechazo: null,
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
    estado: "pendiente",
    motivoRechazo: null,
  },
  {
    id: "r3",
    producto: { nombre: "Llavero luna", slug: "llavero-luna" },
    autor: "Martina",
    email: "martina@ejemplo.com",
    pedidoNumero: "NS-0950",
    puntaje: 5,
    texto: "Lo regalé y fue un éxito.",
    creadaEn: new Date("2026-11-11T12:00:00-03:00"),
    estado: "aprobada",
    motivoRechazo: null,
  },
  {
    id: "r4",
    producto: { nombre: "Gato naranja", slug: "gato-naranja" },
    autor: "Pepe",
    email: "pepe@ejemplo.com",
    pedidoNumero: "NS-0931",
    puntaje: 1,
    texto: "Mirá mi tienda en otro lado.",
    creadaEn: new Date("2026-11-02T12:00:00-03:00"),
    estado: "rechazada",
    motivoRechazo: "Tiene publicidad de otra tienda.",
  },
];

export function ModeracionDePrueba({ estado }: { estado: EstadoResena }) {
  const responder = async (): Promise<ResultadoModerar> => (
    await esperar(),
    falla()
      ? { ok: false, error: "no_existe", mensaje: "No encontramos esa reseña." }
      : { ok: true }
  );
  return (
    <ModeracionResenas
      key={estado}
      estado={estado}
      resenas={resenas.filter((r) => r.estado === estado)}
      acciones={{ aprobar: responder, rechazar: responder }}
    />
  );
}
