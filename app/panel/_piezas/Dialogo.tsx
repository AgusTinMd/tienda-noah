"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * Ventana de confirmación con <dialog>: atrapa el foco, se cierra con Escape y devuelve el foco
 * al botón que la abrió. En el celular sale desde abajo, como en las maquetas.
 */
export function Dialogo({
  abierto,
  alCerrar,
  titulo,
  children,
}: {
  abierto: boolean;
  alCerrar: () => void;
  titulo: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onClose={alCerrar}
      className="m-0 mt-auto w-full max-w-none rounded-t-[1.75rem] border-t-[length:var(--marca-contorno)] border-contorno bg-fondo p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-texto backdrop:bg-[rgb(74_46_30/0.5)] md:m-auto md:max-w-lg md:rounded-grande md:p-7 md:contorno"
    >
      <h2 id={idTitulo} className="text-[1.4rem] md:text-2xl">
        {titulo}
      </h2>
      {children}
    </dialog>
  );
}
