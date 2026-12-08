import { cacheLife } from "next/cache";
import { cliente } from "@/cliente";
import { AvisoCookies } from "@/componentes/AvisoCookies";
import { Encabezado } from "@/componentes/Encabezado";
import { FormNewsletter } from "@/componentes/FormNewsletter";
import { Pie } from "@/componentes/Pie";
import { enlacesPrincipales, hrefCarrito, hrefCuenta } from "./navegacion";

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
      <Encabezado
        nombre={cliente.nombre}
        enlaces={enlacesPrincipales}
        hrefCuenta={hrefCuenta}
        hrefCarrito={hrefCarrito}
      />
      <main id="contenido" className="flex-1">
        {children}
      </main>
      <Pie
        nombre={cliente.nombre}
        eslogan={cliente.marca.eslogan}
        texto={cliente.marca.textoPie}
        instagram={cliente.marca.instagram}
        enlaces={enlacesPrincipales}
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
