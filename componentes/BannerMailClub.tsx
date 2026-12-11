import Image, { type StaticImageData } from "next/image";
import { useId, type ReactNode } from "react";
import { ilustraciones } from "@/cliente/ilustraciones";
import type { Mes } from "@/core/compartido/fechas";
import { Boton } from "./Boton";
import { nombreMes } from "./formato";
import { GatoAsomado } from "./GatoAsomado";

/**
 * Banner del mail club (portada y página del mail club). La portada lo arma con
 * `catalogo.portadaMailClub()` y la página del mail club con `catalogo.verMailClub()`.
 * - Con edición: invita a comprar la carta del mes de entrega, con la fecha de corte. Si la
 *   edición tiene imagen de banner (la que sube Noah en el panel), va arriba, enmarcada.
 * - Sin edición: "La próxima edición abre pronto" y lo que venga en `sinEdicion` (el newsletter).
 */
export function BannerMailClub({
  edicion,
  mesEntrega,
  diaCorte,
  href,
  titulo = "¡Unite a mi mail club!",
  sinEdicion,
}: {
  edicion: {
    nombre: string;
    edicionMailClub: {
      textoBanner: string;
      tematica?: string;
      /** URL pública de la imagen del banner; null o ausente si Noah no subió una. */
      urlBanner?: string | StaticImageData | null;
    } | null;
  } | null;
  /** El mes de la carta. Solo hace falta con edición. */
  mesEntrega?: Mes;
  /** Día de corte del mes. Solo hace falta con edición. */
  diaCorte?: number;
  /** A la ficha de la edición. */
  href: string;
  titulo?: string;
  /** Contenido para cuando no hay carta abierta, por ejemplo <FormNewsletter />. */
  sinEdicion?: ReactNode;
}) {
  const mes = mesEntrega ? nombreMes(mesEntrega) : "";
  const idTitulo = useId();

  if (!edicion) {
    return (
      <section
        aria-labelledby={idTitulo}
        className="relative mt-14 rounded-grande bg-fondo p-5 text-center contorno"
      >
        <GatoAsomado gato="naranja" lado="centro" ancho={80} />
        <h2 id={idTitulo} className="text-2xl">
          La próxima edición abre pronto
        </h2>
        <p className="mt-2 text-sm leading-relaxed">
          Dejame tu email y te aviso cuando abra la carta nueva.
        </p>
        {sinEdicion ? <div className="mt-4 text-left">{sinEdicion}</div> : null}
      </section>
    );
  }

  const datos = edicion.edicionMailClub;
  const imagen = datos?.urlBanner ?? null;

  return (
    <section
      aria-labelledby={idTitulo}
      className="relative mt-14 rounded-grande bg-acento p-5 pr-28 contorno sm:pr-40"
    >
      <GatoAsomado gato="gris" lado="izquierda" ancho={76} />
      {imagen ? (
        <div className="relative -mr-23 mb-4 aspect-[16/9] overflow-hidden rounded-tarjeta bg-fondo contorno sm:-mr-35">
          <Image
            src={imagen}
            alt={datos?.tematica ? `Carta de ${mes}: ${datos.tematica}` : `Carta de ${mes}`}
            fill
            sizes="(min-width: 1024px) 360px, (min-width: 640px) 560px, 100vw"
            className="object-cover"
          />
        </div>
      ) : null}
      <Image
        src={ilustraciones.mailClub.src}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute right-[-6px] bottom-[-6px] h-auto w-24 sm:w-32"
        sizes="128px"
      />
      <h2 id={idTitulo} className="text-2xl">
        {titulo}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed">
        {edicion.edicionMailClub?.textoBanner ? `${edicion.edicionMailClub.textoBanner} ` : null}
        <strong>
          Comprá hasta el {diaCorte} para recibir la carta de {mes}.
        </strong>
      </p>
      <Boton href={href} variante="oscuro" tamano="chico" className="mt-3">
        Quiero la carta de {mes}
      </Boton>
    </section>
  );
}
