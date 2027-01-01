import type { Metadata } from "next";
import type { ReactNode } from "react";
import { cliente } from "@/cliente";
import { ilustraciones } from "@/cliente/ilustraciones";
import { BannerMailClub } from "@/componentes/BannerMailClub";
import { Boton } from "@/componentes/Boton";
import { Campo, CampoSelector } from "@/componentes/Campo";
import { Encabezado, type EnlaceNav } from "@/componentes/Encabezado";
import { FiltrosCatalogo } from "@/componentes/FiltrosCatalogo";
import { leerFiltros } from "@/componentes/filtros-catalogo";
import { FormNewsletter } from "@/componentes/FormNewsletter";
import { GatoAsomado } from "@/componentes/GatoAsomado";
import { IconoDescargar } from "@/componentes/iconos";
import { Insignia } from "@/componentes/Insignia";
import { Pie } from "@/componentes/Pie";
import { SelectorFormato } from "@/componentes/SelectorFormato";
import { Tarjeta } from "@/componentes/Tarjeta";
import { TarjetaProducto, type ProductoTarjeta } from "@/componentes/TarjetaProducto";
import printAmigas from "./muestras/print-amigas.jpg";
import printCafe from "./muestras/print-cafe.jpg";

// Página interna para revisar el sistema de diseño. No está enlazada y no se indexa.
export const metadata: Metadata = {
  title: "Sistema de diseño (interno)",
  robots: { index: false, follow: false },
};

const enlaces: EnlaceNav[] = [
  { texto: "Tienda", href: "/tienda", activo: true },
  { texto: "Mail club", href: "/mail-club" },
  { texto: "Sobre mí", href: "/sobre-mi" },
  { texto: "Comisiones", href: "/comisiones" },
];

const enlacesPie: EnlaceNav[] = [
  ...enlaces,
  { texto: "Seguir mi pedido", href: "/pedido" },
  { texto: "Mi cuenta", href: "/cuenta" },
  { texto: "Envíos", href: "/envios" },
  { texto: "Cookies", href: "/cookies" },
];

// Datos de ejemplo con la forma de `catalogo.listarProductos` (precios en centavos).
const productos: Array<{ producto: ProductoTarjeta; presentacion: "foto" | "recorte" }> = [
  {
    presentacion: "foto",
    producto: {
      slug: "print-cafe",
      nombre: "Print café",
      imagenes: [{ url: printCafe.src, alt: "Print de una chica tomando café", orden: 0 }],
      formatoFisico: { precio: 450000, stock: 3 },
      formatoDigital: { precio: 200000 },
      disponibilidad: {
        fisico: { disponible: true, stock: 3 },
        digital: { disponible: true, stock: null },
      },
      agotado: false,
    },
  },
  {
    presentacion: "recorte",
    producto: {
      slug: "gato-gris",
      nombre: "Gato gris",
      imagenes: [{ url: ilustraciones.gatos.gris.src, alt: "Sticker de un gato gris", orden: 0 }],
      formatoFisico: { precio: 150000, stock: 0 },
      formatoDigital: { precio: 80000 },
      disponibilidad: {
        fisico: { disponible: false, stock: 0 },
        digital: { disponible: true, stock: null },
      },
      agotado: false,
    },
  },
  {
    presentacion: "recorte",
    producto: {
      slug: "gato-con-corona",
      nombre: "Gato con corona",
      imagenes: [
        {
          url: ilustraciones.gatos.negro.src,
          alt: "Sticker de un gato negro con corona",
          orden: 0,
        },
      ],
      formatoFisico: { precio: 150000, stock: 0 },
      formatoDigital: null,
      disponibilidad: { fisico: { disponible: false, stock: 0 }, digital: null },
      agotado: true,
    },
  },
  {
    presentacion: "foto",
    producto: {
      slug: "print-amigas",
      nombre: "Print amigas",
      imagenes: [{ url: printAmigas.src, alt: "Print de dos amigas", orden: 0 }],
      formatoFisico: { precio: 450000, stock: 8 },
      formatoDigital: null,
      disponibilidad: { fisico: { disponible: true, stock: 8 }, digital: null },
      agotado: false,
    },
  },
];

const colores = [
  ["fondo", "bg-fondo", "Fondo de todo"],
  ["texto", "bg-texto", "Texto, contornos y botones oscuros"],
  ["texto-suave", "bg-texto-suave", "Textos secundarios"],
  ["comprar", "bg-comprar", "Acción de compra"],
  ["acento", "bg-acento", "Mail club y opción elegida"],
  ["destacado", "bg-destacado", "Fondo de stickers"],
  ["banda", "bg-banda", "Bandas y tarjetas suaves"],
  ["retrato", "bg-retrato", "Retrato y newsletter"],
  ["error", "bg-error", "Errores"],
] as const;

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="border-t-2 border-banda py-10">
      <h2 className="text-3xl">{titulo}</h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export default function SistemaDeDiseno() {
  return (
    <>
      <Encabezado
        nombre={cliente.nombre}
        enlaces={enlaces}
        cuenta={{ texto: "Mi cuenta", href: "/cuenta" }}
        panel={{ texto: "Panel", href: "/panel" }}
        hrefCarrito="/carrito"
        cantidadCarrito={2}
      />
      <main className="mx-auto w-full max-w-6xl px-4 pb-10 md:px-8">
        <h1 className="mt-10 text-4xl md:text-5xl">Sistema de diseño</h1>
        <p className="mt-3 max-w-2xl text-lg">
          Componentes base de la tienda con los valores de <code>cliente/</code>. Página interna: no
          está enlazada ni se indexa.
        </p>

        <Seccion titulo="Colores">
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {colores.map(([nombre, clase, uso]) => (
              <li key={nombre} className="flex items-center gap-3">
                <span className={`size-12 shrink-0 rounded-full contorno ${clase}`} />
                <span className="text-sm leading-snug">
                  <b>{nombre}</b>
                  <br />
                  {uso}
                </span>
              </li>
            ))}
          </ul>
        </Seccion>

        <Seccion titulo="Tipografía">
          <p className="font-titulos text-5xl font-bold">Títulos inflados</p>
          <p className="mt-2 font-titulos text-2xl font-bold">Subtítulo de sección</p>
          <p className="mt-3 max-w-xl text-base leading-relaxed">
            Texto corrido, precios y formularios en la letra redondita. Se lee bien en el celular y
            no le compite a los dibujos.
          </p>
        </Seccion>

        <Seccion titulo="Botones">
          <div className="flex flex-wrap items-center gap-3">
            <Boton>Agregar al carrito</Boton>
            <Boton variante="oscuro">Suscribirme</Boton>
            <Boton variante="contorno">Seguir comprando</Boton>
            <Boton variante="contorno" icono={<IconoDescargar />} tamano="chico">
              Descargar
            </Boton>
            <Boton href="/tienda" variante="oscuro" tamano="chico">
              Enlace con forma de botón
            </Boton>
            <Boton disabled>Agotado</Boton>
          </div>
        </Seccion>

        <Seccion titulo="Insignias">
          <div className="flex flex-wrap gap-2">
            <Insignia tono="agotado">Agotado</Insignia>
            <Insignia tono="acento">También en PNG</Insignia>
            <Insignia tono="acento">En camino</Insignia>
            <Insignia tono="exito">Entregado</Insignia>
            <Insignia>Nuevo</Insignia>
          </div>
        </Seccion>

        <Seccion titulo="Tarjetas y gatos asomados">
          <div className="grid gap-x-6 gap-y-16 pt-10 sm:grid-cols-2 lg:grid-cols-3">
            <Tarjeta className="p-5">
              <GatoAsomado gato="gris" />
              <h3 className="text-xl">Tarjeta blanca</h3>
              <p className="mt-1 text-sm">Para pedidos, resúmenes y formularios.</p>
            </Tarjeta>
            <Tarjeta tono="banda" className="p-5">
              <GatoAsomado gato="negro" lado="derecha" />
              <h3 className="text-xl">Tarjeta banda</h3>
              <p className="mt-1 text-sm">Avisos tranquilos y bloques secundarios.</p>
            </Tarjeta>
            <Tarjeta tono="acento" grande className="p-5">
              <GatoAsomado gato="naranja" lado="centro" />
              <h3 className="text-xl">Tarjeta acento</h3>
              <p className="mt-1 text-sm">Lo que tiene que llamar la atención.</p>
            </Tarjeta>
          </div>
        </Seccion>

        <Seccion titulo="Campos">
          <form className="grid max-w-3xl gap-5 sm:grid-cols-2">
            <Campo
              etiqueta="Email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="tu@email.com"
              required
            />
            <Campo
              etiqueta="Nombre y apellido"
              name="nombre"
              autoComplete="name"
              ayuda="Como figura en tu DNI, para el envío."
            />
            <Campo
              etiqueta="Código postal"
              name="cp"
              defaultValue="40"
              error="El código postal tiene 4 números."
            />
            <Campo etiqueta="Número de pedido" name="pedido" defaultValue="NS-0043" disabled />
            <CampoSelector
              etiqueta="Provincia"
              name="provincia"
              defaultValue="tucuman"
              opciones={[
                { valor: "tucuman", texto: "Tucumán" },
                { valor: "salta", texto: "Salta" },
                { valor: "cordoba", texto: "Córdoba" },
              ]}
            />
          </form>
        </Seccion>

        <Seccion titulo="Selector de formato">
          <div className="grid max-w-3xl gap-8 sm:grid-cols-2">
            <SelectorFormato
              name="formato-print"
              opciones={[
                {
                  formato: "fisico",
                  etiqueta: "Papel A5",
                  detalle: "Va por correo",
                  precio: 450000,
                  disponible: true,
                },
                {
                  formato: "digital",
                  etiqueta: "PNG digital",
                  detalle: "Se descarga al pagar",
                  precio: 200000,
                  disponible: true,
                },
              ]}
            />
            <SelectorFormato
              name="formato-sticker"
              opciones={[
                { formato: "fisico", etiqueta: "Sticker", precio: 150000, disponible: false },
                {
                  formato: "digital",
                  etiqueta: "PNG digital",
                  detalle: "Se descarga al pagar",
                  precio: 80000,
                  disponible: true,
                },
              ]}
            />
            <SelectorFormato
              name="formato-error"
              valorInicial="fisico"
              error="Elegí un formato para seguir."
              opciones={[
                { formato: "fisico", etiqueta: "Papel A5", precio: 450000, disponible: true },
                { formato: "digital", etiqueta: "PNG digital", precio: 200000, disponible: true },
              ]}
            />
          </div>
        </Seccion>

        <Seccion titulo="Tarjetas de producto">
          <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {productos.map(({ producto, presentacion }) => (
              <li key={producto.slug}>
                <TarjetaProducto
                  producto={producto}
                  presentacion={presentacion}
                  href={`/producto/${producto.slug}`}
                />
              </li>
            ))}
          </ul>
        </Seccion>

        <Seccion titulo="Filtros de la tienda">
          <div className="max-w-xs">
            <FiltrosCatalogo
              categorias={[
                { slug: "stickers", nombre: "Stickers" },
                { slug: "prints", nombre: "Prints" },
              ]}
              filtros={leerFiltros({ precioMin: "1000", formato: "fisico" })}
              accion="/dev/sistema"
            />
          </div>
        </Seccion>

        <Seccion titulo="Banner del mail club">
          <div className="grid items-start gap-8 lg:grid-cols-2">
            <BannerMailClub
              edicion={{
                nombre: "Carta de diciembre",
                edicionMailClub: { textoBanner: "Una carta por mes con stickers y un print." },
              }}
              mesEntrega="2026-12"
              diaCorte={20}
              href="/mail-club"
            />
            <BannerMailClub
              edicion={{
                nombre: "Carta de diciembre",
                edicionMailClub: {
                  textoBanner: "Una carta por mes con stickers y un print.",
                  tematica: "Gatos navideños",
                  urlBanner: ilustraciones.retrato.src,
                },
              }}
              mesEntrega="2026-12"
              diaCorte={20}
              href="/mail-club"
            />
            <BannerMailClub
              edicion={null}
              mesEntrega="2027-01"
              diaCorte={20}
              href="/mail-club"
              sinEdicion={<FormNewsletter titulo="Avisame cuando abra" />}
            />
          </div>
        </Seccion>
      </main>
      <Pie
        nombre={cliente.nombre}
        eslogan={cliente.marca.eslogan}
        texto={cliente.marca.textoPie}
        instagram={cliente.marca.instagram ?? "usuario"}
        enlaces={enlacesPie}
        newsletter={<FormNewsletter texto="Te aviso cuando abre una carta nueva o subo dibujos." />}
      />
    </>
  );
}
