"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useTransition } from "react";
import type { Formato } from "@/core/catalogo/tipos";
import { unir } from "./clases";
import { formatearPrecio } from "./formato";
import { Insignia } from "./Insignia";

/** Resultado de cambiar una línea: bien, o el texto del error para mostrar. */
export type ResultadoLinea = { ok: true } | { ok: false; mensaje: string };

/** Lo que la fila necesita de una línea del carrito (la forma de `verCarrito().lineas`). */
export interface DatosFilaCarrito {
  nombre: string;
  formato: Formato;
  cantidad: number;
  href: string | null;
  imagen: { url: string; alt: string } | null;
  precioUnitario: number;
  subtotal: number;
  estado: "ok" | "agotado" | "no_disponible" | "stock_insuficiente";
  stockDisponible: number | null;
  precioAnterior: number | null;
}

const textoFormato: Record<Formato, string> = {
  fisico: "Físico, va por correo",
  digital: "PNG digital, se descarga al pagar",
};

const botonRedondo =
  "flex size-10 items-center justify-center rounded-full text-lg font-extrabold text-texto contorno-interno hover:bg-banda disabled:cursor-not-allowed disabled:opacity-40";

/**
 * Una línea del carrito: foto, nombre, formato, cantidad y precio. Sin lógica propia: cambiar la
 * cantidad y quitar llegan por `alCambiarCantidad` y `alQuitar`.
 */
export function FilaCarrito({
  linea,
  alCambiarCantidad,
  alQuitar,
  maximo = 99,
}: {
  linea: DatosFilaCarrito;
  alCambiarCantidad: (cantidad: number) => Promise<ResultadoLinea>;
  alQuitar: () => Promise<ResultadoLinea>;
  maximo?: number;
}) {
  const [error, setError] = useState("");
  const [enviando, iniciar] = useTransition();
  const conProblema = linea.estado === "agotado" || linea.estado === "no_disponible";

  function ejecutar(accion: () => Promise<ResultadoLinea>) {
    setError("");
    iniciar(async () => {
      try {
        const resultado = await accion();
        if (!resultado.ok) setError(resultado.mensaje);
      } catch {
        setError("No pudimos actualizar el carrito. Probá de nuevo.");
      }
    });
  }

  return (
    <li
      aria-busy={enviando}
      className={unir(
        "flex gap-3 border-b-2 border-banda py-4 last:border-b-0 sm:gap-4",
        enviando && "opacity-60",
      )}
    >
      <div
        className={unir(
          "relative size-20 shrink-0 overflow-hidden rounded-xl border-2 border-contorno bg-destacado sm:size-24",
          conProblema && "opacity-60",
        )}
      >
        {linea.imagen ? (
          <Image
            src={linea.imagen.url}
            alt={linea.imagen.alt}
            fill
            sizes="96px"
            className="object-contain p-1.5"
          />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <p className="font-extrabold leading-snug">
            {linea.href ? (
              <Link href={linea.href} className="text-texto no-underline hover:underline">
                {linea.nombre}
              </Link>
            ) : (
              linea.nombre
            )}
          </p>
          <button
            type="button"
            onClick={() => ejecutar(alQuitar)}
            disabled={enviando}
            className="-mt-1 shrink-0 rounded-full px-2 py-1 text-sm font-extrabold text-texto-suave underline hover:text-comprar"
          >
            Quitar<span className="sr-only"> {linea.nombre}</span>
          </button>
        </div>
        <p className="text-sm text-texto-suave">{textoFormato[linea.formato]}</p>
        {conProblema ? (
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm font-bold">
            <Insignia tono="agotado">
              {linea.estado === "agotado" ? "Agotado" : "Ya no está a la venta"}
            </Insignia>
            Quitalo para seguir con la compra.
          </p>
        ) : null}
        {linea.estado === "stock_insuficiente" && linea.stockDisponible !== null ? (
          <p className="mt-1 text-sm font-bold text-error">
            {linea.stockDisponible === 1
              ? "Queda 1 unidad: bajá la cantidad para seguir."
              : `Quedan ${linea.stockDisponible} unidades: bajá la cantidad para seguir.`}
          </p>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          {linea.formato === "fisico" && !conProblema ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={`Restar uno de ${linea.nombre}`}
                className={botonRedondo}
                disabled={enviando || linea.cantidad <= 1}
                onClick={() => ejecutar(() => alCambiarCantidad(linea.cantidad - 1))}
              >
                −
              </button>
              <span className="min-w-6 text-center font-extrabold" aria-live="polite">
                <span className="sr-only">Cantidad: </span>
                {linea.cantidad}
              </span>
              <button
                type="button"
                aria-label={`Sumar uno de ${linea.nombre}`}
                className={botonRedondo}
                disabled={
                  enviando ||
                  linea.cantidad >= maximo ||
                  (linea.stockDisponible !== null && linea.cantidad >= linea.stockDisponible)
                }
                onClick={() => ejecutar(() => alCambiarCantidad(linea.cantidad + 1))}
              >
                +
              </button>
            </div>
          ) : (
            <span className="text-sm text-texto-suave">
              {linea.formato === "digital" ? "1 descarga" : `Cantidad: ${linea.cantidad}`}
            </span>
          )}
          <p className="text-right">
            {linea.precioAnterior !== null ? (
              <span className="block text-xs text-texto-suave">
                Antes <s>{formatearPrecio(linea.precioAnterior)}</s>, ahora{" "}
                {formatearPrecio(linea.precioUnitario)} c/u
              </span>
            ) : null}
            <span className="font-extrabold">{formatearPrecio(linea.subtotal)}</span>
          </p>
        </div>
        <p role="status" className="text-sm font-bold text-error empty:hidden">
          {error}
        </p>
      </div>
    </li>
  );
}
