import Link from "next/link";
import type { ReactNode } from "react";
import {
  IconoAjustes,
  IconoArchivo,
  IconoCarpeta,
  IconoDevolver,
  IconoEstrella,
  IconoInicio,
  IconoMapa,
  IconoMas,
  IconoPedidos,
  IconoProductos,
  IconoSobre,
  IconoTienda,
} from "@/componentes/iconos";
import {
  seccionesInferiores,
  seccionesLaterales,
  type ClaveSeccion,
  type SeccionPanel,
} from "../navegacion";
import { EnlacePanel } from "./EnlacePanel";

const iconos: Record<ClaveSeccion, (p: { tamano?: number }) => ReactNode> = {
  inicio: IconoInicio,
  pedidos: IconoPedidos,
  productos: IconoProductos,
  categorias: IconoCarpeta,
  "mail-club": IconoSobre,
  zonas: IconoMapa,
  resenas: IconoEstrella,
  arrepentimientos: IconoDevolver,
  configuracion: IconoAjustes,
  "datos-legales": IconoArchivo,
  mas: IconoMas,
};

/** El número rojo de pendientes. */
export function Contador({ cantidad, className }: { cantidad: number; className: string }) {
  if (cantidad <= 0) return null;
  return (
    <span
      className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-comprar px-1 text-[0.7rem] font-extrabold text-sobre-comprar ${className}`}
    >
      {cantidad}
      <span className="sr-only"> por revisar</span>
    </span>
  );
}

interface Props {
  nombreTienda: string;
  /**
   * El número rojo junto a "Pedidos" (comprobantes y pagos por revisar). Es una función porque va
   * en dos lugares con distinta posición; quien usa el marco decide si lo carga con Suspense.
   */
  contador: (className: string) => ReactNode;
  /**
   * El número rojo junto a "Arrepentimientos" (solicitudes pendientes, con plazo legal). En el
   * celular va en "Más", que es donde está la sección.
   */
  contadorArrepentimientos?: (className: string) => ReactNode;
  /** El botón de salir (necesita la sesión, así que lo arma quien usa el marco). */
  salir: ReactNode;
  /** Ruta fija, para la vista previa. */
  ruta?: string;
  children: ReactNode;
}

/**
 * Estructura del panel: menú lateral en la compu y barra de abajo en el celular.
 * Más sobrio que la tienda: sin gatos ni pie, con la misma letra y los mismos colores.
 */
export function MarcoPanel({
  nombreTienda,
  contador,
  contadorArrepentimientos,
  salir,
  ruta,
  children,
}: Props) {
  const contadorDe = (s: SeccionPanel, className: string) => {
    if (s.clave === "pedidos") return contador(className);
    if (s.clave === "arrepentimientos" || s.clave === "mas")
      return contadorArrepentimientos?.(className) ?? null;
    return null;
  };

  return (
    <div className="flex min-h-screen flex-1">
      <a
        href="#contenido-panel"
        className="sr-only z-50 rounded-full bg-oscuro px-4 py-2 font-extrabold text-sobre-oscuro focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>

      <nav
        aria-label="Secciones del panel"
        className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-1 overflow-y-auto border-r-[length:var(--marca-contorno)] border-contorno bg-banda px-4 py-6 md:flex"
      >
        <p className="ml-3.5 font-titulos text-2xl font-bold">{nombreTienda}</p>
        <p className="mb-4 ml-3.5 text-xs font-extrabold tracking-wide text-texto-suave uppercase">
          Panel
        </p>
        {seccionesLaterales.map((s) => {
          const Icono = iconos[s.clave];
          return (
            <EnlacePanel
              key={s.clave}
              seccion={s}
              ruta={ruta}
              className="flex min-h-11 items-center gap-3 rounded-campo px-3.5 font-extrabold no-underline hover:bg-fondo aria-[current=page]:bg-fondo aria-[current=page]:contorno-interno"
            >
              <Icono />
              {s.texto}
              {contadorDe(s, "ml-auto")}
            </EnlacePanel>
          );
        })}
        <div className="mt-auto flex flex-col gap-1 pt-6">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-3 rounded-campo px-3.5 font-extrabold no-underline hover:bg-fondo"
          >
            <IconoTienda />
            Ver mi tienda
          </Link>
          <div className="px-3.5">{salir}</div>
        </div>
      </nav>

      <main id="contenido-panel" className="min-w-0 flex-1 pb-28 md:pb-10">
        {children}
      </main>

      <nav
        aria-label="Secciones del panel"
        className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t-2 border-banda bg-fondo px-1.5 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
      >
        {seccionesInferiores.map((s) => {
          const Icono = iconos[s.clave];
          return (
            <EnlacePanel
              key={s.clave}
              seccion={s}
              ruta={ruta}
              className="relative flex min-h-14 min-w-[4.5rem] flex-col items-center justify-center gap-0.5 rounded-tarjeta text-xs font-extrabold no-underline aria-[current=page]:bg-retrato"
            >
              <Icono />
              {s.texto}
              {contadorDe(s, "absolute top-0.5 right-3")}
            </EnlacePanel>
          );
        })}
      </nav>
    </div>
  );
}
