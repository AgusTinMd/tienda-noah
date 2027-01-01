import Link from "next/link";
import type { ReactNode } from "react";
import { GatoAsomado } from "./GatoAsomado";
import { IconoInstagram } from "./iconos";
import type { EnlaceNav } from "./Encabezado";

/**
 * Pie de página: nombre, eslogan, enlaces, Instagram y el newsletter (en `newsletter`, por ejemplo
 * <FormNewsletter />, para que la acción la ponga quien lo usa).
 */
export function Pie({
  nombre,
  eslogan,
  texto,
  enlaces,
  legales = [],
  arrepentimiento,
  instagram,
  newsletter,
  anio = 2026,
}: {
  nombre: string;
  eslogan: string;
  texto?: string;
  enlaces: EnlaceNav[];
  /** Páginas legales, en la línea de abajo. */
  legales?: EnlaceNav[];
  /** Botón de arrepentimiento (Res. 424/2020): va destacado, a la vista en toda la tienda. */
  arrepentimiento?: EnlaceNav;
  /** Usuario sin arroba. Si es null no se muestra. */
  instagram?: string | null;
  newsletter?: ReactNode;
  anio?: number;
}) {
  return (
    <footer className="relative mt-20 bg-oscuro text-sobre-oscuro [&_*:focus-visible]:outline-sobre-oscuro">
      <GatoAsomado gato="naranja" lado="derecha" ancho={72} className="md:right-auto md:left-24" />
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-8 md:grid-cols-[1fr_auto_1.3fr] md:px-8">
        <div>
          <p className="font-titulos text-2xl font-bold">{nombre}</p>
          <p className="mt-1 text-sm text-banda">{eslogan}</p>
          {texto ? <p className="mt-3 max-w-xs text-sm text-banda">{texto}</p> : null}
          {instagram ? (
            <a
              href={`https://www.instagram.com/${instagram}/`}
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-fondo px-4 text-sm font-extrabold text-texto no-underline"
            >
              <IconoInstagram />@{instagram}
            </a>
          ) : null}
        </div>
        <nav aria-label="Pie de página">
          <ul className="grid grid-cols-2 gap-x-8 gap-y-1 text-[15px] font-extrabold">
            {enlaces.map((enlace) => (
              <li key={enlace.href}>
                <Link
                  href={enlace.href}
                  className="inline-flex min-h-10 items-center text-sobre-oscuro no-underline hover:underline"
                >
                  {enlace.texto}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {newsletter ? <div>{newsletter}</div> : null}
      </div>
      <div className="mx-auto flex max-w-6xl flex-col gap-3 border-t border-banda/30 px-5 pt-4 pb-6 md:flex-row md:items-center md:justify-between md:px-8">
        {legales.length > 0 || arrepentimiento ? (
          <nav aria-label="Legales" className="flex flex-col gap-3 md:flex-row md:items-center">
            {arrepentimiento ? (
              <Link
                href={arrepentimiento.href}
                className="inline-flex min-h-11 items-center self-start rounded-full border-2 border-sobre-oscuro px-4 text-sm font-extrabold text-sobre-oscuro no-underline hover:bg-sobre-oscuro hover:text-oscuro"
              >
                {arrepentimiento.texto}
              </Link>
            ) : null}
            {legales.length > 0 ? (
              <ul className="flex flex-wrap gap-x-5 text-sm">
                {legales.map((enlace) => (
                  <li key={enlace.href}>
                    <Link
                      href={enlace.href}
                      className="inline-flex min-h-10 items-center text-sobre-oscuro underline-offset-2 hover:underline"
                    >
                      {enlace.texto}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </nav>
        ) : null}
        <p className="text-xs text-banda">
          © {anio} {nombre}
        </p>
      </div>
    </footer>
  );
}
