import Link from "next/link";
import { EnlaceNavegacion } from "./EnlaceNavegacion";
import { IconoBolsa } from "./iconos";
import { MenuMovil } from "./MenuMovil";

export interface EnlaceNav {
  texto: string;
  href: string;
  /** Fuerza la marca de página actual. Si no se pasa, sale de la ruta. */
  activo?: boolean;
}

/**
 * Encabezado de la tienda. En el celular: menú, nombre y carrito. En la compu: nombre, enlaces,
 * "Mi cuenta" y carrito.
 */
export function Encabezado({
  nombre,
  enlaces,
  hrefInicio = "/",
  hrefCuenta,
  hrefCarrito,
  cantidadCarrito = 0,
}: {
  nombre: string;
  enlaces: EnlaceNav[];
  hrefInicio?: string;
  /** Sin cuenta (todavía no hay inicio de sesión), no se muestra "Mi cuenta". */
  hrefCuenta?: string;
  hrefCarrito: string;
  cantidadCarrito?: number;
}) {
  const textoCarrito =
    cantidadCarrito === 1 ? "Carrito, 1 producto" : `Carrito, ${cantidadCarrito} productos`;

  return (
    <header className="border-b-[2.5px] border-contorno bg-fondo">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-8 md:py-5">
        <MenuMovil nombre={nombre} enlaces={enlaces} hrefCuenta={hrefCuenta} />
        <Link
          href={hrefInicio}
          className="font-titulos text-2xl font-bold text-texto no-underline md:text-3xl"
        >
          {nombre}
        </Link>
        <nav aria-label="Principal" className="hidden md:block">
          <ul className="flex gap-8 text-base font-extrabold">
            {enlaces.map((enlace) => (
              <li key={enlace.href}>
                <EnlaceNavegacion
                  href={enlace.href}
                  activo={enlace.activo}
                  className="py-2 text-texto no-underline hover:text-comprar aria-[current=page]:shadow-[inset_0_-3px_0_var(--color-acento)]"
                >
                  {enlace.texto}
                </EnlaceNavegacion>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-4">
          {hrefCuenta ? (
            <Link
              href={hrefCuenta}
              className="hidden font-extrabold text-texto no-underline hover:text-comprar md:inline"
            >
              Mi cuenta
            </Link>
          ) : null}
          <Link
            href={hrefCarrito}
            aria-label={textoCarrito}
            className="relative flex size-11 items-center justify-center rounded-full bg-fondo text-texto contorno"
          >
            <IconoBolsa />
            {cantidadCarrito > 0 ? (
              <span
                aria-hidden="true"
                className="absolute -top-1.5 -right-1.5 flex h-5.5 min-w-5.5 items-center justify-center rounded-full border-2 border-fondo bg-comprar px-1 text-xs font-extrabold text-sobre-comprar"
              >
                {cantidadCarrito}
              </span>
            ) : null}
          </Link>
        </div>
      </div>
    </header>
  );
}
