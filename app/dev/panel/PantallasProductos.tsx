"use client";

import { Categorias } from "@/app/panel/productos/Categorias";
import { FormularioProducto } from "@/app/panel/productos/FormularioProducto";
import { OrdenProductos } from "@/app/panel/productos/OrdenProductos";
import type {
  ArchivoProducto,
  CategoriaPanel,
  FilaProductoPanel,
  FotoProducto,
  ProductoEditable,
  ResultadoPanel,
} from "@/app/panel/productos/tipos";

// Simula las acciones: espera un poco y responde bien. Con ?falla, todas responden con error.

const esperar = () => new Promise((r) => setTimeout(r, 500));
const falla = () => typeof location !== "undefined" && location.search.includes("falla");
const respuesta = async <T extends object>(datos: T): Promise<ResultadoPanel<T>> => {
  await esperar();
  return falla()
    ? { ok: false, mensaje: "Error de prueba: no se guardó nada." }
    : { ok: true, ...datos };
};

let n = 0;
const subirFoto = async (archivo: File) =>
  respuesta({
    archivo: {
      ruta: `prueba/${++n}-${archivo.name}`,
      url: URL.createObjectURL(archivo),
      alt: "",
    } as FotoProducto,
  });
const subirArchivo = async (archivo: File) =>
  respuesta({
    archivo: {
      id: null,
      nombre: archivo.name,
      ruta: `prueba/${++n}`,
      tamanioBytes: archivo.size,
    } as ArchivoProducto,
  });

export function FormularioDePrueba({
  producto,
  categorias,
}: {
  producto: ProductoEditable | null;
  categorias: CategoriaPanel[];
}) {
  return (
    <FormularioProducto
      producto={producto}
      categorias={categorias}
      guardar={() => respuesta({ id: producto?.id ?? "nuevo" })}
      borrar={() => respuesta({})}
      subirFoto={subirFoto}
      subirArchivo={subirArchivo}
    />
  );
}

export function OrdenDePrueba({ productos }: { productos: FilaProductoPanel[] }) {
  return <OrdenProductos productos={productos} guardar={() => respuesta({})} />;
}

export function CategoriasDePrueba({ categorias }: { categorias: CategoriaPanel[] }) {
  return (
    <Categorias
      categorias={categorias}
      acciones={{
        crear: (nombre) =>
          respuesta({ categoria: { id: `nueva-${++n}`, nombre, visible: true, productos: 0 } }),
        renombrar: () => respuesta({}),
        cambiarVisible: () => respuesta({}),
        ordenar: () => respuesta({}),
        borrar: () => respuesta({}),
      }}
    />
  );
}
