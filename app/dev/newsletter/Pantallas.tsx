"use client";

import {
  BajaNewsletter,
  ConfirmarSuscripcion,
  LinkNewsletterVencido,
} from "@/app/(tienda)/_newsletter/Pantallas";
import { FormNewsletter } from "@/componentes/FormNewsletter";
import type { ResultadoSuscribir } from "@/componentes/newsletter";

// Acciones simuladas del newsletter. Con ?falla responden con el error de cada una; el email
// "repetido@ejemplo.com" da demasiados_intentos.

const esperar = () => new Promise((r) => setTimeout(r, 400));
const falla = () => location.search.includes("falla");

async function suscribir({ email }: { email: string }): Promise<ResultadoSuscribir> {
  await esperar();
  if (email === "repetido@ejemplo.com") {
    return {
      ok: false,
      error: "demasiados_intentos",
      mensaje: "Pediste varios emails seguidos. Esperá un rato y probá de nuevo.",
    };
  }
  if (falla()) {
    return {
      ok: false,
      error: "email_invalido",
      campo: "email",
      mensaje: "No podemos mandarle emails a esa dirección. Revisala.",
    };
  }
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
        className="bg-banda"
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

const formVencido = <FormNewsletter titulo="Suscribirme de nuevo" suscribir={suscribir} />;

export function ConfirmarDePrueba() {
  return (
    <ConfirmarSuscripcion
      token="prueba"
      email="cami@ejemplo.com"
      suscribirme={formVencido}
      confirmar={async () => (
        await esperar(),
        falla()
          ? { ok: false, error: "token_invalido", mensaje: "El link venció o ya se usó." }
          : { ok: true }
      )}
    />
  );
}

export function VencidoDePrueba() {
  return <LinkNewsletterVencido suscribirme={formVencido} />;
}

export function BajaDePrueba() {
  return (
    <BajaNewsletter
      token="prueba"
      email="cami@ejemplo.com"
      volver={async () => (
        await esperar(),
        falla()
          ? {
              ok: false,
              error: "token_invalido",
              mensaje: "No pudimos volver a suscribirte. Probá desde el formulario de la tienda.",
            }
          : { ok: true }
      )}
    />
  );
}
