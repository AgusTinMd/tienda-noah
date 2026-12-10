import Link from "next/link";
import { Boton } from "@/componentes/Boton";
import { formatearPrecio } from "@/componentes/formato";
import { GatoAsomado } from "@/componentes/GatoAsomado";
import { IconoBuscar, IconoFlecha, IconoProductos, IconoSumar } from "@/componentes/iconos";
import { Insignia } from "@/componentes/Insignia";
import { Tarjeta } from "@/componentes/Tarjeta";
import type { CategoriaPanel, FilaProductoPanel } from "./tipos";
import {
  hrefNuevoProducto,
  hrefOrdenProductos,
  hrefProducto,
  hrefProductos,
  type VistaProductos,
} from "./vista";

function Portada({ url, tamano }: { url: string | null; tamano: "chica" | "grande" }) {
  const medida = tamano === "chica" ? "size-11" : "size-14";
  return url ? (
    // Las fotos ya vienen achicadas del bucket: un <img> alcanza y no pasa por el optimizador.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      className={`${medida} shrink-0 rounded-campo object-cover contorno-interno`}
    />
  ) : (
    <span
      className={`${medida} flex shrink-0 items-center justify-center rounded-campo bg-banda contorno-interno`}
    >
      <IconoProductos />
    </span>
  );
}

/** Etiquetas de stock y formatos, como en las maquetas. */
function Etiquetas({ p }: { p: FilaProductoPanel }) {
  return (
    <>
      {p.stock === null ? null : p.stock === 0 ? (
        <Insignia tono="agotado">Agotado</Insignia>
      ) : p.stockBajo ? (
        <Insignia tono="acento">{p.stock === 1 ? "Queda 1" : `Quedan ${p.stock}`}</Insignia>
      ) : (
        <Insignia tono="exito">Stock {p.stock}</Insignia>
      )}
      {p.precioDigital !== null ? (
        <Insignia tono="neutro">{p.digitalSinArchivos ? "PNG sin archivo" : "PNG"}</Insignia>
      ) : null}
      {p.estado === "oculto" ? <Insignia tono="apagado">Oculto</Insignia> : null}
      {p.estado === "archivado" ? <Insignia tono="apagado">Archivado</Insignia> : null}
      {p.destacado ? <Insignia tono="banda">Destacado</Insignia> : null}
    </>
  );
}

const precioPrincipal = (p: FilaProductoPanel) =>
  p.precioFisico !== null
    ? formatearPrecio(p.precioFisico)
    : p.precioDigital !== null
      ? `${formatearPrecio(p.precioDigital)} (PNG)`
      : "Sin precio";

function SinProductos() {
  return (
    <Tarjeta tono="banda" className="mx-auto mt-16 max-w-md px-5 py-6 text-center">
      <GatoAsomado gato="gris" lado="centro" ancho={86} className="-top-13" />
      <h2 className="text-2xl">Todavía no hay productos</h2>
      <p className="mt-2 mb-4 leading-relaxed">
        Empezá por uno: con una foto, el nombre y el precio ya se puede vender.
      </p>
      <Boton href={hrefNuevoProducto} icono={<IconoSumar />}>
        Cargar mi primer producto
      </Boton>
    </Tarjeta>
  );
}

/** Lista del panel: búsqueda, filtro por categoría y productos. */
export function ListaProductos({
  productos,
  categorias,
  vista,
  hayProductos,
}: {
  productos: FilaProductoPanel[];
  categorias: CategoriaPanel[];
  vista: VistaProductos;
  /** Si la tienda tiene algún producto, aunque el filtro no muestre ninguno. */
  hayProductos: boolean;
}) {
  const chips = [
    { clave: "", texto: "Todos" },
    ...categorias.map((c) => ({ clave: c.id, texto: c.nombre })),
    { clave: "sin", texto: "Sin categoría" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 md:px-10 md:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.6rem] md:text-4xl">Productos</h1>
        <div className="flex gap-2">
          {hayProductos ? (
            <span className="hidden md:block">
              <Boton href={hrefOrdenProductos} variante="contorno">
                Ordenar
              </Boton>
            </span>
          ) : null}
          <Boton href={hrefNuevoProducto} icono={<IconoSumar />}>
            <span className="md:hidden">Nuevo</span>
            <span className="hidden md:inline">Nuevo producto</span>
          </Boton>
        </div>
      </div>

      {!hayProductos ? (
        <SinProductos />
      ) : (
        <>
          <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center">
            <form action={hrefProductos()} role="search" className="flex gap-2 md:w-96">
              {vista.categoria ? (
                <input type="hidden" name="categoria" value={vista.categoria} />
              ) : null}
              {vista.archivados ? <input type="hidden" name="ver" value="archivados" /> : null}
              <label htmlFor="buscar-producto" className="sr-only">
                Buscar producto
              </label>
              <input
                id="buscar-producto"
                name="q"
                type="search"
                defaultValue={vista.busqueda}
                placeholder="Buscar producto"
                className="min-h-12 min-w-0 flex-1 rounded-full border-2 border-contorno bg-fondo px-5 placeholder:text-texto-suave focus-visible:anillo-foco"
              />
              <Boton type="submit" variante="oscuro" icono={<IconoBuscar />} className="shrink-0">
                <span className="sr-only md:not-sr-only">Buscar</span>
              </Boton>
            </form>
            <nav
              aria-label="Filtrar por categoría"
              className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0"
            >
              <ul className="flex gap-2 pb-1 md:flex-wrap">
                {chips.map((c) => (
                  <li key={c.clave || "todos"} className="shrink-0">
                    <Link
                      href={hrefProductos({ ...vista, categoria: c.clave })}
                      aria-current={c.clave === vista.categoria ? "page" : undefined}
                      className="flex min-h-10 items-center rounded-full px-4 text-sm font-extrabold whitespace-nowrap no-underline contorno-interno hover:bg-banda aria-[current=page]:bg-oscuro aria-[current=page]:text-sobre-oscuro"
                    >
                      {c.texto}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <p className="mt-3 text-sm">
            {vista.archivados ? (
              <>
                Estás viendo los archivados: no se ven en la tienda.{" "}
                <Link
                  href={hrefProductos({ ...vista, archivados: false })}
                  className="font-extrabold"
                >
                  Volver a la lista
                </Link>
              </>
            ) : (
              <Link href={hrefProductos({ ...vista, archivados: true })} className="font-extrabold">
                Ver archivados
              </Link>
            )}
          </p>

          <div className="mt-3 md:hidden">
            <Boton href={hrefOrdenProductos} variante="contorno" tamano="chico">
              Ordenar productos
            </Boton>
          </div>

          {productos.length === 0 ? (
            <Tarjeta tono="banda" className="mt-6 px-5 py-6 text-center">
              <h2 className="text-xl">
                {vista.busqueda
                  ? `No hay productos con “${vista.busqueda}”`
                  : vista.archivados
                    ? "No hay productos archivados"
                    : "No hay productos en esta categoría"}
              </h2>
              <Boton href={hrefProductos()} variante="contorno" tamano="chico" className="mt-3">
                Ver todos los productos
              </Boton>
            </Tarjeta>
          ) : (
            <>
              <p className="mt-4 mb-2 text-sm text-texto-suave" aria-live="polite">
                {productos.length === 1 ? "1 producto" : `${productos.length} productos`}
              </p>

              <ul className="flex flex-col gap-2 md:hidden">
                {productos.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={hrefProducto(p.id)}
                      className="flex items-center gap-3 rounded-tarjeta px-3 py-2.5 no-underline contorno-interno hover:bg-banda"
                    >
                      <Portada url={p.portada} tamano="grande" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-extrabold">{p.nombre}</span>
                        <span className="block text-sm text-texto-suave">
                          {p.categoria?.nombre ?? "Sin categoría"} · {precioPrincipal(p)}
                        </span>
                        <span className="mt-1.5 flex flex-wrap gap-1.5">
                          <Etiquetas p={p} />
                        </span>
                      </span>
                      <IconoFlecha />
                    </Link>
                  </li>
                ))}
              </ul>

              <table className="hidden w-full border-separate border-spacing-y-2 md:table">
                <thead>
                  <tr className="text-left text-sm text-texto-suave">
                    <th scope="col" className="w-14 font-extrabold">
                      <span className="sr-only">Foto</span>
                    </th>
                    <th scope="col" className="px-3 font-extrabold">
                      Producto
                    </th>
                    <th scope="col" className="px-3 font-extrabold">
                      Categoría
                    </th>
                    <th scope="col" className="px-3 text-right font-extrabold">
                      Físico
                    </th>
                    <th scope="col" className="px-3 text-right font-extrabold">
                      PNG
                    </th>
                    <th scope="col" className="px-3 font-extrabold">
                      Estado
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {productos.map((p) => (
                    <tr key={p.id} className="relative bg-fondo hover:bg-banda">
                      <td className="rounded-l-tarjeta py-2 pl-3">
                        <Portada url={p.portada} tamano="chica" />
                      </td>
                      <td className="px-3 py-2">
                        <Link
                          href={hrefProducto(p.id)}
                          className="font-extrabold no-underline after:absolute after:inset-0 after:rounded-tarjeta after:contorno-interno"
                        >
                          {p.nombre}
                        </Link>
                      </td>
                      <td className="px-3 py-2">{p.categoria?.nombre ?? "—"}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {p.precioFisico !== null ? formatearPrecio(p.precioFisico) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {p.precioDigital !== null ? formatearPrecio(p.precioDigital) : "—"}
                      </td>
                      <td className="rounded-r-tarjeta px-3 py-2">
                        <span className="flex flex-wrap gap-1.5">
                          <Etiquetas p={p} />
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </>
      )}
    </div>
  );
}
