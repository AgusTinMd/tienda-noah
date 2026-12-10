"use client";

import { FormularioEdicion } from "@/app/panel/mail-club/FormularioEdicion";
import type { AccionesMailClub, EdicionPanel } from "@/app/panel/mail-club/tipos";

// Acciones simuladas del mail club. Con ?falla, todas responden con un error.

const esperar = () => new Promise((r) => setTimeout(r, 400));
const falla = () => location.search.includes("falla");

const acciones: AccionesMailClub = {
  crear: async (d) => {
    await esperar();
    return falla()
      ? { ok: false, mensaje: "Ya hay una edición de ese mes.", campo: "mes" }
      : { ok: true, edicion: { ...d, id: "nueva", banner: null, vendidas: 0 } };
  },
  editar: async (id, d) => {
    await esperar();
    return falla()
      ? { ok: false, mensaje: "Error de prueba: no se guardó nada." }
      : { ok: true, edicion: { ...d, id, banner: null, vendidas: 0 } };
  },
  subirBanner: async (archivo) => {
    await esperar();
    return falla()
      ? { ok: false, mensaje: "La imagen puede pesar hasta 5 MB." }
      : { ok: true, ruta: `prueba/${archivo.name}`, url: URL.createObjectURL(archivo) };
  },
};

export function EdicionDePrueba({
  edicion,
  ahora,
  diaCorte,
}: {
  edicion: EdicionPanel | null;
  ahora: Date;
  diaCorte: number;
}) {
  return (
    <FormularioEdicion edicion={edicion} acciones={acciones} ahora={ahora} diaCorte={diaCorte} />
  );
}
