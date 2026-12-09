import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { cliente } from "@/cliente";
import { AvisoCookies } from "@/componentes/AvisoCookies";
import { Encabezado } from "@/componentes/Encabezado";
import { FormNewsletter } from "@/componentes/FormNewsletter";
import { Pie } from "@/componentes/Pie";
import { leerCarrito } from "./datos";
import { enlacesPie, enlacesPrincipales, hrefCarrito } from "./navegacion";

const encabezado = (cantidadCarrito = 0) => (
  <Encabezado
    nombre={cliente.nombre}
    enlaces={enlacesPrincipales}
    hrefCarrito={hrefCarrito}
    cantidadCarrito={cantidadCarrito}
  />
);

/** El encabezado con las unidades del carrito, que se leen en cada visita. */
async function EncabezadoConCarrito() {
  const carrito = await leerCarrito();
  return encabezado(carrito?.unidades ?? 0);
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
        <EncabezadoConCarrito />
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
        anio={anio}
        newsletter={
          cliente.modulos.newsletter ? (
            <FormNewsletter texto="Te aviso cuando abre una carta nueva o subo dibujos." />
          ) : null
        }
      />
      <AvisoCookies />
    </>
  );
}
