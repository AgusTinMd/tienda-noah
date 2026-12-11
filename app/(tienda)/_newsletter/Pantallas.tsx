"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Boton } from "@/componentes/Boton";
import { GatoAsomado } from "@/componentes/GatoAsomado";
import type {
  ResultadoBajaNewsletter,
  ResultadoLinkNewsletter,
  ResultadoVerBajaNewsletter,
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
 * /newsletter/confirmar/[token]: la página revisa el link al abrirse sin gastarlo; se gasta recién
 * al tocar "Confirmar suscripción" (POST), así un escáner de links del correo no lo usa antes.
 */
export function ConfirmarSuscripcion({
  token,
  confirmar,
  suscribirme,
}: {
  token: string;
  confirmar: (token: string) => Promise<ResultadoLinkNewsletter>;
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
          Te van a llegar las novedades: cartas nuevas del mail club y dibujos recién subidos. Te
          podés dar de baja cuando quieras desde cualquier email.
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
        Tocá el botón para empezar a recibir las novedades de la tienda por email.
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

/** Dada de baja (recién o de antes): sin más emails, con la opción de anotarse de nuevo. */
function SinEmails({
  titulo,
  email,
  suscribirme,
}: {
  titulo: string;
  email: string;
  suscribirme?: ReactNode;
}) {
  return (
    <TarjetaNewsletter gato="gris">
      <h1 className="text-[1.75rem] md:text-3xl">{titulo}</h1>
      <p role="status" className="mt-2 leading-relaxed">
        No te vamos a mandar más novedades a <strong className="break-words">{email}</strong>. Los
        emails de tus compras te siguen llegando.
      </p>
      {suscribirme ? (
        <>
          <p className="mt-5 text-sm leading-relaxed">¿Fue sin querer? Anotate de nuevo:</p>
          <div className="mt-2 text-left">{suscribirme}</div>
        </>
      ) : null}
    </TarjetaNewsletter>
  );
}

/**
 * /newsletter/baja/[token]: la página muestra el estado al abrirse y la baja se hace con el botón
 * (POST), así un escáner de links no da de baja a nadie. Gmail y Yahoo dan de baja directo con
 * List-Unsubscribe-Post, sin pasar por acá.
 */
export function BajaNewsletter({
  token,
  suscripcion,
  darDeBaja,
  suscribirme,
}: {
  token: string;
  suscripcion: Extract<ResultadoVerBajaNewsletter, { ok: true }>;
  darDeBaja: (token: string) => Promise<ResultadoBajaNewsletter>;
  /** El formulario de alta, para volver a anotarse. */
  suscribirme?: ReactNode;
}) {
  const [enCurso, iniciar] = useTransition();
  const [dadaDeBaja, setDadaDeBaja] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function alDarDeBaja() {
    setError(null);
    iniciar(async () => {
      const r = await darDeBaja(token).catch(() => null);
      if (!r) return setError(FALLA);
      if (!r.ok) return setError(r.mensaje);
      setDadaDeBaja(true);
    });
  }

  if (dadaDeBaja) {
    return (
      <SinEmails
        titulo="Listo, te diste de baja"
        email={suscripcion.email}
        suscribirme={suscribirme}
      />
    );
  }
  if (suscripcion.estado === "baja") {
    return (
      <SinEmails
        titulo="Ya no te llegan emails"
        email={suscripcion.email}
        suscribirme={suscribirme}
      />
    );
  }
  return (
    <TarjetaNewsletter gato="gris">
      <h1 className="text-[1.75rem] md:text-3xl">¿Darte de baja?</h1>
      <p className="mt-2 leading-relaxed">
        Dejás de recibir las novedades en{" "}
        <strong className="break-words">{suscripcion.email}</strong>. Los emails de tus compras te
        siguen llegando.
      </p>
      <Boton onClick={alDarDeBaja} disabled={enCurso} className="mt-5">
        {enCurso ? "Un momento…" : "Darme de baja"}
      </Boton>
      {error ? (
        <p role="alert" className="mt-3 font-bold text-error">
          {error}
        </p>
      ) : null}
    </TarjetaNewsletter>
  );
}
