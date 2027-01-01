"use client";

import { FormularioZona } from "@/app/panel/zonas/FormularioZona";
import { ListaZonas } from "@/app/panel/zonas/ListaZonas";
import type { AccionesZonas, ZonaPanel } from "@/app/panel/zonas/tipos";
import { provinciasSinZona } from "@/app/panel/zonas/vista";

// Zonas de ejemplo y acciones simuladas. Con ?falla, todas responden con un error.

export const zonasDePrueba: ZonaPanel[] = [
  {
    id: "tuc",
    nombre: "Tucumán",
    provincias: ["Tucumán"],
    codigosPostales: [],
    tarifas: [
      { empresa: "andreani", precio: 190000, plazoEstimado: "2 a 4 días" },
      { empresa: "correo_argentino", precio: 150000, plazoEstimado: "5 a 9 días" },
    ],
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
    tarifas: [
      { empresa: "andreani", precio: 270000, plazoEstimado: "3 a 6 días" },
      { empresa: "correo_argentino", precio: 230000, plazoEstimado: "5 a 9 días" },
    ],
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
    tarifas: [{ empresa: "andreani", precio: 340000, plazoEstimado: "4 a 7 días" }],
    activa: true,
    orden: 2,
  },
  {
    id: "sur",
    nombre: "Sur",
    provincias: ["Chubut", "Neuquén", "Río Negro", "Santa Cruz", "Tierra del Fuego"],
    codigosPostales: [],
    tarifas: [{ empresa: "andreani", precio: 460000, plazoEstimado: "6 a 10 días" }],
    activa: false,
    orden: 3,
  },
];

const esperar = () => new Promise((r) => setTimeout(r, 400));
const falla = () => location.search.includes("falla");
const error = {
  ok: false as const,
  error: "lista_invalida" as const,
  mensaje: "Error de prueba: no se guardó nada.",
};
const zona = (id: string) => zonasDePrueba.find((x) => x.id === id)!;

// Con ?falla: guardar choca por un código postal, borrar avisa que la zona tiene pedidos y el
// resto da un error genérico.
const acciones: AccionesZonas = {
  crear: async (d) => {
    await esperar();
    return falla()
      ? { ok: false, error: "falta_nombre", mensaje: "Escribí el nombre de la zona." }
      : { ok: true, zona: { ...d, activa: d.activa ?? true, id: "nueva", orden: 9 } };
  },
  editar: async (id, d) => {
    await esperar();
    return falla()
      ? {
          ok: false,
          error: "codigo_en_otra_zona",
          mensaje: "El código 9410 ya está en la zona Centro. Sacalo de una de las dos.",
          conflicto: { codigo: "9410", zona: "Centro" },
        }
      : { ok: true, zona: { ...zona(id), ...d } };
  },
  activar: async (id) => (
    await esperar(),
    falla() ? error : { ok: true, zona: { ...zona(id), activa: true } }
  ),
  pausar: async (id) => (await esperar(), { ok: true, zona: { ...zona(id), activa: false } }),
  ordenar: async () => (await esperar(), falla() ? error : { ok: true }),
  borrar: async () => {
    await esperar();
    return falla()
      ? {
          ok: false,
          error: "tiene_pedidos",
          mensaje: "Esta zona ya se usó en pedidos, así que no se puede borrar. Podés pausarla.",
        }
      : { ok: true };
  },
};

export function ZonasDePrueba({ vacia }: { vacia: boolean }) {
  return (
    <ListaZonas
      zonas={vacia ? [] : zonasDePrueba}
      provinciasSinZona={provinciasSinZona(vacia ? [] : zonasDePrueba)}
      acciones={acciones}
    />
  );
}

export function ZonaDePrueba({ nueva }: { nueva: boolean }) {
  return <FormularioZona zona={nueva ? null : zonasDePrueba[1]} acciones={acciones} />;
}
