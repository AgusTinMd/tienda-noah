"use client";

import { useId } from "react";
import type { Formato } from "@/core/catalogo/tipos";
import { unir } from "./clases";
import { formatearPrecio } from "./formato";

export interface OpcionFormato {
  formato: Formato;
  /** "Papel A5", "PNG digital". */
  etiqueta: string;
  /** Línea chica debajo: "Va por correo", "Se descarga al pagar". */
  detalle?: string;
  precio?: number | null;
  disponible: boolean;
}

/**
 * Elegir entre físico y digital. Son radios nativos (se navegan con flechas); la opción agotada
 * queda deshabilitada y lo dice en el texto, no solo con el color.
 */
export function SelectorFormato({
  opciones,
  name = "formato",
  valor,
  valorInicial,
  alCambiar,
  error,
  leyenda = "Formato",
}: {
  opciones: OpcionFormato[];
  name?: string;
  /** Controlado. */
  valor?: Formato;
  /** No controlado: la opción marcada al empezar. */
  valorInicial?: Formato;
  alCambiar?: (formato: Formato) => void;
  error?: string;
  leyenda?: string;
}) {
  const id = useId();
  const idError = `${id}-error`;
  const inicial = valorInicial ?? opciones.find((opcion) => opcion.disponible)?.formato;

  return (
    <fieldset aria-describedby={error ? idError : undefined}>
      <legend className="mb-2 text-sm font-extrabold">{leyenda}</legend>
      <div className="grid grid-cols-2 gap-2">
        {opciones.map((opcion) => {
          const idOpcion = `${id}-${opcion.formato}`;
          return (
            <label
              key={opcion.formato}
              htmlFor={idOpcion}
              className={unir(
                "relative flex min-h-14 flex-col items-center justify-center rounded-2xl px-3 py-2 text-center leading-tight",
                opcion.disponible
                  ? "cursor-pointer contorno bg-fondo hover:bg-acento-claro has-[:checked]:bg-acento"
                  : "cursor-not-allowed border-[2.5px] border-dashed border-texto-suave text-texto-suave",
                "has-[:focus-visible]:anillo-foco",
                error && opcion.disponible && "border-error",
              )}
            >
              <input
                id={idOpcion}
                type="radio"
                name={name}
                value={opcion.formato}
                disabled={!opcion.disponible}
                {...(valor !== undefined
                  ? {
                      checked: valor === opcion.formato,
                      onChange: () => alCambiar?.(opcion.formato),
                    }
                  : {
                      defaultChecked: inicial === opcion.formato,
                      onChange: () => alCambiar?.(opcion.formato),
                    })}
                className="sr-only"
              />
              <span className="text-sm font-extrabold">{opcion.etiqueta}</span>
              {opcion.disponible ? (
                <>
                  {opcion.detalle ? (
                    <span className="text-xs font-semibold">{opcion.detalle}</span>
                  ) : null}
                  {opcion.precio != null ? (
                    <span className="text-xs font-extrabold">{formatearPrecio(opcion.precio)}</span>
                  ) : null}
                </>
              ) : (
                <span className="text-xs font-semibold">Agotado</span>
              )}
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={idError} className="mt-2 text-sm font-bold text-error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
