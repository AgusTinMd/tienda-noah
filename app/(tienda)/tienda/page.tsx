import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FiltrosCatalogo } from "@/componentes/FiltrosCatalogo";
import {
  aFiltrosProductos,
  leerFiltros,
  textoPrecio,
  urlTienda,
  type FiltrosUrl,
} from "@/componentes/filtros-catalogo";
import { formatearPrecio } from "@/componentes/formato";
import { leerCatalogo } from "../datos";
import { EsqueletoGrilla, GrillaProductos, SinProductos } from "../piezas";

export const metadata: Metadata = {
  title: "Tienda",
  description: "Stickers, prints, pins, llaveros y dibujos en PNG.",
};

const cantidadTexto = (n: number) => (n === 1 ? "1 producto" : `${n} productos`);

function FiltroActivo({ texto, href }: { texto: string; href: string }) {
  return (
    <Link
      href={href}
      scroll={false}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-oscuro px-3.5 text-sm font-extrabold text-sobre-oscuro no-underline"
    >
      {texto}
      <span aria-hidden="true">×</span>
      <span className="sr-only">(quitar filtro)</span>
    </Link>
  );
}

async function Resultados({ filtros }: { filtros: FiltrosUrl }) {
  const catalogo = await leerCatalogo();
  const [categorias, productos] = await Promise.all([
    catalogo.listarCategorias(),
    catalogo.listarProductos(aFiltrosProductos(filtros)),
  ]);
  const categoria = categorias.find((c) => c.slug === filtros.categoria);
  const precio = textoPrecio(filtros, (pesos) => formatearPrecio(pesos * 100));
  const activos = [
    categoria && { texto: categoria.nombre, sin: { ...filtros, categoria: "" } },
    filtros.q && { texto: `“${filtros.q}”`, sin: { ...filtros, q: "" } },
    filtros.formato && {
      texto: filtros.formato === "fisico" ? "Físico" : "Digital",
      sin: { ...filtros, formato: "" as const },
    },
    filtros.disponibles && { texto: "Sin agotados", sin: { ...filtros, disponibles: "" as const } },
    precio && { texto: precio, sin: { ...filtros, precioMin: "", precioMax: "" } },
  ].filter((filtro): filtro is { texto: string; sin: FiltrosUrl } => Boolean(filtro));

  return (
    <div className="grid gap-6 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-10">
      <FiltrosCatalogo
        key={urlTienda(filtros)}
        categorias={categorias}
        filtros={filtros}
        className="lg:sticky lg:top-6 lg:self-start"
      />
      <section aria-labelledby="titulo-resultados">
        <div className="flex flex-wrap items-center gap-2">
          <h2
            id="titulo-resultados"
            aria-live="polite"
            className="mr-1 font-texto text-sm font-semibold text-texto-suave"
          >
            {cantidadTexto(productos.length)}
          </h2>
          {activos.map((filtro) => (
            <FiltroActivo key={filtro.texto} texto={filtro.texto} href={urlTienda(filtro.sin)} />
          ))}
          {activos.length > 1 ? (
            <Link href="/tienda" scroll={false} className="text-sm font-extrabold text-texto">
              Limpiar filtros
            </Link>
          ) : null}
        </div>
        <div className="mt-4">
          {productos.length ? (
            <GrillaProductos
              productos={productos}
              tamanos="(min-width: 1024px) 20vw, (min-width: 640px) 33vw, 50vw"
              className="sm:grid-cols-3 xl:grid-cols-4"
            />
          ) : (
            <SinProductos>
              {activos.length
                ? "No encontramos productos con esos filtros. Probá quitando alguno."
                : "Todavía no hay productos a la venta. ¡Volvé pronto!"}
            </SinProductos>
          )}
        </div>
      </section>
    </div>
  );
}

async function ResultadosSegunUrl({ searchParams }: Pick<PageProps<"/tienda">, "searchParams">) {
  return <Resultados filtros={leerFiltros(await searchParams)} />;
}

export default function Tienda({ searchParams }: PageProps<"/tienda">) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 md:px-8 md:pt-8">
      <h1 className="mb-4 px-1.5 text-[1.75rem] md:text-4xl">Tienda</h1>
      <Suspense fallback={<EsqueletoGrilla cantidad={6} className="sm:grid-cols-3" />}>
        <ResultadosSegunUrl searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
