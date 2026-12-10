import type { CategoriaPanel, FilaProductoPanel, ProductoPanel } from "@/app/panel/productos/tipos";

// Productos de ejemplo para la vista previa del panel. No salen de la base.

const $ = (pesos: number) => pesos * 100;
const foto = (gato: string) => `/emails/gato-${gato}.png`;

export const categoriasDePrueba: CategoriaPanel[] = [
  { id: "stickers", nombre: "Stickers", slug: "stickers", orden: 0, visible: true, productos: 3 },
  { id: "prints", nombre: "Prints", slug: "prints", orden: 1, visible: true, productos: 2 },
  { id: "pins", nombre: "Pins", slug: "pins", orden: 2, visible: true, productos: 1 },
  { id: "llaveros", nombre: "Llaveros", slug: "llaveros", orden: 3, visible: false, productos: 0 },
];

const cat = (id: string) => {
  const c = categoriasDePrueba.find((x) => x.id === id)!;
  return { id: c.id, nombre: c.nombre };
};

const fila = (f: Partial<FilaProductoPanel> & Pick<FilaProductoPanel, "id" | "nombre">) =>
  ({
    slug: f.id,
    categoria: null,
    portada: null,
    precioFisico: null,
    precioDigital: null,
    stock: null,
    stockBajo: false,
    digitalSinArchivos: false,
    estado: "publicado",
    destacado: false,
    ...f,
  }) satisfies FilaProductoPanel;

export const productosDePrueba: FilaProductoPanel[] = [
  fila({
    id: "cafe",
    nombre: "Print café",
    portada: foto("naranja"),
    categoria: cat("prints"),
    destacado: true,
    precioFisico: $(6500),
    stock: 2,
    stockBajo: true,
    precioDigital: $(2500),
  }),
  fila({
    id: "gris",
    nombre: "Sticker gato gris",
    portada: foto("gris"),
    categoria: cat("stickers"),
    precioFisico: $(1800),
    stock: 0,
    stockBajo: true,
  }),
  fila({
    id: "corona",
    nombre: "Sticker gato con corona",
    portada: foto("negro"),
    categoria: cat("stickers"),
    precioFisico: $(1800),
    stock: 14,
  }),
  fila({
    id: "chicas",
    nombre: "Print chicas en el parque",
    categoria: cat("prints"),
    estado: "oculto",
    precioFisico: $(6500),
    stock: 6,
    precioDigital: $(2500),
    digitalSinArchivos: true,
  }),
  fila({
    id: "amigas",
    nombre: "Fondo de pantalla amigas",
    portada: foto("gris"),
    precioDigital: $(2500),
  }),
  fila({
    id: "viejo",
    nombre: "Sticker de la feria 2025",
    portada: foto("negro"),
    categoria: cat("stickers"),
    estado: "archivado",
    precioFisico: $(1500),
    stock: 0,
    stockBajo: true,
  }),
];

export const productoDePrueba: ProductoPanel = {
  id: "cafe",
  slug: "print-cafe",
  nombre: "Print café",
  descripcion: "Print A5 en papel ilustración de 300 g. Un café con amigas en una tarde de lluvia.",
  categoriaId: "prints",
  visible: true,
  destacado: true,
  estado: "publicado",
  archivadoEn: null,
  fotos: ["naranja", "gris", "negro"].map((g, i) => ({
    id: `f${i}`,
    url: foto(g),
    alt: "",
    orden: i,
    portada: i === 0,
  })),
  maximoFotos: 10,
  fisico: { precio: $(6500), stock: 2 },
  digital: {
    precio: $(2500),
    archivos: [
      {
        id: "a1",
        nombre: "print-cafe.png",
        tamanioBytes: 4_404_019,
        enPedidos: 3,
        sePuedeQuitar: false,
      },
      {
        id: "a2",
        nombre: "print-cafe-fondo.png",
        tamanioBytes: 3_984_588,
        enPedidos: 0,
        sePuedeQuitar: true,
      },
    ],
  },
  enPedidos: 3,
  sePuedeBorrar: false,
  sePuedeQuitarDigital: false,
};
