import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache, Suspense } from "react";
import { formatearPrecio } from "@/componentes/formato";
import { avisoStock, opcionesDeFormato } from "@/componentes/formato-producto";
import { GaleriaProducto } from "@/componentes/GaleriaProducto";
import { Insignia } from "@/componentes/Insignia";
import { ResenasProducto, ResumenEnFicha } from "@/componentes/ResenasProducto";
import { cliente } from "@/cliente";
import { dejarResena, miResenaDelProducto, resenasDelProducto } from "@/app/acciones/resenas";
import { urlTienda } from "@/componentes/filtros-catalogo";
import { AgregarAlCarrito } from "../../_compra/AgregarAlCarrito";
import { hrefProducto, leerCatalogo, leerSesion, presentacionDe } from "../../datos";
import { MiResena } from "../../_resenas/MiResena";
import { hrefIngresar } from "../../navegacion";

const buscarProducto = cache(async (slug: string) =>
  (await leerCatalogo()).verProducto(decodeURIComponent(slug)),
);

export async function generateMetadata({ params }: PageProps<"/tienda/[slug]">): Promise<Metadata> {
  const producto = await buscarProducto((await params).slug);
  if (!producto) return { title: "Producto no encontrado" };
  return {
    title: producto.nombre,
    description: producto.descripcion.slice(0, 160) || undefined,
    openGraph: producto.imagenes[0] ? { images: [producto.imagenes[0].url] } : undefined,
  };
}

async function Ficha({ params }: Pick<PageProps<"/tienda/[slug]">, "params">) {
  const producto = await buscarProducto((await params).slug);
  if (!producto) notFound();
  if (producto.tipo === "mail_club") redirect("/mail-club");

  const opciones = opcionesDeFormato(producto);
  const resenas = cliente.modulos.resenas
    ? await resenasDelProducto(producto.id).catch(() => null)
    : null;
  const aviso = avisoStock(producto);
  const variosPrecios =
    producto.formatoFisico &&
    producto.formatoDigital &&
    producto.formatoFisico.precio !== producto.formatoDigital.precio;

  return (
    <>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-14">
        <div className="relative pt-12 md:pt-14">
          <GaleriaProducto
            fotos={producto.imagenes}
            presentacion={presentacionDe(producto)}
            agotado={producto.agotado}
          />
          {producto.agotado ? (
            <Insignia tono="agotado" className="absolute top-16 left-4 md:top-18">
              Agotado
            </Insignia>
          ) : null}
        </div>
        <div className="px-1 md:pt-14">
          <nav aria-label="Ruta" className="text-sm font-extrabold text-texto-suave">
            <ol className="flex flex-wrap gap-1.5">
              <li>
                <Link href="/tienda" className="text-texto-suave">
                  Tienda
                </Link>
              </li>
              {producto.categoria ? (
                <li className="before:mr-1.5 before:content-['/']">
                  <Link
                    href={urlTienda({ categoria: producto.categoria.slug })}
                    className="text-texto-suave"
                  >
                    {producto.categoria.nombre}
                  </Link>
                </li>
              ) : null}
            </ol>
          </nav>
          <h1 className="mt-2 text-[1.9rem] md:text-5xl">{producto.nombre}</h1>
          {producto.precioDesde !== null ? (
            <p className="mt-2 text-xl font-extrabold md:text-2xl">
              {variosPrecios ? (
                <span className="font-semibold text-texto-suave">Desde </span>
              ) : null}
              {formatearPrecio(producto.precioDesde)}
            </p>
          ) : null}
          {resenas ? <ResumenEnFicha resumen={resenas} /> : null}
          {producto.descripcion ? (
            <div className="mt-4 max-w-[520px] space-y-3 leading-relaxed md:text-lg">
              {producto.descripcion
                .split(/\n{2,}/)
                .filter(Boolean)
                .map((parrafo, indice) => (
                  <p key={indice}>{parrafo}</p>
                ))}
            </div>
          ) : null}
          <div className="mt-5">
            <AgregarAlCarrito productoId={producto.id} opciones={opciones} />
          </div>
          {aviso ? <p className="mt-3 max-w-[520px] text-sm text-texto-suave">{aviso}</p> : null}
          {producto.formatoFisico ? (
            <p className="mt-2 max-w-[520px] text-sm text-texto-suave">
              El envío se calcula según tu provincia.
            </p>
          ) : null}
        </div>
      </div>
      {resenas ? (
        <ResenasProducto
          datos={resenas}
          mia={
            <Suspense fallback={null}>
              <TuResena productoId={producto.id} slug={producto.slug} />
            </Suspense>
          }
        />
      ) : null}
    </>
  );
}

/**
 * La reseña propia o el formulario, con la sesión. Sin sesión, la invitación a ingresar; si no
 * lo compró (o no le llegó), nada.
 */
async function TuResena({ productoId, slug }: { productoId: string; slug: string }) {
  const usuario = await leerSesion();
  if (!usuario) {
    return (
      <p className="mt-3 text-sm">
        ¿Lo compraste?{" "}
        <Link
          href={`${hrefIngresar}?volver=${encodeURIComponent(hrefProducto(slug))}`}
          className="font-extrabold"
        >
          Ingresá para dejar tu reseña
        </Link>
      </p>
    );
  }
  const r = await miResenaDelProducto(productoId).catch(() => null);
  if (!r?.ok) return null;
  return (
    <MiResena
      productoId={productoId}
      inicial={r}
      nombreCuenta={usuario.nombre}
      dejar={dejarResena}
    />
  );
}

function EsqueletoFicha() {
  return (
    <div aria-hidden="true" className="grid gap-6 pt-12 md:grid-cols-2 md:gap-14 md:pt-14">
      <div className="aspect-square animate-pulse rounded-grande bg-banda md:aspect-[6/5]" />
      <div className="space-y-4">
        <div className="h-10 w-2/3 animate-pulse rounded-full bg-banda" />
        <div className="h-6 w-1/4 animate-pulse rounded-full bg-banda" />
        <div className="h-24 animate-pulse rounded-tarjeta bg-banda" />
      </div>
    </div>
  );
}

export default function PaginaProducto({ params }: PageProps<"/tienda/[slug]">) {
  return (
    <div className="mx-auto max-w-6xl px-4 md:px-8">
      <Suspense fallback={<EsqueletoFicha />}>
        <Ficha params={params} />
      </Suspense>
    </div>
  );
}
