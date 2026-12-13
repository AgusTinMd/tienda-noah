"use client";

import Link from "next/link";
import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { Boton } from "@/componentes/Boton";
import { Campo, CampoTexto } from "@/componentes/Campo";
import { DatoCopiable } from "@/componentes/DatoCopiable";
import {
  enviarDeEjemplo,
  MAXIMOS,
  revisarArrepentimiento,
  type CampoArrepentimiento,
  type DatosArrepentimiento,
  type ResultadoArrepentimiento,
} from "./arrepentimiento";

type Errores = Partial<Record<CampoArrepentimiento, string>>;

/**
 * Formulario del botón de arrepentimiento: número de pedido, email, nombre y motivo opcional.
 * Sin `enviar` es una maqueta: responde con un código de ejemplo y lo dice.
 */
export function FormArrepentimiento({
  enviar,
}: {
  enviar?: (datos: DatosArrepentimiento) => Promise<ResultadoArrepentimiento>;
}) {
  const id = useId();
  const formulario = useRef<HTMLFormElement>(null);
  const confirmacion = useRef<HTMLHeadingElement>(null);
  const [errores, setErrores] = useState<Errores>({});
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState<{ codigo: string; email: string } | null>(null);
  const [enviando, iniciar] = useTransition();
  const deEjemplo = !enviar;

  function alEnviar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const datos: DatosArrepentimiento = {
      numeroPedido: String(f.get("numeroPedido") ?? "").trim(),
      email: String(f.get("email") ?? "").trim(),
      nombre: String(f.get("nombre") ?? "").trim(),
      motivo: String(f.get("motivo") ?? "").trim(),
    };
    const e = revisarArrepentimiento(datos);
    setErrores(e);
    setError(null);
    if (Object.keys(e).length > 0) {
      requestAnimationFrame(() =>
        formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
      return;
    }
    iniciar(async () => {
      const r = await (enviar ?? enviarDeEjemplo)(datos).catch(() => null);
      if (!r) return setError("No pudimos mandar el pedido. Probá de nuevo en un rato.");
      if (!r.ok) return setError(r.mensaje);
      setListo({ codigo: r.codigo, email: datos.email });
      requestAnimationFrame(() => confirmacion.current?.focus());
    });
  }

  if (listo) {
    return (
      <section
        aria-labelledby={`${id}-listo`}
        className="flex flex-col gap-3 rounded-tarjeta bg-retrato p-5 contorno"
      >
        <h2 id={`${id}-listo`} ref={confirmacion} tabIndex={-1} className="text-2xl">
          Recibimos tu pedido de arrepentimiento
        </h2>
        <DatoCopiable etiqueta="Código de trámite" valor={listo.codigo} />
        <p className="leading-relaxed">
          Guardalo: identifica tu pedido. También te lo mandamos a <strong>{listo.email}</strong>{" "}
          dentro de las 24 horas, y te escribimos para coordinar la devolución.
        </p>
        {deEjemplo ? (
          <p className="text-sm font-bold text-texto-suave">
            Código de ejemplo: el formulario todavía no está conectado.
          </p>
        ) : null}
        <Link href="/" className="font-extrabold">
          Volver a la tienda
        </Link>
      </section>
    );
  }

  return (
    <form
      ref={formulario}
      noValidate
      onSubmit={alEnviar}
      aria-busy={enviando}
      className="flex flex-col gap-4 rounded-tarjeta bg-fondo p-4 contorno md:p-6"
    >
      {deEjemplo ? (
        <p className="rounded-campo bg-banda px-4 py-2 text-sm font-bold">
          Vista de ejemplo: el formulario todavía no manda el pedido.
        </p>
      ) : null}
      <fieldset className="flex flex-col gap-4" disabled={enviando}>
        <legend className="sr-only">Datos de la compra</legend>
        <Campo
          etiqueta="Número de pedido"
          name="numeroPedido"
          required
          autoComplete="off"
          placeholder="NS-0012"
          maxLength={MAXIMOS.numeroPedido}
          ayuda="Está en el email que te llegó cuando compraste."
          error={errores.numeroPedido}
        />
        <Campo
          etiqueta="Email"
          name="email"
          type="email"
          required
          autoComplete="email"
          maxLength={MAXIMOS.email}
          ayuda="El mismo con que hiciste la compra."
          error={errores.email}
        />
        <Campo
          etiqueta="Nombre y apellido"
          name="nombre"
          required
          autoComplete="name"
          maxLength={MAXIMOS.nombre}
          error={errores.nombre}
        />
        <CampoTexto
          etiqueta="Motivo (opcional)"
          name="motivo"
          maxLength={MAXIMOS.motivo}
          ayuda="No hace falta explicar nada: es tu derecho."
          error={errores.motivo}
        />
      </fieldset>
      <div role="alert" className="empty:hidden">
        {error ? (
          <p className="rounded-campo bg-error-claro px-4 py-3 text-sm font-bold text-error">
            {error}
          </p>
        ) : null}
      </div>
      <Boton type="submit" ancho disabled={enviando} aria-busy={enviando}>
        {enviando ? "Mandando…" : "Arrepentirme de la compra"}
      </Boton>
    </form>
  );
}
