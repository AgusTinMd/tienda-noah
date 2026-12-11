"use client";

import { FormularioEdicion } from "@/app/panel/mail-club/FormularioEdicion";
import type { AccionesMailClub, EdicionPanel } from "@/app/panel/mail-club/tipos";
import { edicionesDePrueba, mesesDePrueba } from "./mail-club";

// Acciones simuladas del mail club. Con ?falla, guardar responde que el mes ya tiene edición y
// confirmar un archivo responde que no es de un tipo válido.

const esperar = () => new Promise((r) => setTimeout(r, 400));
const falla = () => location.search.includes("falla");
const buscar = (id: string) => edicionesDePrueba.find((e) => e.id === id) ?? edicionesDePrueba[0];

// Los archivos subidos en la vista previa quedan en memoria mientras dure la página.
const archivosDe = new Map<string, EdicionPanel["archivos"]>();
const conArchivos = (id: string, archivos: EdicionPanel["archivos"]) => {
  archivosDe.set(id, archivos);
  return { ...buscar(id), archivos, archivosDigitales: archivos.length };
};
const archivosActuales = (id: string) => archivosDe.get(id) ?? buscar(id).archivos;

const acciones: AccionesMailClub = {
  crear: async (d) => {
    await esperar();
    return falla()
      ? { ok: false, error: "mes_repetido", mensaje: "Ya hay una edición para ese mes." }
      : { ok: true, edicion: { ...edicionesDePrueba[0], ...d, id: "nueva", publicada: false } };
  },
  editar: async (id, d) => {
    await esperar();
    return falla()
      ? { ok: false, error: "mes_repetido", mensaje: "Ya hay una edición para ese mes." }
      : {
          ok: true,
          edicion: {
            ...conArchivos(id, d.precioDigital === null ? [] : archivosActuales(id)),
            ...d,
          },
        };
  },
  prepararBanner: async () => {
    await esperar();
    return {
      ok: true,
      ruta: "prueba/banner.png",
      urlSubida: "about:blank",
      url: "/emails/gato-naranja.png",
      limites: {
        tiposPermitidos: ["image/jpeg", "image/png", "image/webp"],
        tamanioMaximoBytes: 5 * 1024 * 1024,
      },
    };
  },
  prepararArchivo: async (id, nombre) => {
    await esperar();
    return {
      ok: true,
      ruta: `digitales/${id}/${Date.now()}-${nombre}`,
      urlSubida: "about:blank",
      limites: {
        tiposPermitidos: [
          "image/png",
          "image/jpeg",
          "image/webp",
          "application/pdf",
          "application/zip",
        ],
        tamanioMaximoBytes: 50 * 1024 * 1024,
      },
    };
  },
  confirmarArchivo: async (id, ruta, nombre) => {
    await esperar();
    if (falla()) {
      return {
        ok: false,
        error: "tipo_invalido",
        campo: "archivo",
        mensaje: "El archivo tiene que ser PDF, ZIP, PNG, JPG o WebP.",
      };
    }
    const archivo = { id: ruta, nombre, ruta, tamanioBytes: 1_800_000, enPedidos: 0 };
    return { ok: true, edicion: conArchivos(id, [...archivosActuales(id), archivo]) };
  },
  quitarArchivo: async (id, archivoId) => {
    await esperar();
    const archivos = archivosActuales(id);
    if (archivos.find((a) => a.id === archivoId)?.enPedidos) {
      return {
        ok: false,
        error: "archivo_en_pedidos",
        campo: "archivo",
        mensaje: "Alguien ya lo compró: no se puede quitar. Podés sumar otro archivo.",
      };
    }
    return {
      ok: true,
      edicion: conArchivos(
        id,
        archivos.filter((a) => a.id !== archivoId),
      ),
    };
  },
  // La subida de prueba no sale del navegador.
  enviarArchivo: async () => true,
  publicar: async (id) => (
    await esperar(),
    { ok: true, edicion: { ...buscar(id), publicada: true, estado: "publicada" } }
  ),
  despublicar: async (id) => (
    await esperar(),
    { ok: true, edicion: { ...buscar(id), publicada: false, estado: "oculta" } }
  ),
};

export function EdicionDePrueba({ edicion }: { edicion: EdicionPanel | null }) {
  return <FormularioEdicion edicion={edicion} acciones={acciones} meses={mesesDePrueba} />;
}
