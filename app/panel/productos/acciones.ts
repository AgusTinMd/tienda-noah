import {
  archivarProducto,
  borrarCategoriaPanel,
  borrarProducto,
  confirmarArchivoDigital,
  confirmarFotoProducto,
  crearCategoriaPanel,
  crearProductoPanel,
  editarCategoriaPanel,
  editarProductoPanel,
  ocultarProducto,
  ordenarCategorias,
  ordenarFotos,
  prepararArchivoDigital,
  prepararFotoProducto,
  publicarProducto,
  quitarArchivoDigital,
  quitarFoto,
  restaurarProducto,
  verProductoPanel,
} from "@/app/acciones/panel/catalogo";
import type { AccionesCategorias, AccionesProducto } from "./tipos";

// Las acciones de servidor que las páginas les pasan a las pantallas (se pueden pasar como props).

export const accionesProducto: AccionesProducto = {
  crear: crearProductoPanel,
  editar: editarProductoPanel,
  publicar: publicarProducto,
  ocultar: ocultarProducto,
  archivar: archivarProducto,
  restaurar: restaurarProducto,
  borrar: borrarProducto,
  prepararFoto: prepararFotoProducto,
  confirmarFoto: confirmarFotoProducto,
  ordenarFotos,
  quitarFoto,
  prepararArchivo: prepararArchivoDigital,
  confirmarArchivo: confirmarArchivoDigital,
  quitarArchivo: quitarArchivoDigital,
  ver: verProductoPanel,
};

export const accionesCategorias: AccionesCategorias = {
  crear: crearCategoriaPanel,
  editar: editarCategoriaPanel,
  borrar: borrarCategoriaPanel,
  ordenar: ordenarCategorias,
};
