"use client";

import { useState, useTransition } from "react";
import type { ResultadoConfirmarEmail } from "@/app/acciones/tipos";
import { Boton } from "@/componentes/Boton";
import { hrefCuenta } from "../navegacion";
import { LinkVencido } from "./Recuperar";

/** El link no sirve (venció o ya se usó): se pide otro desde la cuenta. */
export function ConfirmacionVencida() {
  return (
    <>
      <h1 className="text-[1.75rem] md:text-4xl">No pudimos confirmar tu email</h1>
      <div className="mt-4">
        <LinkVencido pedirOtro={false} />
      </div>
      <p className="mt-3 leading-relaxed">Entrá a tu cuenta y pedí otro con “Mandarme el link”.</p>
      <Boton href={hrefCuenta} className="mt-4">
        Ir a mi cuenta
      </Boton>
    </>
  );
}

/**
 * Confirmar el email con un botón. El link se gasta recién al tocarlo (POST), no al abrir la
 * página: así un escáner de links del correo no lo invalida antes que la persona.
 */
export function ConfirmarEmail({
  token,
  confirmar,
}: {
  token: string;
  confirmar: (token: string) => Promise<ResultadoConfirmarEmail>;
}) {
  const [enCurso, iniciar] = useTransition();
  const [estado, setEstado] = useState<"pendiente" | "confirmado" | "vencido">("pendiente");
  const [error, setError] = useState<string | null>(null);

  function alConfirmar() {
    setError(null);
    iniciar(async () => {
      const r = await confirmar(token).catch(() => null);
      if (!r) setError("Algo falló de nuestro lado. Probá de nuevo en un rato.");
      else setEstado(r.ok ? "confirmado" : "vencido");
    });
  }

  if (estado === "vencido") return <ConfirmacionVencida />;
  if (estado === "confirmado") {
    return (
      <>
        <h1 className="text-[1.75rem] md:text-4xl">Email confirmado</h1>
        <p role="status" className="mt-2 mb-5 leading-relaxed">
          Listo, ya sabemos que ese email es tuyo. Gracias.
        </p>
        <Boton href={hrefCuenta}>Ir a mi cuenta</Boton>
      </>
    );
  }
  return (
    <>
      <h1 className="text-[1.75rem] md:text-4xl">Confirmá tu email</h1>
      <p className="mt-2 mb-5 leading-relaxed">
        Tocá el botón para confirmar que este email es tuyo.
      </p>
      <Boton onClick={alConfirmar} disabled={enCurso}>
        {enCurso ? "Confirmando…" : "Confirmar mi email"}
      </Boton>
      {error ? (
        <p role="alert" className="mt-3 font-bold text-error">
          {error}
        </p>
      ) : null}
    </>
  );
}
