import Image from "next/image";
import { useId, type ReactNode } from "react";
import { ilustraciones } from "@/cliente/ilustraciones";
import type { Mes } from "@/core/compartido/fechas";
import { Boton } from "./Boton";
import { nombreMes } from "./formato";
import { GatoAsomado } from "./GatoAsomado";

/**
 * Banner del mail club (portada y página del mail club). Recibe la forma de `catalogo.verMailClub`.
 * - Con edición: invita a comprar la carta del mes de entrega, con la fecha de corte.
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
  edicion: { nombre: string; edicionMailClub: { textoBanner: string } | null } | null;
  mesEntrega: Mes;
  diaCorte: number;
  /** A la ficha de la edición. */
  href: string;
  titulo?: string;
  /** Contenido para cuando no hay carta abierta, por ejemplo <FormNewsletter />. */
  sinEdicion?: ReactNode;
}) {
  const mes = nombreMes(mesEntrega);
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

  return (
    <section
      aria-labelledby={idTitulo}
      className="relative mt-14 rounded-grande bg-acento p-5 pr-28 contorno sm:pr-40"
    >
      <GatoAsomado gato="gris" lado="izquierda" ancho={76} />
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
