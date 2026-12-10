"use client";

import { useId } from "react";

/** Interruptor de sí o no, con su nombre y una ayuda opcional. */
export function Interruptor({
  etiqueta,
  ayuda,
  activo,
  cambiar,
  etiquetaOculta = false,
  deshabilitado = false,
}: {
  etiqueta: string;
  ayuda?: string;
  activo: boolean;
  cambiar: (activo: boolean) => void;
  etiquetaOculta?: boolean;
  deshabilitado?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-3">
      <span className={etiquetaOculta ? "sr-only" : "min-w-0 flex-1"}>
        <span id={`${id}-etiqueta`} className="block font-extrabold">
          {etiqueta}
        </span>
        {ayuda ? (
          <span id={`${id}-ayuda`} className="block text-sm text-texto-suave">
            {ayuda}
          </span>
        ) : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={activo}
        aria-labelledby={`${id}-etiqueta`}
        aria-describedby={ayuda ? `${id}-ayuda` : undefined}
        disabled={deshabilitado}
        onClick={() => cambiar(!activo)}
        className="group relative inline-flex h-8 w-14 shrink-0 items-center rounded-full bg-deshabilitado contorno-interno transition-colors aria-checked:bg-exito disabled:opacity-50"
      >
        <span className="ml-1 size-6 rounded-full bg-fondo contorno-interno transition-transform group-aria-checked:translate-x-6" />
      </button>
    </div>
  );
}
