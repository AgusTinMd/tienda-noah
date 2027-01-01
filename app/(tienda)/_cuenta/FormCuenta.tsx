"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { ingresar, registrarse } from "@/app/acciones/cuenta";
import { REGLAS_CONTRASENIA, type CampoCuenta, type ResultadoCuenta } from "@/app/acciones/tipos";
import { Boton } from "@/componentes/Boton";
import { Campo } from "@/componentes/Campo";
import { hrefRecuperar } from "../navegacion";
import { revisarIngreso, revisarRegistro, type ErrorDeCampo } from "./revisar";

type ErrorForm = { mensaje: string; campo?: CampoCuenta } | null;

/** Guarda el error de la acción tal cual llega: en su campo si lo trae, si no arriba del botón. */
function errorDe(r: Extract<ResultadoCuenta, { ok: false }>): ErrorForm {
  return { mensaje: r.mensaje, campo: "campo" in r ? r.campo : undefined };
}

const texto = (datos: FormData, nombre: string) => String(datos.get(nombre) ?? "");

function useEnvio(destino: string) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [error, setError] = useState<ErrorForm>(null);

  function enviar(accion: () => Promise<ResultadoCuenta>) {
    setError(null);
    iniciar(async () => {
      let r: ResultadoCuenta;
      try {
        r = await accion();
      } catch {
        setError({ mensaje: "Algo falló de nuestro lado. Probá de nuevo en un rato." });
        return;
      }
      if (!r.ok) {
        setError(errorDe(r));
        return;
      }
      router.push(destino);
      router.refresh();
    });
  }

  /** Marca el error que encontró la revisión del navegador y lleva el foco a su campo. */
  function marcar(formulario: HTMLFormElement, e: NonNullable<ErrorDeCampo>) {
    setError(e);
    const campo = formulario.elements.namedItem(e.campo);
    if (campo instanceof HTMLElement) campo.focus();
  }

  return { enviando, error, enviar, marcar };
}

const deCampo = (error: ErrorForm, campo: CampoCuenta) =>
  error?.campo === campo ? error.mensaje : undefined;

function AvisoError({ error }: { error: ErrorForm }) {
  return (
    <div role="alert" className="empty:hidden">
      {error && !error.campo ? (
        <p className="rounded-campo bg-error-claro px-4 py-3 text-sm font-bold text-error">
          {error.mensaje}
        </p>
      ) : null}
    </div>
  );
}

/** Ingreso con email y contraseña. */
export function FormIngresar({ destino }: { destino: string }) {
  const { enviando, error, enviar, marcar } = useEnvio(destino);

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const ingreso = { email: texto(datos, "email"), contrasenia: texto(datos, "contrasenia") };
    const problema = revisarIngreso(ingreso);
    if (problema) return marcar(evento.currentTarget, problema);
    enviar(() => ingresar(ingreso));
  }

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4">
      <Campo
        etiqueta="Email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="tu@email.com"
        required
        error={deCampo(error, "email")}
      />
      <Campo
        etiqueta="Contraseña"
        name="contrasenia"
        type="password"
        autoComplete="current-password"
        required
        error={deCampo(error, "contrasenia")}
      />
      <Link href={hrefRecuperar} className="-mt-2 self-start text-sm font-extrabold text-texto">
        ¿Olvidaste tu contraseña?
      </Link>
      <AvisoError error={error} />
      <Boton type="submit" ancho disabled={enviando}>
        {enviando ? "Ingresando…" : "Ingresar"}
      </Boton>
    </form>
  );
}

/** Registro con nombre, email y contraseña. Si sale bien, ya queda con la sesión iniciada. */
export function FormCrearCuenta({ destino }: { destino: string }) {
  const { enviando, error, enviar, marcar } = useEnvio(destino);

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const registro = {
      nombre: texto(datos, "nombre"),
      email: texto(datos, "email"),
      contrasenia: texto(datos, "contrasenia"),
    };
    const problema = revisarRegistro(registro);
    if (problema) return marcar(evento.currentTarget, problema);
    enviar(() => registrarse(registro));
  }

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4">
      <Campo
        etiqueta="Nombre"
        name="nombre"
        autoComplete="name"
        placeholder="Cómo te llamás"
        required
        error={deCampo(error, "nombre")}
      />
      <Campo
        etiqueta="Email"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="tu@email.com"
        required
        error={deCampo(error, "email")}
      />
      <Campo
        etiqueta="Contraseña"
        name="contrasenia"
        type="password"
        autoComplete="new-password"
        minLength={REGLAS_CONTRASENIA.minimo}
        placeholder={`Mínimo ${REGLAS_CONTRASENIA.minimo} caracteres`}
        required
        error={deCampo(error, "contrasenia")}
      />
      <AvisoError error={error} />
      <Boton type="submit" variante="oscuro" ancho disabled={enviando}>
        {enviando ? "Creando tu cuenta…" : "Crear cuenta"}
      </Boton>
    </form>
  );
}
