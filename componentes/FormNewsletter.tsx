"use client";

import { useState, type FormEvent } from "react";
import { Boton } from "./Boton";
import { unir } from "./clases";
import { Campo } from "./Campo";

/**
 * Suscripción al newsletter. Sin lógica propia: recibe la acción del servidor por `accion`.
 * Mientras no esté conectada, no envía nada y lo avisa.
 */
export function FormNewsletter({
  titulo = "Novedades por mail",
  texto,
  accion,
  horizontal = false,
  className,
}: {
  titulo?: string;
  texto?: string;
  accion?: (datos: FormData) => void | Promise<void>;
  /** Campo y botón en una fila (escritorio). */
  horizontal?: boolean;
  className?: string;
}) {
  const [aviso, setAviso] = useState("");

  function sinConectar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setAviso("Todavía no está conectado: no se envió nada.");
  }

  return (
    <form
      action={accion}
      onSubmit={accion ? undefined : sinConectar}
      className={unir("rounded-tarjeta bg-retrato p-4 text-texto contorno", className)}
    >
      <h2 className="text-xl">{titulo}</h2>
      {texto ? <p className="mt-1.5 text-sm leading-relaxed">{texto}</p> : null}
      <div className={unir("mt-3 flex gap-2", horizontal ? "flex-row items-end" : "flex-col")}>
        <Campo
          etiqueta="Tu email"
          etiquetaOculta
          name="email"
          type="email"
          autoComplete="email"
          placeholder="Tu email"
          required
          className="flex-1"
        />
        <Boton type="submit" variante="oscuro" className={horizontal ? "" : "w-full"}>
          Suscribirme
        </Boton>
      </div>
      <p className="mt-2 text-xs leading-snug">
        Te llega un mail para confirmar. Te podés dar de baja con un clic.
      </p>
      <p role="status" className="mt-1 text-xs font-bold empty:hidden">
        {aviso}
      </p>
    </form>
  );
}
