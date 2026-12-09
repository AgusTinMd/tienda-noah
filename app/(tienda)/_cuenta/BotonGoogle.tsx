"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { Boton } from "@/componentes/Boton";
import { LogoGoogle } from "@/componentes/iconos";

/** Ingresa (o crea la cuenta) con Google. Auth.js lleva a Google y vuelve a `destino`. */
export function BotonGoogle({ texto, destino }: { texto: string; destino: string }) {
  const [yendo, setYendo] = useState(false);
  const [fallo, setFallo] = useState(false);

  async function irAGoogle() {
    setFallo(false);
    setYendo(true);
    try {
      await signIn("google", { callbackUrl: destino });
    } catch {
      setFallo(true);
      setYendo(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Boton variante="contorno" ancho icono={<LogoGoogle />} onClick={irAGoogle} disabled={yendo}>
        {yendo ? "Yendo a Google…" : texto}
      </Boton>
      <p role="alert" className="text-sm font-bold text-error empty:hidden">
        {fallo ? "No pudimos conectar con Google. Probá de nuevo." : null}
      </p>
    </div>
  );
}

/** Separador entre el botón de Google y el formulario con email. */
export function SeparadorEmail() {
  return (
    <div className="my-4 flex items-center gap-3 text-sm text-texto-suave" aria-hidden="true">
      <span className="h-0.5 flex-1 bg-banda" />o con tu email
      <span className="h-0.5 flex-1 bg-banda" />
    </div>
  );
}
