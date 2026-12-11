import { Estrellas } from "./Estrellas";
import type { ReactNode } from "react";
import { textoCantidad, textoEstrellas, type ResenasDeProducto } from "./resenas";
import { fechaCorta } from "./tiempo";

export const idResenas = "resenas";

/** Junto al precio: estrellas del promedio y "3 reseñas", que lleva a la lista. Sin reseñas, nada. */
export function ResumenEnFicha({
  resumen,
}: {
  resumen: Pick<ResenasDeProducto, "promedio" | "cantidad">;
}) {
  if (resumen.promedio === null || resumen.cantidad === 0) return null;
  return (
    <p className="mt-2 flex items-center gap-2 text-sm">
      <Estrellas puntaje={resumen.promedio} />
      <a href={`#${idResenas}`} className="font-extrabold">
        {textoCantidad(resumen.cantidad)}
      </a>
    </p>
  );
}

/**
 * La sección "Reseñas" del producto: promedio, cantidad y las aprobadas, de la más nueva. `mia`
 * va arriba de la lista: la reseña propia o el formulario para dejarla.
 */
export function ResenasProducto({
  datos: resumen,
  mia,
}: {
  datos: ResenasDeProducto;
  mia?: ReactNode;
}) {
  const { resenas } = resumen;
  return (
    <section
      id={idResenas}
      aria-labelledby={`${idResenas}-titulo`}
      className="mt-10 scroll-mt-24 border-t-[length:var(--marca-contorno)] border-banda pt-6 md:mt-14"
    >
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 id={`${idResenas}-titulo`} className="text-2xl md:text-3xl">
          Reseñas
        </h2>
        {resumen.promedio !== null && resumen.cantidad > 0 ? (
          <p className="flex items-center gap-2">
            <Estrellas puntaje={resumen.promedio} tamanio={20} />
            <span className="font-extrabold">{textoEstrellas(resumen.promedio)}</span>
            <span className="text-texto-suave">· {textoCantidad(resumen.cantidad)}</span>
          </p>
        ) : null}
      </div>
      {mia}
      {resenas.length === 0 ? (
        <p className="mt-3 max-w-xl leading-relaxed text-texto-suave">
          Todavía no hay reseñas. Quien lo compró puede contar qué le pareció cuando lo recibe.
        </p>
      ) : (
        <ul className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2">
          {resenas.map((r, i) => (
            <li key={i} className="border-t-2 border-banda pt-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong className="break-words">{r.nombre}</strong>
                <Estrellas puntaje={r.puntaje} tamanio={14} />
                <time dateTime={r.fecha.toISOString()} className="text-sm text-texto-suave">
                  {fechaCorta(r.fecha)}
                </time>
              </div>
              {r.texto ? (
                <p className="mt-1 leading-relaxed break-words whitespace-pre-line">{r.texto}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
