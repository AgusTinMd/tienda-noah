"use client";

import { useId } from "react";
import { unir } from "./clases";
import type { EmpresaEnvio, OpcionEnvio } from "@/app/acciones/tipos";
import { textoPlazo } from "./envio";
import { formatearPrecio } from "./formato";

const precio = (costo: number) => (costo === 0 ? "Gratis" : formatearPrecio(costo));

/**
 * Con qué empresa se manda el pedido. Con varias opciones, radios nativos (se recorren con las
 * flechas); con una sola, la muestra sin elegir. La elegida viaja en el campo `name`.
 */
export function ElegirEnvio({
  opciones,
  elegida,
  alElegir,
  name = "empresaEnvio",
  destino,
}: {
  opciones: readonly OpcionEnvio[];
  elegida: EmpresaEnvio | null;
  alElegir: (empresa: EmpresaEnvio) => void;
  name?: string;
  /** Para el título, p. ej. "Tucumán, CP 4000". */
  destino?: string;
}) {
  const id = useId();
  if (opciones.length === 0) return null;

  if (opciones.length === 1) {
    const o = opciones[0];
    return (
      <div className="rounded-2xl bg-banda p-4">
        <input type="hidden" name={name} value={o.empresa} />
        <p className="flex items-baseline justify-between gap-3">
          <span className="font-extrabold">{o.nombreEmpresa}</span>
          <span className="font-extrabold">{precio(o.costo)}</span>
        </p>
        <p className="text-sm text-texto-suave">
          {[textoPlazo(o.plazoEstimado), destino ? `A ${destino}` : ""].filter(Boolean).join(". ")}
          {o.plazoEstimado || destino ? ". " : ""}Un solo envío por pedido.
        </p>
      </div>
    );
  }

  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={`${id}-ayuda`}>
      <legend className="mb-1 font-extrabold">¿Con qué empresa te lo mandamos?</legend>
      <p id={`${id}-ayuda`} className="mb-1 text-sm text-texto-suave">
        {destino ? `Precios para ${destino}. ` : ""}Un solo envío por pedido.
      </p>
      {opciones.map((o) => {
        const plazo = textoPlazo(o.plazoEstimado);
        return (
          <label
            key={o.empresa}
            className={unir(
              "flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl bg-fondo p-4 contorno",
              "has-[:checked]:bg-acento-claro has-[:focus-visible]:anillo-foco",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.empresa}
              checked={elegida === o.empresa}
              onChange={() => alElegir(o.empresa)}
              className="size-5 shrink-0 accent-oscuro"
            />
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold">{o.nombreEmpresa}</span>
              {plazo ? <span className="block text-sm text-texto-suave">{plazo}</span> : null}
            </span>
            <span className="font-extrabold">{precio(o.costo)}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
