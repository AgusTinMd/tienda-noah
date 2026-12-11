"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Boton } from "@/componentes/Boton";
import { GatoAsomado } from "@/componentes/GatoAsomado";
import type {
  ResultadoConfirmarSuscripcion,
  ResultadoVolverASuscribir,
} from "@/componentes/newsletter";

const FALLA = "Algo falló de nuestro lado. Probá de nuevo en un rato.";

/** La tarjeta de estas páginas: el gato asomado arriba y el contenido centrado, como en M3. */
export function TarjetaNewsletter({
  gato = "naranja",
  children,
}: {
  gato?: "naranja" | "gris" | "negro";
  children: ReactNode;
}) {
  return (
    <section className="relative mx-auto mt-16 max-w-md rounded-grande bg-fondo p-6 text-center contorno md:p-8">
      <GatoAsomado gato={gato} lado="centro" ancho={80} />
      {children}
    </section>
  );
}

/** El link no sirve (venció o ya se usó). `suscribirme` es el formulario para empezar de nuevo. */
export function LinkNewsletterVencido({ suscribirme }: { suscribirme?: ReactNode }) {
  return (
    <TarjetaNewsletter gato="gris">
      <h1 className="text-[1.75rem] md:text-3xl">Este link ya no sirve</h1>
      <p role="alert" className="mt-2 leading-relaxed">
        Venció o ya se usó. Si querés recibir las novedades, suscribite de nuevo y te mandamos otro.
      </p>
      {suscribirme ? <div className="mt-5 text-left">{suscribirme}</div> : null}
      <Boton href="/" variante="contorno" className="mt-5">
        Ir a la tienda
      </Boton>
    </TarjetaNewsletter>
  );
}

/**
 * /newsletter/confirmar/[token]: el link se gasta recién al tocar "Confirmar suscripción" (POST),
 * no al abrir la página, así un escáner de links del correo no lo invalida antes que la persona.
 */
export function ConfirmarSuscripcion({
  token,
  email,
  confirmar,
  suscribirme,
}: {
  token: string;
  email: string;
  confirmar: (token: string) => Promise<ResultadoConfirmarSuscripcion>;
  /** El formulario de alta, para el caso de link vencido. */
  suscribirme?: ReactNode;
}) {
  const [enCurso, iniciar] = useTransition();
  const [estado, setEstado] = useState<"pendiente" | "listo" | "vencido">("pendiente");
  const [error, setError] = useState<string | null>(null);

  function alConfirmar() {
    setError(null);
    iniciar(async () => {
      const r = await confirmar(token).catch(() => null);
      if (!r) setError(FALLA);
      else setEstado(r.ok ? "listo" : "vencido");
    });
  }

  if (estado === "vencido") return <LinkNewsletterVencido suscribirme={suscribirme} />;
  if (estado === "listo") {
    return (
      <TarjetaNewsletter>
        <h1 className="text-[1.75rem] md:text-3xl">¡Listo, ya estás en la lista!</h1>
        <p role="status" className="mt-2 leading-relaxed">
          Te van a llegar las novedades a <strong className="break-all">{email}</strong>: cartas
          nuevas del mail club y dibujos recién subidos.
        </p>
        <Boton href="/tienda" className="mt-5">
          Ver la tienda
        </Boton>
      </TarjetaNewsletter>
    );
  }
  return (
    <TarjetaNewsletter>
      <h1 className="text-[1.75rem] md:text-3xl">Confirmá tu suscripción</h1>
      <p className="mt-2 leading-relaxed">
        Tocá el botón para recibir las novedades en <strong className="break-all">{email}</strong>.
      </p>
      <Boton onClick={alConfirmar} disabled={enCurso} className="mt-5">
        {enCurso ? "Confirmando…" : "Confirmar suscripción"}
      </Boton>
      {error ? (
        <p role="alert" className="mt-3 font-bold text-error">
          {error}
        </p>
      ) : null}
    </TarjetaNewsletter>
  );
}

/** /newsletter/baja/[token]: la baja ya se hizo al abrir; ofrece volver a suscribirse. */
export function BajaNewsletter({
  token,
  email,
  volver,
}: {
  token: string;
  email: string;
  volver: (token: string) => Promise<ResultadoVolverASuscribir>;
}) {
  const [enCurso, iniciar] = useTransition();
  const [volvio, setVolvio] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function alVolver() {
    setError(null);
    iniciar(async () => {
      const r = await volver(token).catch(() => null);
      if (!r) return setError(FALLA);
      if (!r.ok) return setError(r.mensaje);
      setVolvio(true);
    });
  }

  if (volvio) {
    return (
      <TarjetaNewsletter>
        <h1 className="text-[1.75rem] md:text-3xl">¡Qué bueno que volviste!</h1>
        <p role="status" className="mt-2 leading-relaxed">
          Te van a llegar de nuevo las novedades a <strong className="break-all">{email}</strong>.
        </p>
        <Boton href="/tienda" className="mt-5">
          Ver la tienda
        </Boton>
      </TarjetaNewsletter>
    );
  }
  return (
    <TarjetaNewsletter gato="gris">
      <h1 className="text-[1.75rem] md:text-3xl">Listo, te diste de baja</h1>
      <p role="status" className="mt-2 leading-relaxed">
        No te vamos a mandar más novedades a <strong className="break-all">{email}</strong>. Los
        emails de tus compras te siguen llegando.
      </p>
      <p className="mt-4 text-sm leading-relaxed">¿Fue sin querer?</p>
      <Boton onClick={alVolver} disabled={enCurso} variante="contorno" className="mt-2">
        {enCurso ? "Un momento…" : "Volver a suscribirme"}
      </Boton>
      {error ? (
        <p role="alert" className="mt-3 font-bold text-error">
          {error}
        </p>
      ) : null}
    </TarjetaNewsletter>
  );
}
