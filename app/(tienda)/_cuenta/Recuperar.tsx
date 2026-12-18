"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { ResultadoPedirLink, ResultadoRestablecer, UsuarioActual } from "@/app/acciones/tipos";
import { REGLAS_CONTRASENIA } from "@/app/acciones/tipos";
import { Boton } from "@/componentes/Boton";
import { Campo } from "@/componentes/Campo";
import { errorDeEmail } from "@/componentes/email";
import { hrefCuenta, hrefRecuperar } from "../navegacion";
import { revisarContraseniaNueva, type ErroresContrasenia } from "./contrasenia";

const FALLA = "Algo falló de nuestro lado. Probá de nuevo en un rato.";

/** Pide el link para elegir otra contraseña. Siempre responde lo mismo, exista o no la cuenta. */
export function FormPedirRecuperacion({
  pedir,
}: {
  pedir: (datos: { email: string }) => Promise<ResultadoPedirLink>;
}) {
  const [enviando, iniciar] = useTransition();
  const [enviado, setEnviado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorEmail, setErrorEmail] = useState<string | undefined>();

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const email = String(new FormData(formulario).get("email") ?? "").trim();
    setError(null);
    // La misma regla que usa el servidor para buscar la cuenta (emailUtilizable).
    const problema = errorDeEmail(email, { regla: "existente" });
    setErrorEmail(problema);
    if (problema) {
      const campo = formulario.elements.namedItem("email");
      if (campo instanceof HTMLElement) campo.focus();
      return;
    }
    iniciar(async () => {
      const r = await pedir({ email }).catch(() => null);
      if (!r) return setError(FALLA);
      if (!r.ok) return setError(r.mensaje);
      setEnviado(email);
    });
  }

  if (enviado) {
    return (
      <div role="status" className="flex flex-col gap-3">
        <p className="leading-relaxed">
          <strong>Si hay una cuenta con ese email, te mandamos un link</strong> para elegir una
          contraseña nueva. Sirve durante 1 hora.
        </p>
        <p className="text-sm leading-relaxed text-texto-suave">
          Si no te llega en unos minutos, fijate en la carpeta de spam o revisá que el email esté
          bien escrito.
        </p>
        <Boton variante="contorno" onClick={() => setEnviado(null)} className="self-start">
          Probar con otro email
        </Boton>
      </div>
    );
  }

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4">
      <Campo
        etiqueta="Email de tu cuenta"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="tu@email.com"
        required
        error={errorEmail}
      />
      <div role="alert" className="empty:hidden">
        {error ? (
          <p className="rounded-campo bg-error-claro px-4 py-3 text-sm font-bold text-error">
            {error}
          </p>
        ) : null}
      </div>
      <Boton type="submit" ancho disabled={enviando}>
        {enviando ? "Mandando…" : "Mandarme el link"}
      </Boton>
    </form>
  );
}

/** Con el token del link: la contraseña nueva, dos veces. Si sale bien, entra a la cuenta. */
export function FormRestablecer({
  token,
  restablecer,
}: {
  token: string;
  restablecer: (datos: { token: string; contrasenia: string }) => Promise<ResultadoRestablecer>;
}) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [errores, setErrores] = useState<ErroresContrasenia>({});
  const [error, setError] = useState<string | null>(null);
  const [vencido, setVencido] = useState(false);

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const enfocarError = () =>
      requestAnimationFrame(() =>
        formulario.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
      );
    const datos = new FormData(formulario);
    const contrasenia = String(datos.get("contrasenia") ?? "");
    const repetida = String(datos.get("repetida") ?? "");
    setError(null);
    const e = revisarContraseniaNueva(contrasenia, repetida);
    setErrores(e);
    if (Object.keys(e).length > 0) {
      enfocarError();
      return;
    }
    iniciar(async () => {
      const r = await restablecer({ token, contrasenia }).catch(() => null);
      if (!r) return setError(FALLA);
      if (!r.ok) {
        if (r.error === "token_invalido") return setVencido(true);
        setErrores({ contrasenia: r.mensaje });
        enfocarError();
        return;
      }
      router.push(hrefCuenta);
      router.refresh();
    });
  }

  if (vencido) return <LinkVencido />;

  return (
    <form onSubmit={alEnviar} noValidate className="flex flex-col gap-4">
      <Campo
        etiqueta="Contraseña nueva"
        name="contrasenia"
        type="password"
        autoComplete="new-password"
        minLength={REGLAS_CONTRASENIA.minimo}
        placeholder={`Mínimo ${REGLAS_CONTRASENIA.minimo} caracteres`}
        required
        error={errores.contrasenia}
      />
      <Campo
        etiqueta="Repetila"
        name="repetida"
        type="password"
        autoComplete="new-password"
        required
        error={errores.repetida}
      />
      <div role="alert" className="empty:hidden">
        {error ? (
          <p className="rounded-campo bg-error-claro px-4 py-3 text-sm font-bold text-error">
            {error}
          </p>
        ) : null}
      </div>
      <Boton type="submit" ancho disabled={enviando}>
        {enviando ? "Guardando…" : "Guardar y entrar"}
      </Boton>
    </form>
  );
}

/** El link venció, ya se usó o no existe. */
export function LinkVencido({ pedirOtro = true }: { pedirOtro?: boolean }) {
  return (
    <div role="alert" className="flex flex-col gap-3">
      <p className="leading-relaxed">
        <strong>El link venció o ya se usó.</strong> Por seguridad, cada link sirve una sola vez y
        por un rato.
      </p>
      {pedirOtro ? (
        <Boton href={hrefRecuperar} className="self-start">
          Pedir otro link
        </Boton>
      ) : null}
    </div>
  );
}

/** Aviso en /cuenta para confirmar el email, con el botón que manda el link. */
export function AvisoConfirmarEmail({
  usuario,
  pedir,
  titulo = "Confirmá tu email",
  texto,
  className = "md:col-span-2",
}: {
  usuario: Pick<UsuarioActual, "email">;
  pedir: () => Promise<ResultadoPedirLink>;
  titulo?: string;
  /** Reemplaza la explicación de por qué confirmarlo. */
  texto?: ReactNode;
  className?: string;
}) {
  const [enviando, iniciar] = useTransition();
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function mandar() {
    setError(null);
    iniciar(async () => {
      const r = await pedir().catch(() => null);
      if (!r) return setError(FALLA);
      if (!r.ok) return setError(r.mensaje);
      setEnviado(true);
    });
  }

  return (
    <section
      aria-labelledby="titulo-confirmar-email"
      className={`rounded-grande bg-acento-claro p-6 contorno ${className}`}
    >
      <h2 id="titulo-confirmar-email" className="text-2xl">
        {titulo}
      </h2>
      {enviado ? (
        <p role="status" className="mt-2 leading-relaxed">
          Listo: te mandamos el link a <strong className="break-all">{usuario.email}</strong>. Sirve
          durante 24 horas.
        </p>
      ) : (
        <>
          <p className="mt-2 mb-4 leading-relaxed">
            {texto ?? (
              <>
                Así sabemos que <strong className="break-all">{usuario.email}</strong> es tuyo y
                podés recuperar la cuenta si te olvidás la contraseña.
              </>
            )}
          </p>
          <Boton variante="oscuro" onClick={mandar} disabled={enviando}>
            {enviando ? "Mandando…" : "Mandarme el link"}
          </Boton>
        </>
      )}
      <div role="alert" className="mt-3 empty:hidden">
        {error ? <p className="text-sm font-bold text-error">{error}</p> : null}
      </div>
    </section>
  );
}
