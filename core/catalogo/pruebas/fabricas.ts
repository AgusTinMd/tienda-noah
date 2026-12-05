import type { Categoria, Producto } from "../tipos";

let contador = 0;

export function categoriaDePrueba(datos: Partial<Categoria> = {}): Categoria {
  contador += 1;
  return {
    id: `cat-${contador}`,
    nombre: `Categoría ${contador}`,
    slug: `categoria-${contador}`,
    orden: 0,
    visible: true,
    ...datos,
  };
}

export function productoDePrueba(datos: Partial<Producto> = {}): Producto {
  contador += 1;
  return {
    id: `prod-${contador}`,
    slug: `producto-${contador}`,
    nombre: `Producto ${contador}`,
    descripcion: "",
    categoria: null,
    imagenes: [],
    visible: true,
    destacado: false,
    orden: 0,
    tipo: "normal",
    formatoFisico: null,
    formatoDigital: null,
    edicionMailClub: null,
    creadoEn: new Date("2026-12-01T12:00:00Z"),
    ...datos,
  };
}
