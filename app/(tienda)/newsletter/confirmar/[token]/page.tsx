import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { FormNewsletter } from "@/componentes/FormNewsletter";
import { ConfirmarSuscripcion, LinkNewsletterVencido } from "../../../_newsletter/Pantallas";
import {
  confirmarNewsletter,
  revisarConfirmacionNewsletter,
} from "../../../_newsletter/sin-conectar";

export const metadata: Metadata = {
  title: "Confirmar suscripción",
  robots: { index: false },
  referrer: "no-referrer",
};

const suscribirme = <FormNewsletter titulo="Suscribirme de nuevo" />;

async function Contenido({ params }: Pick<PageProps<"/newsletter/confirmar/[token]">, "params">) {
  const { token } = await params;
  await connection();
  // Abrir la página solo revisa el link; se gasta al tocar "Confirmar suscripción".
  const r = await revisarConfirmacionNewsletter(token).catch(() => null);
  if (!r?.ok) return <LinkNewsletterVencido suscribirme={suscribirme} />;
  return (
    <ConfirmarSuscripcion
      token={token}
      email={r.email}
      confirmar={confirmarNewsletter}
      suscribirme={suscribirme}
    />
  );
}

export default function ConfirmarNewsletter({
  params,
}: PageProps<"/newsletter/confirmar/[token]">) {
  return (
    <div className="px-4 py-10 md:py-16">
      <Suspense fallback={<div aria-busy="true" className="min-h-80" />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}
