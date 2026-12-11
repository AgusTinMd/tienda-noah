"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { REGLAS_CONTRASENIA } from "@/app/acciones/tipos";
import { Boton } from "@/componentes/Boton";
import { Campo } from "@/componentes/Campo";
import type { AccionesMisDatos } from "../cuenta/tipos";
import { hrefRecuperar } from "../navegacion";
import { revisarContraseniaNueva } from "./contrasenia";

const FALLA = "Algo falló de nuestro lado. Probá de nuevo en un rato.";
const MAXIMO_NOMBRE = 120;

const enfocarError = (formulario: HTMLFormElement) =>
  requestAnimationFrame(() =>
    formulario.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
  );

function Tarjeta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  const id = `titulo-${titulo.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="rounded-grande bg-fondo p-5 contorno md:p-6">
      <h2 id={id} className="text-2xl">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function Mensajes({ ok, error }: { ok: string | null; error: string | null }) {
  return (
    <>
      <p
        role="status"
        className="rounded-campo bg-retrato px-4 py-3 text-sm font-bold empty:hidden"
      >
        {ok}
      </p>
      <p
        role="alert"
        className="rounded-campo bg-error-claro px-4 py-3 text-sm font-bold text-error empty:hidden"
      >
        {error}
      </p>
    </>
  );
}

/** "Mis datos": el nombre (el email no se cambia) y la contraseña, pidiendo la actual. */
export function FormMisDatos({
  nombre: inicial,
  email,
  acciones,
}: {
  nombre: string;
  email: string;
  acciones: AccionesMisDatos;
}) {
  // Una cuenta solo de Google no tiene contraseña: se sabe cuando el servidor responde
  // sin_contrasenia, y ahí se ofrece "¿Olvidaste tu contraseña?" en lugar del formulario.
  const [sinContrasenia, setSinContrasenia] = useState(false);
  return (
    <div className="flex flex-col gap-6">
      <FormNombre inicial={inicial} email={email} cambiar={acciones.cambiarNombre} />
      {sinContrasenia ? (
        <Tarjeta titulo="Contraseña">
          <p role="status" className="mt-2 leading-relaxed">
            Entrás con Google, así que tu cuenta no tiene contraseña. Si querés una para entrar con
            tu email, pedila desde{" "}
            <Link href={hrefRecuperar} className="font-extrabold">
              ¿Olvidaste tu contraseña?
            </Link>
          </p>
        </Tarjeta>
      ) : (
        <FormContrasenia
          cambiar={acciones.cambiarContrasenia}
          alNoTener={() => setSinContrasenia(true)}
        />
      )}
    </div>
  );
}

function FormNombre({
  inicial,
  email,
  cambiar,
}: {
  inicial: string;
  email: string;
  cambiar: AccionesMisDatos["cambiarNombre"];
}) {
  const router = useRouter();
  const [enCurso, iniciar] = useTransition();
  const [nombre, setNombre] = useState(inicial);
  const [errorCampo, setErrorCampo] = useState<string | undefined>();
  const [ok, setOk] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    setOk(null);
    setError(null);
    const limpio = nombre.trim();
    const problema = !limpio
      ? "Escribí tu nombre."
      : limpio.length > MAXIMO_NOMBRE
        ? `Puede tener hasta ${MAXIMO_NOMBRE} caracteres.`
        : undefined;
    setErrorCampo(problema);
    if (problema) return enfocarError(formulario);
    iniciar(async () => {
      const r = await cambiar({ nombre: limpio }).catch(() => null);
      if (!r) return setError(FALLA);
      if (!r.ok) {
        if (r.error === "nombre_invalido") {
          setErrorCampo(r.mensaje);
          enfocarError(formulario);
        } else setError(r.mensaje);
        return;
      }
      setNombre(r.usuario.nombre);
      setOk("Listo: guardaste tu nombre.");
      router.refresh();
    });
  }

  return (
    <Tarjeta titulo="Mis datos">
      <form onSubmit={alEnviar} noValidate className="mt-4 flex flex-col gap-4">
        <Campo
          etiqueta="Nombre"
          name="nombre"
          autoComplete="name"
          value={nombre}
          onChange={(ev) => setNombre(ev.target.value)}
          maxLength={MAXIMO_NOMBRE}
          required
          error={errorCampo}
        />
        <div>
          <p className="text-sm font-extrabold">Email</p>
          <p className="break-words">{email}</p>
          <p className="text-sm text-texto-suave">Es con el que entrás: no se puede cambiar.</p>
        </div>
        <Mensajes ok={ok} error={error} />
        <Boton type="submit" disabled={enCurso} className="self-start">
          {enCurso ? "Guardando…" : "Guardar nombre"}
        </Boton>
      </form>
    </Tarjeta>
  );
}

type ErroresClave = Partial<Record<"actual" | "nueva" | "repetida", string>>;

function FormContrasenia({
  cambiar,
  alNoTener,
}: {
  cambiar: AccionesMisDatos["cambiarContrasenia"];
  alNoTener: () => void;
}) {
  const [enCurso, iniciar] = useTransition();
  const [errores, setErrores] = useState<ErroresClave>({});
  const [ok, setOk] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    const actual = String(datos.get("actual") ?? "");
    const nueva = String(datos.get("nueva") ?? "");
    const repetida = String(datos.get("repetida") ?? "");
    setOk(null);
    setError(null);
    const reglas = revisarContraseniaNueva(nueva, repetida);
    const e: ErroresClave = {
      actual: actual ? undefined : "Escribí tu contraseña actual.",
      nueva: reglas.contrasenia,
      repetida: reglas.repetida,
    };
    if (!e.nueva && actual && nueva === actual) e.nueva = "Tiene que ser distinta de la actual.";
    setErrores(e);
    if (e.actual || e.nueva || e.repetida) return enfocarError(formulario);
    iniciar(async () => {
      const r = await cambiar({ actual, nueva }).catch(() => null);
      if (!r) return setError(FALLA);
      if (!r.ok) {
        if (r.error === "sin_contrasenia") return alNoTener();
        const campo =
          r.error === "contrasenia_incorrecta"
            ? "actual"
            : r.error === "contrasenia_invalida"
              ? "nueva"
              : null;
        if (campo) {
          setErrores({ [campo]: r.mensaje });
          enfocarError(formulario);
        } else setError(r.mensaje);
        return;
      }
      formulario.reset();
      setErrores({});
      setOk("Listo: cambiaste tu contraseña.");
    });
  }

  return (
    <Tarjeta titulo="Contraseña">
      <form onSubmit={alEnviar} noValidate className="mt-4 flex flex-col gap-4">
        <Campo
          etiqueta="Contraseña actual"
          name="actual"
          type="password"
          autoComplete="current-password"
          required
          error={errores.actual}
        />
        <Campo
          etiqueta="Contraseña nueva"
          name="nueva"
          type="password"
          autoComplete="new-password"
          minLength={REGLAS_CONTRASENIA.minimo}
          placeholder={`Mínimo ${REGLAS_CONTRASENIA.minimo} caracteres`}
          required
          error={errores.nueva}
        />
        <Campo
          etiqueta="Repetila"
          name="repetida"
          type="password"
          autoComplete="new-password"
          required
          error={errores.repetida}
        />
        <Mensajes ok={ok} error={error} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Boton type="submit" disabled={enCurso}>
            {enCurso ? "Guardando…" : "Cambiar contraseña"}
          </Boton>
          <Link href={hrefRecuperar} className="text-sm font-extrabold">
            ¿No te acordás de la actual?
          </Link>
        </div>
      </form>
    </Tarjeta>
  );
}
