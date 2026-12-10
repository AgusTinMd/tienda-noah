import Link from "next/link";
import { Boton } from "@/componentes/Boton";
import { IconoFlecha, IconoSobre, IconoSumar } from "@/componentes/iconos";
import { Insignia, type TonoInsignia } from "@/componentes/Insignia";
import { Tarjeta, type TonoTarjeta } from "@/componentes/Tarjeta";
import type { EdicionPanel } from "./tipos";
import {
  detalleEdicion,
  estadoEdicion,
  hrefEdicion,
  hrefNuevaEdicion,
  mesConAnio,
  ordenarEdiciones,
  type EstadoEdicion,
} from "./vista";

const ESTADOS: Record<EstadoEdicion, { texto: string; tono: TonoInsignia; fondo: TonoTarjeta }> = {
  a_la_venta: { texto: "A la venta", tono: "exito", fondo: "banda" },
  proxima: { texto: "Publicada", tono: "acento", fondo: "acento-claro" },
  oculta: { texto: "Oculta", tono: "apagado", fondo: "acento-claro" },
  cerrada: { texto: "Cerrada", tono: "neutro", fondo: "blanco" },
};

/** Ediciones del mail club y cómo se ve hoy el banner del inicio de la tienda. */
export function ListaEdiciones({
  ediciones,
  ahora,
  diaCorte,
}: {
  ediciones: EdicionPanel[];
  ahora: Date;
  diaCorte: number;
}) {
  const conEstado = ordenarEdiciones(ediciones).map((e) => ({
    e,
    estado: estadoEdicion(e, ahora, diaCorte),
  }));
  const vigente = conEstado.find((x) => x.estado === "a_la_venta")?.e;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 md:px-10 md:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.6rem] md:text-4xl">Mail club</h1>
        <Boton href={hrefNuevaEdicion} icono={<IconoSumar />}>
          <span className="md:hidden">Nueva</span>
          <span className="hidden md:inline">Nueva edición</span>
        </Boton>
      </div>
      <p className="mt-2 mb-4 leading-relaxed">
        Cada edición se vende hasta el {diaCorte} de su mes. Al otro día abre la siguiente, si está
        publicada.
      </p>

      {conEstado.length === 0 ? (
        <Tarjeta tono="banda" className="px-5 py-6 text-center">
          <h2 className="text-xl">Todavía no hay ediciones</h2>
          <p className="mt-2 mb-4 leading-relaxed">
            Cargá la del próximo mes con su temática, el banner y los precios.
          </p>
          <Boton href={hrefNuevaEdicion} icono={<IconoSumar />}>
            Cargar la primera edición
          </Boton>
        </Tarjeta>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {conEstado.map(({ e, estado }) => (
            <li key={e.id}>
              <Tarjeta tono={ESTADOS[estado].fondo} className="h-full">
                <Link
                  href={hrefEdicion(e.id)}
                  className="flex h-full items-center gap-3 rounded-tarjeta p-4 no-underline"
                >
                  <span className="flex size-13 shrink-0 items-center justify-center rounded-campo bg-fondo contorno-interno">
                    <IconoSobre />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-extrabold">{mesConAnio(e.mes)}</span>
                    <span className="block text-sm text-texto-suave">
                      {e.tematica || "Temática sorpresa"}
                    </span>
                    <span className="mt-1.5 block">
                      <Insignia tono={ESTADOS[estado].tono}>{ESTADOS[estado].texto}</Insignia>
                    </span>
                    <span className="mt-1 block text-sm">
                      {detalleEdicion(e, estado, diaCorte)}
                    </span>
                  </span>
                  <IconoFlecha />
                </Link>
              </Tarjeta>
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="titulo-banner" className="mt-6">
        <h2 id="titulo-banner" className="mb-2 text-sm font-extrabold tracking-wide uppercase">
          Así se ve hoy en el inicio de la tienda
        </h2>
        <Tarjeta tono={vigente ? "acento-claro" : "banda"} className="flex items-center gap-4 p-5">
          {vigente?.banner ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={vigente.banner}
              alt=""
              className="size-20 shrink-0 rounded-campo object-cover"
            />
          ) : null}
          <div>
            <p className="font-titulos text-2xl">
              {vigente
                ? vigente.textoBanner || "¡Unite a mi mail club!"
                : "La próxima edición abre pronto"}
            </p>
            <p className="mt-1 text-sm leading-relaxed">
              {vigente
                ? `Comprá hasta el ${diaCorte} para recibir la carta de ${mesConAnio(vigente.mes).split(" ")[0].toLowerCase()}. En papel o digital, sin suscripción.`
                : "No hay una edición publicada para este mes: el inicio ofrece suscribirse al newsletter."}
            </p>
          </div>
        </Tarjeta>
      </section>
    </div>
  );
}
