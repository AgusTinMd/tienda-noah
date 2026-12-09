"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { salir } from "@/app/acciones/cuenta";
import { Boton } from "@/componentes/Boton";

/**
 * Cierra la sesión y vuelve al inicio. "enlace" es el estilo del encabezado; "boton", el del menú
 * del celular y de Mi cuenta.
 */
export function BotonSalir({ estilo = "boton" }: { estilo?: "boton" | "enlace" }) {
  const router = useRouter();
  const [saliendo, iniciar] = useTransition();
  const [fallo, setFallo] = useState(false);

  function cerrarSesion() {
    setFallo(false);
    iniciar(async () => {
      try {
        await salir();
      } catch {
        setFallo(true);
        return;
      }
      router.push("/");
      router.refresh();
    });
  }

  const texto = saliendo ? "Saliendo…" : "Salir";
  return (
    <>
      {estilo === "enlace" ? (
        <button
          type="button"
          onClick={cerrarSesion}
          disabled={saliendo}
          className="py-2 font-extrabold text-texto-suave underline underline-offset-4 hover:text-comprar disabled:cursor-wait"
        >
          {texto}
        </button>
      ) : (
        <Boton variante="contorno" ancho onClick={cerrarSesion} disabled={saliendo}>
          {texto}
        </Boton>
      )}
      <span role="alert" className="text-sm font-bold text-error empty:hidden">
        {fallo ? "No pudimos cerrar la sesión. Probá de nuevo." : null}
      </span>
    </>
  );
}
