"use client";

import { useState, useTransition } from "react";
import { pagarConMercadoPago } from "@/app/acciones/checkout";
import { Boton } from "@/componentes/Boton";

/** Pide otra vez el link de Checkout Pro y lleva a Mercado Pago. */
export function PagarMercadoPago({
  token,
  texto = "Pagar con Mercado Pago",
}: {
  token: string;
  texto?: string;
}) {
  const [error, setError] = useState("");
  const [cargando, iniciar] = useTransition();
  const [saliendo, setSaliendo] = useState(false);

  function pagar() {
    setError("");
    iniciar(async () => {
      try {
        const resultado = await pagarConMercadoPago(token);
        if (resultado.ok) {
          setSaliendo(true);
          window.location.assign(resultado.urlPago);
        } else setError(resultado.mensaje);
      } catch {
        setError("Mercado Pago no respondió. Probá de nuevo en un rato.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Boton
        type="button"
        ancho
        onClick={pagar}
        disabled={cargando || saliendo}
        aria-busy={cargando || saliendo}
      >
        {saliendo ? "Te llevamos a Mercado Pago…" : cargando ? "Un momento…" : texto}
      </Boton>
      <p role="alert" className="text-sm font-bold text-error empty:hidden">
        {error}
      </p>
    </div>
  );
}
