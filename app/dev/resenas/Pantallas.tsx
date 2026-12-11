"use client";

import { MiResena } from "@/app/(tienda)/_resenas/MiResena";
import { ModeracionResenas } from "@/app/panel/resenas/ModeracionResenas";
import type {
  EstadoResena,
  MiResena as DatosMiResena,
  ResenaPanel,
  ResultadoDejarResena,
  ResultadoModerarResena,
} from "@/componentes/resenas";

// Acciones simuladas de reseñas. Con ?falla responden con un error.

const esperar = () => new Promise((r) => setTimeout(r, 400));
const falla = () => location.search.includes("falla");

async function dejar(d: {
  puntaje: number;
  texto: string;
  nombre: string;
}): Promise<ResultadoDejarResena> {
  await esperar();
  if (falla()) {
    return {
      ok: false,
      error: "nombre_invalido",
      campo: "nombre",
      mensaje: "Poné el nombre que querés que se vea (hasta 60 caracteres).",
    };
  }
  return {
    ok: true,
    resena: { ...d, estado: "pendiente", motivoRechazo: null },
  };
}

/** Las variantes de "Tu reseña" en la ficha. */
const casos: Record<string, DatosMiResena> = {
  puede: { puedeResenar: true, resena: null },
  pendiente: {
    puedeResenar: true,
    resena: {
      puntaje: 4,
      texto: "Muy lindo.",
      nombre: "Cami",
      estado: "pendiente",
      motivoRechazo: null,
    },
  },
  aprobada: {
    puedeResenar: true,
    resena: {
      puntaje: 5,
      texto: "Llegó súper bien cuidado y es más lindo en persona.",
      nombre: "Cami",
      estado: "aprobada",
      motivoRechazo: null,
    },
  },
  rechazada: {
    puedeResenar: true,
    resena: {
      puntaje: 2,
      texto: "Mirá mi tienda en otro lado.",
      nombre: "Cami",
      estado: "rechazada",
      motivoRechazo: "Tiene publicidad de otra tienda.",
    },
  },
};

export function MiResenaDePrueba({ caso }: { caso: string }) {
  return (
    <MiResena
      key={caso}
      productoId="p1"
      inicial={casos[caso] ?? casos.puede}
      nombreCuenta="Camila Ruiz"
      dejar={dejar}
    />
  );
}

const base = {
  productoId: "p1",
  usuarioId: "u1",
  pedidoId: "pe1",
  moderadoEn: null,
  motivoRechazo: null,
};

const resenas: ResenaPanel[] = [
  {
    ...base,
    id: "r1",
    producto: { id: "p1", nombre: "Print café", slug: "print-cafe" },
    nombre: "Cami",
    email: "cami@ejemplo.com",
    puntaje: 5,
    texto: "Llegó súper bien cuidado y es más lindo en persona.",
    estado: "pendiente",
    creadoEn: new Date("2026-12-09T18:20:00-03:00"),
  },
  {
    ...base,
    id: "r2",
    producto: { id: "p2", nombre: "Gato naranja", slug: "gato-naranja" },
    nombre: "Lu",
    email: "lu@ejemplo.com",
    puntaje: 4,
    texto: "",
    estado: "pendiente",
    creadoEn: new Date("2026-12-10T09:05:00-03:00"),
  },
  {
    ...base,
    id: "r3",
    producto: { id: "p3", nombre: "Llavero luna", slug: "llavero-luna" },
    nombre: "Martina",
    email: "martina@ejemplo.com",
    puntaje: 5,
    texto: "Lo regalé y fue un éxito.",
    estado: "aprobada",
    creadoEn: new Date("2026-11-11T12:00:00-03:00"),
  },
  {
    ...base,
    id: "r4",
    producto: { id: "p2", nombre: "Gato naranja", slug: "gato-naranja" },
    nombre: "Pepe",
    email: "pepe@ejemplo.com",
    puntaje: 1,
    texto: "Mirá mi tienda en otro lado.",
    estado: "rechazada",
    motivoRechazo: "Tiene publicidad de otra tienda.",
    creadoEn: new Date("2026-11-02T12:00:00-03:00"),
  },
];

export function ModeracionDePrueba({ estado }: { estado: EstadoResena }) {
  const responder =
    (nuevo: EstadoResena) =>
    async (id: string): Promise<ResultadoModerarResena> => {
      await esperar();
      if (falla()) return { ok: false, error: "no_existe", mensaje: "No encontramos esa reseña." };
      const r = resenas.find((x) => x.id === id)!;
      return { ok: true, resena: { ...r, estado: nuevo } };
    };
  return (
    <ModeracionResenas
      key={estado}
      estado={estado}
      resenas={resenas.filter((r) => r.estado === estado)}
      acciones={{ aprobar: responder("aprobada"), rechazar: responder("rechazada") }}
    />
  );
}
