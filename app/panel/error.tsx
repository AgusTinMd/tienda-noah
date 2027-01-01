"use client";

import { useEffect } from "react";
import { Boton } from "@/componentes/Boton";

/**
 * Si una sección del panel falla al cargar (p. ej. la base no responde), el error queda en el
 * lugar de la sección y el menú del panel (layout) sigue a mano.
 */
export default function ErrorPanel({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl px-4 pt-8 md:px-10">
      <div role="alert" className="rounded-campo bg-error-claro px-4 py-3 text-error">
        <p className="font-extrabold">No pudimos cargar esta sección.</p>
        <p className="mt-1 leading-relaxed">Probá de nuevo en un rato o andá a otra sección.</p>
      </div>
      <Boton variante="contorno" className="mt-4" onClick={() => retry()}>
        Probar de nuevo
      </Boton>
    </div>
  );
}
