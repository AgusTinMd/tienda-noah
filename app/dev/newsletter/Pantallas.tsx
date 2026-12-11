"use client";

import {
  BajaNewsletter,
  ConfirmarSuscripcion,
  LinkNewsletterVencido,
} from "@/app/(tienda)/_newsletter/Pantallas";
import { FormNewsletter } from "@/componentes/FormNewsletter";
import type { ResultadoSuscribirNewsletter } from "@/componentes/newsletter";

// Acciones simuladas del newsletter. Con ?falla responden con el error de cada una; el email
// "repetido@ejemplo.com" da demasiados_intentos.

const esperar = () => new Promise((r) => setTimeout(r, 400));
const falla = () => location.search.includes("falla");

async function suscribir({ email }: { email: string }): Promise<ResultadoSuscribirNewsletter> {
  await esperar();
  if (email === "repetido@ejemplo.com") {
    return {
      ok: false,
      error: "demasiados_intentos",
      mensaje: "Hubo demasiados intentos. Esperá unos minutos y probá de nuevo.",
    };
  }
  if (falla()) return { ok: false, error: "email_invalido", mensaje: "Revisá el email." };
  return { ok: true };
}

export function AltaDePrueba() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <FormNewsletter
        texto="Te aviso cuando abre una carta nueva o subo dibujos."
        suscribir={suscribir}
      />
      <FormNewsletter
        titulo="Avisame cuando abra"
        texto="Un mail cuando abra la carta nueva, y novedades de la tienda."
        origen="mail_club"
        suscribir={suscribir}
      />
      <FormNewsletter
        horizontal
        texto="Te aviso cuando abre una carta nueva o subo dibujos."
        className="md:col-span-2"
        suscribir={suscribir}
      />
    </div>
  );
}

const formNuevo = <FormNewsletter titulo="Suscribirme de nuevo" suscribir={suscribir} />;

export function ConfirmarDePrueba() {
  return (
    <ConfirmarSuscripcion
      token="prueba"
      suscribirme={formNuevo}
      confirmar={async () => (
        await esperar(),
        falla()
          ? {
              ok: false,
              error: "token_invalido",
              mensaje: "Este link ya no sirve: venció o ya se usó. Anotate de nuevo.",
            }
          : { ok: true }
      )}
    />
  );
}

export function VencidoDePrueba() {
  return <LinkNewsletterVencido suscribirme={formNuevo} />;
}

/** `yaDeBaja`: el estado que devuelve verBajaNewsletter es "baja". */
export function BajaDePrueba({ yaDeBaja }: { yaDeBaja: boolean }) {
  return (
    <BajaNewsletter
      token="prueba"
      suscripcion={{
        ok: true,
        email: "c***@ejemplo.com",
        estado: yaDeBaja ? "baja" : "confirmado",
      }}
      suscribirme={<FormNewsletter titulo="Novedades por mail" suscribir={suscribir} />}
      darDeBaja={async () => (
        await esperar(),
        falla()
          ? {
              ok: false,
              error: "token_invalido",
              mensaje: "No encontramos esa suscripción. Revisá el link del email.",
            }
          : { ok: true }
      )}
    />
  );
}
