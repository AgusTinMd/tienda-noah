"use client";

import { FormularioEdicion } from "@/app/panel/mail-club/FormularioEdicion";
import type { AccionesMailClub, EdicionPanel } from "@/app/panel/mail-club/tipos";
import { edicionesDePrueba, mesesDePrueba } from "./mail-club";

// Acciones simuladas del mail club. Con ?falla, guardar responde que el mes ya tiene edición.

const esperar = () => new Promise((r) => setTimeout(r, 400));
const falla = () => location.search.includes("falla");
const buscar = (id: string) => edicionesDePrueba.find((e) => e.id === id) ?? edicionesDePrueba[0];

const acciones: AccionesMailClub = {
  crear: async (d) => {
    await esperar();
    return falla()
      ? { ok: false, error: "mes_repetido", mensaje: "Ya hay una edición para ese mes." }
      : { ok: true, edicion: { ...edicionesDePrueba[0], ...d, id: "nueva", activa: false } };
  },
  editar: async (id, d) => {
    await esperar();
    return falla()
      ? { ok: false, error: "mes_repetido", mensaje: "Ya hay una edición para ese mes." }
      : { ok: true, edicion: { ...buscar(id), ...d } };
  },
  publicar: async (id) => (
    await esperar(),
    { ok: true, edicion: { ...buscar(id), activa: true, estado: "publicada" } }
  ),
  despublicar: async (id) => (
    await esperar(),
    { ok: true, edicion: { ...buscar(id), activa: false, estado: "oculta" } }
  ),
};

export function EdicionDePrueba({ edicion }: { edicion: EdicionPanel | null }) {
  return <FormularioEdicion edicion={edicion} acciones={acciones} meses={mesesDePrueba} />;
}
