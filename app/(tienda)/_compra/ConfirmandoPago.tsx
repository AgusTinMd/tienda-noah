"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Mientras llega el aviso de Mercado Pago (webhook), vuelve a leer el pedido cada unos segundos.
 * Cuando el estado cambia, la página deja de mostrar este componente.
 */
export function ConfirmandoPago({
  cadaMs = 4000,
  intentos = 15,
}: {
  cadaMs?: number;
  intentos?: number;
}) {
  const router = useRouter();
  const [vueltas, setVueltas] = useState(0);
  const agotado = vueltas >= intentos;

  useEffect(() => {
    if (agotado) return;
    const espera = window.setTimeout(() => {
      router.refresh();
      setVueltas((n) => n + 1);
    }, cadaMs);
    return () => window.clearTimeout(espera);
  }, [vueltas, agotado, cadaMs, router]);

  return (
    <p role="status" aria-live="polite" className="text-sm">
      {agotado ? (
        <>
          Está tardando más de lo normal. No hace falta que pagues de nuevo: podés volver a esta
          página más tarde para ver si se confirmó.{" "}
          <button type="button" className="font-extrabold underline" onClick={() => setVueltas(0)}>
            Volver a consultar
          </button>
        </>
      ) : (
        "Esto tarda unos segundos. No cierres esta página."
      )}
    </p>
  );
}
