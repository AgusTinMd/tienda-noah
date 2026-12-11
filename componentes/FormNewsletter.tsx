"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { Boton } from "./Boton";
import { unir } from "./clases";
import { Campo } from "./Campo";
import {
  MAXIMO_NOMBRE_NEWSLETTER,
  revisarSuscripcion,
  type CampoSuscripcion,
  type DatosSuscripcionNewsletter,
  type OrigenSuscripcion,
  type ResultadoSuscribirNewsletter,
} from "./newsletter";

const FALLA = "Algo falló de nuestro lado. Probá de nuevo en un rato.";

/**
 * Suscripción al newsletter (portada, pie y mail club). Sin lógica propia: recibe la acción del
 * servidor por `suscribir`. Mientras no esté conectada, no envía nada y lo avisa.
 *
 * Alta con doble confirmación: si sale bien, el formulario se cambia por "Te mandamos un email
 * para confirmar". Los errores se marcan en su campo y el foco va al primero.
 */
export function FormNewsletter({
  titulo = "Novedades por mail",
  texto,
  suscribir,
  origen = "portada",
  horizontal = false,
  className,
}: {
  titulo?: string;
  texto?: string;
  /** suscribirNewsletter de app/acciones/newsletter.ts (la vista previa pasa otra). */
  suscribir?: (datos: DatosSuscripcionNewsletter) => Promise<ResultadoSuscribirNewsletter>;
  /** Desde dónde se anota: se guarda con el consentimiento. */
  origen?: OrigenSuscripcion;
  /** Campos y botón en una fila (escritorio). */
  horizontal?: boolean;
  className?: string;
}) {
  const id = useId();
  const [enCurso, iniciar] = useTransition();
  const [errores, setErrores] = useState<Partial<Record<CampoSuscripcion, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [enviadoA, setEnviadoA] = useState<string | null>(null);

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const enfocarError = () =>
      requestAnimationFrame(() =>
        formulario.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
    const leidos = new FormData(formulario);
    const datos = {
      email: String(leidos.get("email") ?? "").trim(),
      nombre: String(leidos.get("nombre") ?? "").trim(),
      origen,
    } satisfies DatosSuscripcionNewsletter;
    setError(null);
    const e = revisarSuscripcion(datos);
    setErrores(e);
    if (Object.keys(e).length > 0) return enfocarError();
    if (!suscribir) {
      setError("Todavía no está conectado: no se envió nada.");
      return;
    }
    iniciar(async () => {
      const r = await suscribir(datos).catch(() => null);
      if (!r) return setError(FALLA);
      if (!r.ok) {
        if (r.error === "email_invalido") {
          setErrores({ email: r.mensaje });
          enfocarError();
        } else setError(r.mensaje);
        return;
      }
      setEnviadoA(datos.email);
    });
  }

  return (
    <section
      aria-labelledby={`${id}-titulo`}
      className={unir("rounded-tarjeta bg-retrato p-4 text-texto contorno", className)}
    >
      <h2 id={`${id}-titulo`} className="text-xl">
        {titulo}
      </h2>
      {enviadoA ? (
        <div role="status" className="mt-2">
          <p className="font-extrabold">Te mandamos un email para confirmar.</p>
          <p className="mt-1 text-sm leading-relaxed">
            Abrilo en <strong className="break-words">{enviadoA}</strong> y tocá “Confirmar
            suscripción”. Si no lo ves, fijate en spam o promociones.
          </p>
        </div>
      ) : (
        <>
          {texto ? <p className="mt-1.5 text-sm leading-relaxed">{texto}</p> : null}
          <form onSubmit={alEnviar} noValidate>
            <div
              className={unir(
                "mt-3 flex gap-2",
                horizontal ? "flex-col sm:flex-row sm:items-start" : "flex-col",
              )}
            >
              <Campo
                etiqueta="Tu email"
                etiquetaOculta
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="Tu email"
                required
                error={errores.email}
                className="flex-1"
              />
              <Campo
                etiqueta="Tu nombre (opcional)"
                etiquetaOculta
                name="nombre"
                autoComplete="given-name"
                placeholder="Tu nombre (opcional)"
                maxLength={MAXIMO_NOMBRE_NEWSLETTER}
                error={errores.nombre}
                className="flex-1"
              />
              <Boton
                type="submit"
                variante="oscuro"
                disabled={enCurso}
                className={horizontal ? "sm:self-start" : "w-full"}
              >
                {enCurso ? "Mandando…" : "Suscribirme"}
              </Boton>
            </div>
            <p className="mt-2 text-xs leading-snug">
              Te llega un mail para confirmar. Te podés dar de baja con un clic.
            </p>
            <p role="alert" className="mt-1 text-xs font-bold text-error empty:hidden">
              {error}
            </p>
          </form>
        </>
      )}
    </section>
  );
}
