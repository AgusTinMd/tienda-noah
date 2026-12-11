"use client";

import { useId, useState } from "react";
import { Estrella } from "./Estrellas";

const NOMBRES = ["", "Malo", "Regular", "Bueno", "Muy bueno", "Excelente"];

/**
 * Elegir de 1 a 5 estrellas. Son radios nativos (se navegan con las flechas y se anuncian como
 * "3 de 5 estrellas"); el dibujo se llena hasta la elegida, o hasta la que tiene el mouse encima.
 */
export function ElegirPuntaje({
  valor,
  alCambiar,
  error,
  etiqueta = "Tu puntaje",
}: {
  valor: number | null;
  alCambiar: (puntaje: number) => void;
  error?: string;
  etiqueta?: string;
}) {
  const id = useId();
  const [encima, setEncima] = useState<number | null>(null);
  const mostrado = encima ?? valor ?? 0;
  return (
    <fieldset
      aria-describedby={error ? `${id}-error` : undefined}
      className="flex flex-col gap-1.5"
    >
      <legend className="text-sm font-extrabold">{etiqueta}</legend>
      <div className="flex items-center gap-3" onMouseLeave={() => setEncima(null)}>
        <div className="flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              onMouseEnter={() => setEncima(n)}
              className="relative grid size-11 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-texto"
            >
              <input
                type="radio"
                name={`${id}-puntaje`}
                value={n}
                checked={valor === n}
                onChange={() => alCambiar(n)}
                className="peer absolute inset-0 cursor-pointer opacity-0"
              />
              <span className="sr-only">
                {n} de 5 estrellas, {NOMBRES[n].toLowerCase()}
              </span>
              <Estrella lleno={mostrado >= n ? 1 : 0} tamanio={32} />
            </label>
          ))}
        </div>
        <span aria-hidden="true" className="text-sm font-extrabold text-texto-suave">
          {mostrado ? NOMBRES[mostrado] : ""}
        </span>
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm font-bold text-error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
