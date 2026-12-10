"use client";

import { useState } from "react";

/** Un dato para copiar (alias, CBU): etiqueta, valor y botón "Copiar". */
export function DatoCopiable({
  etiqueta,
  valor,
  copiable = true,
}: {
  etiqueta: string;
  valor: string;
  copiable?: boolean;
}) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 border-b-2 border-banda py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm text-texto-suave">{etiqueta}</p>
        <p className="font-extrabold break-all">{valor}</p>
      </div>
      {copiable ? (
        <button
          type="button"
          onClick={copiar}
          className="min-h-10 shrink-0 rounded-full px-4 text-sm font-extrabold contorno-interno hover:bg-banda"
        >
          <span aria-live="polite">{copiado ? "¡Copiado!" : "Copiar"}</span>
          <span className="sr-only"> {etiqueta.toLowerCase()}</span>
        </button>
      ) : null}
    </div>
  );
}
