"use client";

import { Categorias } from "@/app/panel/productos/Categorias";
import { FormularioProducto } from "@/app/panel/productos/FormularioProducto";
import { OrdenProductos } from "@/app/panel/productos/OrdenProductos";
import type {
  AccionesProducto,
  CategoriaPanel,
  FilaProductoPanel,
  ProductoPanel,
} from "@/app/panel/productos/tipos";

// Acciones simuladas: esperan un poco y cambian el producto en memoria. Con ?falla, todas
// responden con un error. Las subidas no salen del navegador (no hay URL firmada).

const esperar = () => new Promise((r) => setTimeout(r, 400));
const falla = () => typeof location !== "undefined" && location.search.includes("falla");
const error = {
  ok: false as const,
  error: "no_autorizado" as const,
  mensaje: "Error de prueba: no se guardó nada.",
};

async function responder<T extends object>(datos: T) {
  await esperar();
  return falla() ? error : { ok: true as const, ...datos };
}

let n = 0;

function accionesDePrueba(inicial: ProductoPanel | null): AccionesProducto {
  let p: ProductoPanel = inicial ?? {
    id: "nuevo",
    slug: "nuevo",
    nombre: "",
    descripcion: "",
    categoriaId: null,
    visible: true,
    destacado: false,
    estado: "publicado",
    archivadoEn: null,
    fotos: [],
    maximoFotos: 10,
    fisico: null,
    digital: null,
    enPedidos: 0,
    sePuedeBorrar: true,
    sePuedeQuitarDigital: true,
  };
  const listo = (cambios: Partial<ProductoPanel>) => {
    p = { ...p, ...cambios };
    p.fotos = p.fotos.map((f, i) => ({ ...f, orden: i, portada: i === 0 }));
    return responder({ producto: p });
  };
  const preparar = async () => {
    const ruta = `prueba/${++n}`;
    return responder({
      ruta,
      urlSubida: "data:,",
      limites: { tiposPermitidos: [] as string[], tamanioMaximoBytes: 50 * 1024 * 1024 },
    });
  };
  return {
    crear: (d) =>
      listo({
        ...d,
        id: "cafe",
        slug: "nuevo",
        fisico: d.fisico ?? null,
        digital: d.digital ? { precio: d.digital.precio, archivos: [] } : null,
      }),
    editar: (_id, c) =>
      listo({
        ...c,
        fisico: c.fisico === undefined ? p.fisico : c.fisico,
        digital:
          c.digital === undefined
            ? p.digital
            : c.digital && { precio: c.digital.precio, archivos: p.digital?.archivos ?? [] },
      }),
    publicar: () => listo({ visible: true, estado: "publicado" }),
    ocultar: () => listo({ visible: false, estado: "oculto" }),
    archivar: () => listo({ visible: false, estado: "archivado", archivadoEn: new Date() }),
    restaurar: () => listo({ estado: "oculto", archivadoEn: null }),
    borrar: () => responder({}),
    // No manda el archivo a ningún lado.
    enviarArchivo: async () => true,
    prepararFoto: preparar,
    confirmarFoto: (_id, ruta) =>
      listo({
        fotos: [
          ...p.fotos,
          { id: ruta, url: "/emails/gato-naranja.png", alt: "", orden: 0, portada: false },
        ],
      }),
    ordenarFotos: (_id, ids) =>
      listo({ fotos: ids.map((id) => p.fotos.find((f) => f.id === id)!) }),
    quitarFoto: (_id, fotoId) => listo({ fotos: p.fotos.filter((f) => f.id !== fotoId) }),
    prepararArchivo: preparar,
    confirmarArchivo: (_id, ruta, nombre) =>
      listo({
        digital: p.digital && {
          ...p.digital,
          archivos: [
            ...p.digital.archivos,
            { id: ruta, nombre, tamanioBytes: 1_200_000, enPedidos: 0, sePuedeQuitar: true },
          ],
        },
      }),
    quitarArchivo: (_id, archivoId) =>
      listo({
        digital: p.digital && {
          ...p.digital,
          archivos: p.digital.archivos.filter((a) => a.id !== archivoId),
        },
      }),
  };
}

export function FormularioDePrueba({
  producto,
  categorias,
}: {
  producto: ProductoPanel | null;
  categorias: CategoriaPanel[];
}) {
  return (
    <FormularioProducto
      producto={producto}
      categorias={categorias}
      acciones={accionesDePrueba(producto)}
    />
  );
}

export function OrdenDePrueba({ productos }: { productos: FilaProductoPanel[] }) {
  return (
    <OrdenProductos
      productos={productos.filter((p) => p.estado !== "archivado")}
      guardar={() => responder({})}
    />
  );
}

export function CategoriasDePrueba({ categorias }: { categorias: CategoriaPanel[] }) {
  return (
    <Categorias
      categorias={categorias}
      acciones={{
        crear: ({ nombre }) =>
          responder({
            categoria: {
              id: `nueva-${++n}`,
              nombre,
              slug: `nueva-${n}`,
              orden: 99,
              visible: true,
              productos: 0,
            },
          }),
        editar: (id, cambios) =>
          responder({ categoria: { ...categorias.find((c) => c.id === id)!, ...cambios } }),
        borrar: () => responder({}),
        ordenar: () => responder({}),
      }}
    />
  );
}
