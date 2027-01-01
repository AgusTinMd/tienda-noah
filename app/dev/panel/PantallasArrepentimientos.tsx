"use client";

import {
  DetalleArrepentimiento,
  type GuardarArrepentimiento,
} from "@/app/panel/arrepentimientos/[id]/DetalleArrepentimiento";
import { arrepentimientosDePrueba } from "./arrepentimientos";

/** Guardar simulado: agrega el evento al historial. Una nota que empieza con "error" falla. */
const guardar: GuardarArrepentimiento = async (id, estado, nota) => {
  await new Promise((r) => setTimeout(r, 400));
  if (nota.startsWith("error"))
    return {
      ok: false,
      error: "nota_invalida",
      mensaje: "La nota puede tener hasta 2000 caracteres.",
    };
  const s = arrepentimientosDePrueba.find((x) => x.id === id)!;
  const evento = {
    id: `ev-${s.historial.length + 1}`,
    de: s.estado,
    a: estado,
    nota: nota || null,
    autor: "noah@tienda.test",
    en: new Date(),
  };
  Object.assign(s, {
    estado,
    nota: nota || null,
    actualizadaEn: evento.en,
    historial: [...s.historial, evento],
  });
  return { ok: true, solicitud: { ...s } };
};

export function ArrepentimientoDePrueba({ id }: { id: string }) {
  const s = arrepentimientosDePrueba.find((x) => x.id === id) ?? arrepentimientosDePrueba[0];
  return <DetalleArrepentimiento key={s.id} solicitud={s} guardar={guardar} />;
}
