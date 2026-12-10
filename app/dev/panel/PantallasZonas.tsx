"use client";

import { FormularioZona } from "@/app/panel/zonas/FormularioZona";
import { ListaZonas } from "@/app/panel/zonas/ListaZonas";
import type { AccionesZonas, ZonaPanel } from "@/app/panel/zonas/tipos";

// Zonas de ejemplo y acciones simuladas. Con ?falla, todas responden con un error.

export const zonasDePrueba: ZonaPanel[] = [
  {
    id: "tuc",
    nombre: "Tucumán",
    provincias: ["Tucumán"],
    codigosPostales: [],
    precio: 190000,
    plazoEstimado: "2 a 4 días",
    activa: true,
    orden: 0,
  },
  {
    id: "norte",
    nombre: "Norte",
    provincias: [
      "Catamarca",
      "Chaco",
      "Formosa",
      "Jujuy",
      "La Rioja",
      "Salta",
      "Santiago del Estero",
    ],
    codigosPostales: [],
    precio: 270000,
    plazoEstimado: "3 a 6 días",
    activa: true,
    orden: 1,
  },
  {
    id: "centro",
    nombre: "Centro",
    provincias: [
      "Ciudad Autónoma de Buenos Aires",
      "Buenos Aires",
      "Córdoba",
      "Entre Ríos",
      "La Pampa",
      "Mendoza",
      "San Juan",
      "San Luis",
      "Santa Fe",
    ],
    codigosPostales: ["9410"],
    precio: 340000,
    plazoEstimado: "4 a 7 días",
    activa: true,
    orden: 2,
  },
  {
    id: "sur",
    nombre: "Sur",
    provincias: ["Chubut", "Neuquén", "Río Negro", "Santa Cruz", "Tierra del Fuego"],
    codigosPostales: [],
    precio: 460000,
    plazoEstimado: "6 a 10 días",
    activa: false,
    orden: 3,
  },
];

const esperar = () => new Promise((r) => setTimeout(r, 400));
const falla = () => location.search.includes("falla");
const error = { ok: false as const, mensaje: "Error de prueba: no se guardó nada." };

const acciones: AccionesZonas = {
  crear: async (d) => (
    await esperar(),
    falla() ? { ...error, campo: "nombre" } : { ok: true, zona: { ...d, id: "nueva", orden: 9 } }
  ),
  editar: async (id, d) => (
    await esperar(),
    falla() ? { ...error, campo: "nombre" } : { ok: true, zona: { ...d, id, orden: 0 } }
  ),
  cambiarActiva: async (id, activa) => {
    await esperar();
    const z = zonasDePrueba.find((x) => x.id === id)!;
    return falla() ? error : { ok: true, zona: { ...z, activa } };
  },
  ordenar: async () => (await esperar(), falla() ? error : { ok: true }),
  borrar: async () => (await esperar(), falla() ? error : { ok: true }),
};

export function ZonasDePrueba({ vacia }: { vacia: boolean }) {
  return <ListaZonas zonas={vacia ? [] : zonasDePrueba} acciones={acciones} />;
}

export function ZonaDePrueba({ nueva }: { nueva: boolean }) {
  return <FormularioZona zona={nueva ? null : zonasDePrueba[1]} acciones={acciones} />;
}
