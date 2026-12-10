import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { unir } from "./clases";

export type VarianteBoton = "comprar" | "oscuro" | "contorno";

const variantes: Record<VarianteBoton, string> = {
  comprar: "bg-comprar text-sobre-comprar hover:bg-comprar-hover",
  oscuro: "bg-oscuro text-sobre-oscuro hover:opacity-90",
  contorno: "bg-fondo text-texto contorno-interno hover:bg-banda",
};

const tamanos = {
  normal: "min-h-12 px-6 text-base",
  chico: "min-h-11 px-4 text-sm",
};

const deshabilitado =
  "cursor-not-allowed bg-deshabilitado text-sobre-deshabilitado shadow-none hover:bg-deshabilitado hover:opacity-100";

interface PropsComunes {
  variante?: VarianteBoton;
  tamano?: keyof typeof tamanos;
  /** Ocupa todo el ancho disponible. */
  ancho?: boolean;
  /** Ícono antes del texto. Es decorativo: el texto del botón ya dice qué hace. */
  icono?: ReactNode;
  className?: string;
  children: ReactNode;
}

type PropsBoton = PropsComunes &
  Omit<ComponentProps<"button">, keyof PropsComunes> & { href?: undefined };
type PropsEnlace = PropsComunes &
  Omit<ComponentProps<typeof Link>, keyof PropsComunes> & {
    href: ComponentProps<typeof Link>["href"];
    disabled?: boolean;
  };

/**
 * Botón de la marca. Con `href` es un enlace con forma de botón.
 * - comprar: la acción principal (agregar al carrito, confirmar pedido).
 * - oscuro: acciones secundarias fuertes (suscribirme, subir comprobante).
 * - contorno: alternativas (seguir comprando, continuar con Google).
 */
export function Boton(props: PropsBoton | PropsEnlace) {
  const {
    variante = "comprar",
    tamano = "normal",
    ancho = false,
    icono,
    className,
    children,
    ...resto
  } = props;
  const inactivo = Boolean(resto.disabled);
  const clases = unir(
    "inline-flex items-center justify-center gap-2 rounded-full font-texto font-extrabold leading-tight no-underline transition-colors",
    tamanos[tamano],
    inactivo ? deshabilitado : variantes[variante],
    ancho && "w-full",
    className,
  );
  const contenido = (
    <>
      {icono ? (
        <span aria-hidden="true" className="flex shrink-0">
          {icono}
        </span>
      ) : null}
      {children}
    </>
  );

  if (resto.href !== undefined) {
    const { disabled, href, ...enlace } = resto as PropsEnlace;
    if (disabled) {
      // Un enlace no se puede deshabilitar: se muestra igual pero sin destino.
      return (
        <span role="link" aria-disabled="true" className={clases}>
          {contenido}
        </span>
      );
    }
    return (
      <Link href={href} className={clases} {...enlace}>
        {contenido}
      </Link>
    );
  }

  const { type = "button", ...boton } = resto as PropsBoton;
  return (
    <button type={type} className={clases} {...boton}>
      {contenido}
    </button>
  );
}
