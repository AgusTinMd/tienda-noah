import type { Metadata } from "next";
import { Suspense } from "react";
import { MarcoCuenta, MisDescargas, MisPedidos } from "@/app/(tienda)/_cuenta/MiCuenta";
import { Boton } from "@/componentes/Boton";
import { descargasDePrueba, pedidosDePrueba } from "./datos";
import {
  AvisoDePrueba,
  AvisoPedidosDePrueba,
  ConfirmarDePrueba,
  MisDatosDePrueba,
  ResenasDePrueba,
  PedirDePrueba,
  RestablecerDePrueba,
} from "./Pantallas";

// Vista previa de las pantallas de cuenta con acciones simuladas. No está enlazada.
export const metadata: Metadata = {
  title: "Cuenta (vista previa)",
  robots: { index: false, follow: false },
};

const salir = (
  <Boton variante="contorno" type="button">
    Cerrar sesión
  </Boton>
);

async function Vista({ searchParams }: Pick<PageProps<"/dev/cuenta">, "searchParams">) {
  const { pantalla } = await searchParams;
  if (pantalla === "pedidos" || pantalla === "vacia") {
    const vacia = pantalla === "vacia";
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-12">
        <MarcoCuenta nombre="Camila Ruiz" activa="pedidos" salir={salir}>
          <MisPedidos
            pedidos={vacia ? [] : pedidosDePrueba}
            aviso={vacia ? <AvisoPedidosDePrueba /> : undefined}
            resenas={(p) => (
              <ResenasDePrueba pedidoToken={p.token} productos={p.productosParaResenar} />
            )}
          />
          <MisDescargas descargas={vacia ? [] : descargasDePrueba} />
        </MarcoCuenta>
      </div>
    );
  }
  if (pantalla === "datos" || pantalla === "google") {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-12">
        <MarcoCuenta nombre="Camila Ruiz" activa="datos" salir={salir}>
          <div className="max-w-xl">
            <MisDatosDePrueba google={pantalla === "google"} />
          </div>
        </MarcoCuenta>
      </div>
    );
  }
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
 * /verificar-email), aviso, pedidos (Mi cuenta con pedidos y descargas), vacia (sin pedidos y
 * sin el email confirmado), datos (Mis datos) o google (cambiar la contraseña responde
 * sin_contrasenia). ?falla: errores.
 */
export default function VistaCuenta({ searchParams }: PageProps<"/dev/cuenta">) {
  return (
    <Suspense>
      <Vista searchParams={searchParams} />
    </Suspense>
  );
}
