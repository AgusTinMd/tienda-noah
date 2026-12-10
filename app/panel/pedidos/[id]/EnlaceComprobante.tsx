"use client";

import { useEffect, useState, useTransition } from "react";
import { linkComprobante } from "@/app/acciones/panel/pedidos";

/**
 * Link al comprobante. El link firmado dura unos minutos: cuando vence, el botón pide uno nuevo
 * en vez de abrir una página de error.
 */
export function EnlaceComprobante({
  pedidoId,
  comprobanteId,
  url: urlInicial,
  duracionSegundos,
  texto = "Ver comprobante",
}: {
  pedidoId: string;
  /** Solo para los comprobantes rechazados. */
  comprobanteId?: string;
  url: string | null;
  duracionSegundos: number;
  texto?: string;
}) {
  const [url, setUrl] = useState(urlInicial);
  const [vencido, setVencido] = useState(urlInicial === null);
  const [error, setError] = useState<string | null>(null);
  const [pidiendo, iniciar] = useTransition();

  useEffect(() => {
    if (!url) return;
    // Un margen de 15 segundos para no abrir un link que vence mientras carga.
    const t = window.setTimeout(() => setVencido(true), Math.max(0, duracionSegundos - 15) * 1000);
    return () => window.clearTimeout(t);
  }, [url, duracionSegundos]);

  function renovar() {
    setError(null);
    iniciar(async () => {
      const r = await linkComprobante(pedidoId, comprobanteId).catch(() => null);
      if (!r) return setError("No pudimos cargar el comprobante. Probá de nuevo.");
      if (!r.ok) return setError(r.mensaje);
      setUrl(r.url);
      setVencido(false);
    });
  }

  const clases =
    "inline-flex min-h-11 items-center justify-center rounded-full bg-fondo px-4 text-sm font-extrabold no-underline contorno-interno hover:bg-banda";

  return (
    <span className="inline-flex flex-col items-start gap-1">
      {vencido || !url ? (
        <button type="button" onClick={renovar} disabled={pidiendo} className={clases}>
          {pidiendo ? "Cargando…" : texto}
        </button>
      ) : (
        <a href={url} target="_blank" rel="noreferrer" className={clases}>
          {texto}
          <span className="sr-only"> (se abre en otra pestaña)</span>
        </a>
      )}
      <span role="alert" className="text-sm font-bold text-error empty:hidden">
        {error}
      </span>
    </span>
  );
}
