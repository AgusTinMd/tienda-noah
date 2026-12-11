import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cliente } from "@/cliente";
import { ilustraciones } from "@/cliente/ilustraciones";
import { BannerMailClub } from "@/componentes/BannerMailClub";
import { nombreMes } from "@/componentes/formato";
import { opcionesDeFormato } from "@/componentes/formato-producto";
import { suscribirNewsletter } from "@/app/acciones/newsletter";
import { FormNewsletter } from "@/componentes/FormNewsletter";
import { GatoAsomado } from "@/componentes/GatoAsomado";
import { Tarjeta, type TonoTarjeta } from "@/componentes/Tarjeta";
import { AgregarAlCarrito } from "../_compra/AgregarAlCarrito";
import { leerCatalogo } from "../datos";

export const metadata: Metadata = {
  title: "Mail club",
  description: cliente.marca.mailClub.descripcion,
};

const tonosPasos: TonoTarjeta[] = ["blanco", "banda", "retrato"];

function ComoFunciona({ diaCorte }: { diaCorte: number }) {
  return (
    <section aria-labelledby="como-funciona" className="mt-12">
      <h2 id="como-funciona" className="text-2xl md:text-3xl">
        Cómo funciona
      </h2>
      <ol className="mt-4 grid gap-4 md:grid-cols-3">
        {cliente.marca.mailClub.pasos.map((paso, indice) => (
          <Tarjeta
            key={paso}
            como="li"
            tono={tonosPasos[indice % tonosPasos.length]}
            className="p-5"
          >
            <p aria-hidden="true" className="font-titulos text-3xl font-bold">
              {indice + 1}
            </p>
            <p className="mt-1 leading-relaxed">{paso.replace("{corte}", String(diaCorte))}</p>
          </Tarjeta>
        ))}
      </ol>
    </section>
  );
}

async function Contenido() {
  const { edicion, mesEntrega, diaCorte } = await (await leerCatalogo()).verMailClub();
  const mes = nombreMes(mesEntrega);

  if (!edicion) {
    return (
      <>
        <h1 className="px-1.5 text-[1.75rem] md:text-5xl">Mail club</h1>
        <p className="mt-3 max-w-2xl px-1.5 leading-relaxed md:text-lg">
          {cliente.marca.mailClub.descripcion}
        </p>
        <div className="max-w-xl">
          <BannerMailClub
            edicion={null}
            mesEntrega={mesEntrega}
            diaCorte={diaCorte}
            href="/mail-club"
            sinEdicion={
              <FormNewsletter
                suscribir={suscribirNewsletter}
                origen="mail_club"
                titulo="Avisame cuando abra"
                texto="Un mail cuando abra la carta nueva, y novedades de la tienda."
              />
            }
          />
        </div>
        <ComoFunciona diaCorte={diaCorte} />
      </>
    );
  }

  const imagen = edicion.edicionMailClub?.urlBanner
    ? { src: edicion.edicionMailClub.urlBanner, alt: `Carta de ${mes}` }
    : { src: ilustraciones.mailClub.src, alt: ilustraciones.mailClub.alt };

  return (
    <>
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-14">
        <div className="relative mt-14 flex aspect-[4/3] items-center justify-center rounded-grande bg-acento contorno">
          <GatoAsomado gato="gris" lado="izquierda" ancho={96} className="left-10" />
          <div className="relative h-3/4 w-3/4 -rotate-3">
            <Image
              src={imagen.src}
              alt={imagen.alt}
              fill
              preload
              sizes="(min-width: 768px) 400px, 75vw"
              className="object-contain"
            />
          </div>
        </div>
        <div className="px-1">
          <p className="text-sm font-extrabold">Mail club</p>
          <h1 className="mt-1 text-[1.9rem] md:text-5xl">La carta de {mes}</h1>
          {edicion.edicionMailClub?.tematica ? (
            <p className="mt-2 font-extrabold">Temática: {edicion.edicionMailClub.tematica}</p>
          ) : null}
          <p className="mt-3 max-w-xl leading-relaxed md:text-lg">
            {edicion.edicionMailClub?.textoBanner
              ? `${edicion.edicionMailClub.textoBanner} `
              : null}
            {cliente.marca.mailClub.descripcion}{" "}
            <strong>
              Comprá hasta el {diaCorte} para recibir la carta de {mes}.
            </strong>
          </p>
          <div className="mt-5">
            <AgregarAlCarrito
              productoId={edicion.id}
              opciones={opcionesDeFormato(edicion, {
                fisico: "En papel",
                detalleFisico: "Llega por correo",
                digital: "Digital, en PNG",
                detalleDigital: "Se descarga al pagar",
              })}
              textoBoton={`Quiero la carta de ${mes}`}
            />
          </div>
        </div>
      </div>
      <ComoFunciona diaCorte={diaCorte} />
    </>
  );
}

export default function MailClub() {
  if (!cliente.modulos.mailClub) notFound();
  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 md:px-8 md:pt-8">
      <Suspense
        fallback={
          <div aria-hidden="true" className="mt-14 h-80 animate-pulse rounded-grande bg-banda" />
        }
      >
        <Contenido />
      </Suspense>
    </div>
  );
}
