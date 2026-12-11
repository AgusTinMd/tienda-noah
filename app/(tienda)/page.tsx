import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { cliente } from "@/cliente";
import { ilustraciones } from "@/cliente/ilustraciones";
import { BannerMailClub } from "@/componentes/BannerMailClub";
import { Boton } from "@/componentes/Boton";
import { suscribirNewsletter } from "@/app/acciones/newsletter";
import { FormNewsletter } from "@/componentes/FormNewsletter";
import { leerCatalogo } from "./datos";
import { EsqueletoGrilla, GrillaProductos, SinProductos } from "./piezas";

/** El banner con la edición a la venta hoy (o el estado vacío con el newsletter). */
async function MailClub() {
  const portada = await (await leerCatalogo()).portadaMailClub();
  return (
    <BannerMailClub
      edicion={
        portada && {
          nombre: portada.nombre,
          edicionMailClub: {
            textoBanner: portada.textoBanner,
            tematica: portada.tematica,
            urlBanner: portada.urlBanner,
          },
        }
      }
      mesEntrega={portada?.mes}
      diaCorte={portada?.diaCorte}
      href="/mail-club"
      sinEdicion={
        <FormNewsletter
          titulo="Avisame cuando abra"
          suscribir={suscribirNewsletter}
          origen="mail_club"
        />
      }
    />
  );
}

async function Destacados() {
  const productos = await (await leerCatalogo()).listarProductos({ orden: "destacados" });
  const destacados = productos.filter((producto) => producto.destacado);
  const mostrar = (destacados.length ? destacados : productos).slice(0, 4);
  if (!mostrar.length) return <SinProductos>Pronto vas a ver acá mis dibujos.</SinProductos>;
  return (
    <GrillaProductos
      productos={mostrar}
      tamanos="(min-width: 1024px) 15vw, 50vw"
      className="lg:grid-cols-4"
    />
  );
}

export default function Inicio() {
  return (
    <div className="mx-auto max-w-6xl px-4 md:px-8">
      <section className="grid items-center gap-6 pt-4 md:grid-cols-[1.1fr_1fr] md:gap-12 md:pt-12">
        <div className="order-2 px-2 md:order-1 md:px-0">
          <h1 className="text-[1.9rem] md:text-6xl">{cliente.marca.saludo}</h1>
          <p className="mt-3 max-w-lg text-base leading-relaxed md:mt-5 md:text-lg">
            {cliente.marca.presentacion}
          </p>
          <Boton href="/tienda" className="mt-5 md:mt-7">
            Ver la tienda
          </Boton>
        </div>
        <div className="order-1 flex h-44 justify-center overflow-hidden rounded-grande bg-retrato contorno md:order-2 md:h-[400px]">
          <Image
            src={ilustraciones.retrato.src}
            alt={ilustraciones.retrato.alt}
            preload
            sizes="(min-width: 768px) 420px, 250px"
            className="h-auto w-[250px] self-start md:w-[420px]"
          />
        </div>
      </section>

      <div className="mt-4 grid items-start gap-10 md:mt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        {cliente.modulos.mailClub ? (
          <Suspense fallback={<div className="mt-14 h-56 animate-pulse rounded-grande bg-banda" />}>
            <MailClub />
          </Suspense>
        ) : null}
        <section aria-labelledby="titulo-destacados" className="lg:pt-14">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 id="titulo-destacados" className="text-2xl md:text-3xl">
              Destacados
            </h2>
            <Link href="/tienda" className="text-sm font-extrabold text-texto md:text-base">
              Ver todo el catálogo
            </Link>
          </div>
          <Suspense fallback={<EsqueletoGrilla className="lg:grid-cols-4" />}>
            <Destacados />
          </Suspense>
        </section>
      </div>
    </div>
  );
}
