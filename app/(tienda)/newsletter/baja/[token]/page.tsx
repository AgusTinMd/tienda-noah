import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { FormNewsletter } from "@/componentes/FormNewsletter";
import { BajaNewsletter, LinkNewsletterVencido } from "../../../_newsletter/Pantallas";
import { bajaNewsletter, volverANewsletter } from "../../../_newsletter/sin-conectar";

export const metadata: Metadata = {
  title: "Darme de baja",
  robots: { index: false },
  referrer: "no-referrer",
};

async function Contenido({ params }: Pick<PageProps<"/newsletter/baja/[token]">, "params">) {
  const { token } = await params;
  await connection();
  // Baja con un clic: se hace al abrir el link del email.
  const r = await bajaNewsletter(token).catch(() => null);
  if (!r?.ok) return <LinkNewsletterVencido suscribirme={<FormNewsletter />} />;
  return <BajaNewsletter token={token} email={r.email} volver={volverANewsletter} />;
}

export default function BajaDelNewsletter({ params }: PageProps<"/newsletter/baja/[token]">) {
  return (
    <div className="px-4 py-10 md:py-16">
      <Suspense fallback={<div aria-busy="true" className="min-h-80" />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}
