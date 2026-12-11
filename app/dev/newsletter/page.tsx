import type { Metadata } from "next";
import { Suspense } from "react";
import { AltaDePrueba, BajaDePrueba, ConfirmarDePrueba, VencidoDePrueba } from "./Pantallas";

// Vista previa del newsletter con acciones simuladas. No está enlazada.
export const metadata: Metadata = {
  title: "Newsletter (vista previa)",
  robots: { index: false, follow: false },
};

async function Vista({ searchParams }: Pick<PageProps<"/dev/newsletter">, "searchParams">) {
  const { pantalla } = await searchParams;
  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      {pantalla === "confirmar" ? (
        <ConfirmarDePrueba />
      ) : pantalla === "vencido" ? (
        <VencidoDePrueba />
      ) : pantalla === "baja" || pantalla === "yadebaja" ? (
        <BajaDePrueba yaDeBaja={pantalla === "yadebaja"} />
      ) : (
        <AltaDePrueba />
      )}
    </div>
  );
}

/**
 * ?pantalla=alta (por defecto: los formularios de la portada, el mail club y el pie), confirmar,
 * vencido, baja o yadebaja (ya estaba dada de baja). ?falla: errores. El email "repetido@ejemplo.com" da demasiados_intentos.
 */
export default function VistaNewsletter({ searchParams }: PageProps<"/dev/newsletter">) {
  return (
    <Suspense>
      <Vista searchParams={searchParams} />
    </Suspense>
  );
}
