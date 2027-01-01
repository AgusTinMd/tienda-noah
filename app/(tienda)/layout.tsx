import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { cliente } from "@/cliente";
import { AvisoCookies } from "@/componentes/AvisoCookies";
import { Encabezado } from "@/componentes/Encabezado";
import { suscribirNewsletter } from "@/app/acciones/newsletter";
import { FormNewsletter } from "@/componentes/FormNewsletter";
import { Pie } from "@/componentes/Pie";
import { BotonSalir } from "./_cuenta/BotonSalir";
import { leerCarrito, leerSesion } from "./datos";
import {
  enlacesLegales,
  enlacesPie,
  hrefArrepentimiento,
  hrefPrivacidad,
  enlacesPrincipales,
  hrefCarrito,
  hrefCuenta,
  hrefIngresar,
  enlacePanel,
} from "./navegacion";

/** Mientras no se sabe si hay sesión, el encabezado va sin enlace de cuenta. */
const encabezado = (cantidadCarrito = 0, sesion?: { iniciada: boolean; admin: boolean }) => (
  <Encabezado
    nombre={cliente.nombre}
    enlaces={enlacesPrincipales}
    hrefCarrito={hrefCarrito}
    cantidadCarrito={cantidadCarrito}
    cuenta={
      sesion
        ? sesion.iniciada
          ? { texto: "Mi cuenta", href: hrefCuenta }
          : { texto: "Ingresar", href: hrefIngresar }
        : undefined
    }
    panel={sesion?.admin ? enlacePanel : undefined}
    salir={sesion?.iniciada ? <BotonSalir estilo="enlace" /> : undefined}
  />
);

/** El encabezado con el carrito y la sesión del visitante, que se leen en cada visita. */
async function EncabezadoConDatos() {
  const [carrito, usuario] = await Promise.all([leerCarrito(), leerSesion()]);
  return encabezado(carrito?.unidades ?? 0, {
    iniciada: usuario !== null,
    admin: usuario?.esAdmin === true,
  });
}

async function anioActual() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export default async function LayoutTienda({ children }: LayoutProps<"/">) {
  const anio = await anioActual();
  return (
    <>
      <a
        href="#contenido"
        className="sr-only z-50 rounded-full bg-oscuro px-4 py-2 font-extrabold text-sobre-oscuro focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>
      <Suspense fallback={encabezado()}>
        <EncabezadoConDatos />
      </Suspense>
      <main id="contenido" className="flex-1">
        {children}
      </main>
      <Pie
        nombre={cliente.nombre}
        eslogan={cliente.marca.eslogan}
        texto={cliente.marca.textoPie}
        instagram={cliente.marca.instagram}
        enlaces={enlacesPie}
        legales={enlacesLegales}
        arrepentimiento={{ texto: "Botón de arrepentimiento", href: hrefArrepentimiento }}
        anio={anio}
        newsletter={
          cliente.modulos.newsletter ? (
            <FormNewsletter
              texto="Te aviso cuando abre una carta nueva o subo dibujos."
              suscribir={suscribirNewsletter}
            />
          ) : null
        }
      />
      <AvisoCookies hrefInfo={`${hrefPrivacidad}#cookies`} />
    </>
  );
}
