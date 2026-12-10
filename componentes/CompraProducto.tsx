"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { Formato } from "@/core/catalogo/tipos";
import { Boton } from "./Boton";
import { SelectorFormato, type OpcionFormato } from "./SelectorFormato";

/** Lo que devuelve la acción de agregar: si salió bien o el texto del error para mostrar. */
export type ResultadoAgregar = { ok: true } | { ok: false; mensaje: string };

/**
 * Elegir formato y agregar al carrito. Sin lógica propia: la acción llega por `accion`
 * (recibe el formato elegido). Mientras no esté conectada, el botón queda deshabilitado.
 */
export function CompraProducto({
  opciones,
  accion,
  textoBoton = "Agregar al carrito",
  hrefCarrito,
}: {
  opciones: OpcionFormato[];
  accion?: (formato: Formato) => Promise<ResultadoAgregar>;
  textoBoton?: string;
  /** Si se pasa, al agregar aparece el enlace para ir al carrito. */
  hrefCarrito?: string;
}) {
  const disponibles = opciones.filter((opcion) => opcion.disponible);
  const [formato, setFormato] = useState<Formato | undefined>(disponibles[0]?.formato);
  const [resultado, setResultado] = useState<ResultadoAgregar | null>(null);
  const [enviando, iniciar] = useTransition();
  const agotado = disponibles.length === 0;

  function agregar() {
    if (!formato || !accion) return;
    setResultado(null);
    iniciar(async () => {
      try {
        setResultado(await accion(formato));
      } catch {
        setResultado({ ok: false, mensaje: "No pudimos agregarlo. Probá de nuevo en un rato." });
      }
    });
  }

  return (
    <div className="flex max-w-[520px] flex-col gap-3">
      {opciones.length > 1 ? (
        <SelectorFormato
          opciones={opciones}
          valor={formato}
          alCambiar={(nuevo) => {
            setFormato(nuevo);
            setResultado(null);
          }}
        />
      ) : null}
      <Boton
        type="button"
        ancho
        disabled={agotado || !accion || !formato || enviando}
        aria-busy={enviando}
        onClick={agregar}
      >
        {agotado ? "Agotado" : enviando ? "Agregando…" : textoBoton}
      </Boton>
      <div role="status" aria-live="polite" className="empty:hidden">
        {resultado?.ok ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-campo bg-exito px-4 py-3 text-sm font-extrabold">
            ¡Listo! Lo agregaste al carrito.
            {hrefCarrito ? (
              <Link href={hrefCarrito} className="text-texto">
                Ver el carrito
              </Link>
            ) : null}
          </p>
        ) : resultado ? (
          <p className="rounded-campo bg-error-claro px-4 py-3 text-sm font-bold text-error">
            {resultado.mensaje}
          </p>
        ) : null}
      </div>
      {!agotado && !accion ? (
        <p className="text-sm text-texto-suave">Muy pronto vas a poder comprar desde acá.</p>
      ) : null}
    </div>
  );
}
