import type {
  CategoriaPanel,
  FilaProductoPanel,
  ProductoEditable,
} from "@/app/panel/productos/tipos";

// Productos de ejemplo para la vista previa del panel. No salen de la base.

const $ = (pesos: number) => pesos * 100;
const foto = (gato: string) => `/emails/gato-${gato}.png`;

export const categoriasDePrueba: CategoriaPanel[] = [
  { id: "stickers", nombre: "Stickers", visible: true, productos: 3 },
  { id: "prints", nombre: "Prints", visible: true, productos: 2 },
  { id: "pins", nombre: "Pins", visible: true, productos: 1 },
  { id: "llaveros", nombre: "Llaveros", visible: false, productos: 0 },
];

const cat = (id: string) => {
  const c = categoriasDePrueba.find((x) => x.id === id)!;
  return { id: c.id, nombre: c.nombre };
};

export const productosDePrueba: FilaProductoPanel[] = [
  {
    id: "cafe",
    nombre: "Print café",
    slug: "print-cafe",
    portada: foto("naranja"),
    categoria: cat("prints"),
    visible: true,
    destacado: true,
    fisico: { precio: $(6500), stock: 2 },
    digital: { precio: $(2500), archivos: 2 },
  },
  {
    id: "gris",
    nombre: "Sticker gato gris",
    slug: "sticker-gato-gris",
    portada: foto("gris"),
    categoria: cat("stickers"),
    visible: true,
    destacado: false,
    fisico: { precio: $(1800), stock: 0 },
    digital: null,
  },
  {
    id: "corona",
    nombre: "Sticker gato con corona",
    slug: "sticker-gato-con-corona",
    portada: foto("negro"),
    categoria: cat("stickers"),
    visible: true,
    destacado: false,
    fisico: { precio: $(1800), stock: 14 },
    digital: null,
  },
  {
    id: "chicas",
    nombre: "Print chicas en el parque",
    slug: "print-chicas",
    portada: null,
    categoria: cat("prints"),
    visible: false,
    destacado: false,
    fisico: { precio: $(6500), stock: 6 },
    digital: { precio: $(2500), archivos: 0 },
  },
  {
    id: "amigas",
    nombre: "Fondo de pantalla amigas",
    slug: "fondo-amigas",
    portada: foto("gris"),
    categoria: null,
    visible: true,
    destacado: false,
    fisico: null,
    digital: { precio: $(2500), archivos: 1 },
  },
];

export const productoDePrueba: ProductoEditable = {
  id: "cafe",
  slug: "print-cafe",
  nombre: "Print café",
  descripcion: "Print A5 en papel ilustración de 300 g. Un café con amigas en una tarde de lluvia.",
  categoriaId: "prints",
  visible: true,
  destacado: true,
  fotos: [
    { ruta: "productos/cafe-1.png", url: foto("naranja"), alt: "" },
    { ruta: "productos/cafe-2.png", url: foto("gris"), alt: "" },
    { ruta: "productos/cafe-3.png", url: foto("negro"), alt: "" },
  ],
  fisico: { precio: $(6500), stock: 2 },
  digital: {
    precio: $(2500),
    archivos: [
      { id: "a1", nombre: "print-cafe.png", ruta: "archivos/a1.png", tamanioBytes: 4_404_019 },
      {
        id: "a2",
        nombre: "print-cafe-fondo.png",
        ruta: "archivos/a2.png",
        tamanioBytes: 3_984_588,
      },
    ],
  },
};
