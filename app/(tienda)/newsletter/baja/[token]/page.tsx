import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  darDeBajaNewsletter,
  suscribirNewsletter,
  verBajaNewsletter,
} from "@/app/acciones/newsletter";
import { Boton } from "@/componentes/Boton";
import { FormNewsletter } from "@/componentes/FormNewsletter";
import { BajaNewsletter, TarjetaNewsletter } from "../../../_newsletter/Pantallas";

export const metadata: Metadata = {
  title: "Darme de baja",
  robots: { index: false },
  referrer: "no-referrer",
};

async function Contenido({ params }: Pick<PageProps<"/newsletter/baja/[token]">, "params">) {
  const { token } = await params;
  await connection();
  // Abrir la página no da de baja: solo muestra el estado. La baja va con el botón.
  const r = await verBajaNewsletter(token).catch(() => null);
  if (!r?.ok) {
    return (
      <TarjetaNewsletter gato="gris">
        <h1 className="text-[1.75rem] md:text-3xl">No encontramos esa suscripción</h1>
        <p role="alert" className="mt-2 leading-relaxed">
          Revisá que el link del email esté completo. Si no te llega lo que pediste, escribinos.
        </p>
        <Boton href="/" variante="contorno" className="mt-5">
          Ir a la tienda
        </Boton>
      </TarjetaNewsletter>
    );
  }
  return (
    <BajaNewsletter
      token={token}
      suscripcion={r}
      darDeBaja={darDeBajaNewsletter}
      suscribirme={<FormNewsletter titulo="Novedades por mail" suscribir={suscribirNewsletter} />}
    />
  );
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
