import type { Metadata } from "next";
import { Suspense } from "react";
import { AvisoDePrueba, ConfirmarDePrueba, PedirDePrueba, RestablecerDePrueba } from "./Pantallas";

// Vista previa de las pantallas de cuenta con acciones simuladas. No está enlazada.
export const metadata: Metadata = {
  title: "Cuenta (vista previa)",
  robots: { index: false, follow: false },
};

async function Vista({ searchParams }: Pick<PageProps<"/dev/cuenta">, "searchParams">) {
  const { pantalla } = await searchParams;
  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <section className="rounded-grande bg-fondo p-6 contorno md:p-8">
        {pantalla === "restablecer" ? (
          <RestablecerDePrueba />
        ) : pantalla === "confirmar" ? (
          <ConfirmarDePrueba />
        ) : pantalla === "aviso" ? (
          <AvisoDePrueba />
        ) : (
          <PedirDePrueba />
        )}
      </section>
    </div>
  );
}

/**
 * ?pantalla=pedir (por defecto), restablecer (el link siempre vencido), confirmar (el botón de
 * /verificar-email) o aviso. ?falla: errores.
 */
export default function VistaCuenta({ searchParams }: PageProps<"/dev/cuenta">) {
  return (
    <Suspense>
      <Vista searchParams={searchParams} />
    </Suspense>
  );
}
