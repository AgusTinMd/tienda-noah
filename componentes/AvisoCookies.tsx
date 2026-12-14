"use client";

import Link from "next/link";
import { useId, useState, useSyncExternalStore } from "react";
import { Boton } from "./Boton";
import { unir } from "./clases";

import {
  CLAVE_COOKIES,
  guardarDecision,
  leerDecision,
  VERSION_CON_OPCIONALES,
  VERSION_SOLO_NECESARIAS,
  type DecisionCookies,
} from "./decision-cookies";

export type { DecisionCookies } from "./decision-cookies";

/** Escucha la elección hecha en otra pestaña. */
function suscribir(avisar: () => void) {
  const alCambiar = (e: StorageEvent) => {
    if (e.key === null || e.key === CLAVE_COOKIES) avisar();
  };
  window.addEventListener("storage", alCambiar);
  return () => window.removeEventListener("storage", alCambiar);
}

/**
 * Aviso de cookies. No activa nada: quien lo usa recibe la decisión en `alDecidir`. Recuerda la
 * elección en este navegador (decision-cookies.ts) con una versión, así no vuelve a salir hasta
 * que cambie qué cookies se usan. Con `visible` se controla desde afuera (p. ej. vistas previas).
 *
 * En el servidor y durante la hidratación no se muestra: aparece recién en el navegador, si no
 * hay elección guardada. Así no parpadea para quien ya eligió.
 *
 * Hoy la tienda usa solo cookies necesarias (sesión y carrito): el aviso informa y se cierra con
 * "Entendido". Cuando se sume analítica o publicidad, se pasa `opcionales` y pide permiso con
 * "Aceptar" y "Solo las necesarias", con `textoOpcionales` contando para qué se usan.
 */
export function AvisoCookies({
  visible,
  alDecidir,
  hrefInfo,
  opcionales = false,
  textoOpcionales = "Además de las necesarias, usamos cookies para saber cómo llegás a la tienda y medir la publicidad. Solo se activan si aceptás.",
  version = opcionales ? VERSION_CON_OPCIONALES : VERSION_SOLO_NECESARIAS,
  className,
}: {
  visible?: boolean;
  alDecidir?: (decision: DecisionCookies) => void;
  /** Página con más información sobre las cookies. */
  hrefInfo?: string;
  /** Hay cookies que necesitan permiso (analítica o publicidad). Hoy, no. */
  opcionales?: boolean;
  /** Para qué se usan las cookies opcionales, cuando las haya. */
  textoOpcionales?: string;
  /** Versión del aviso: si no coincide con la guardada, vuelve a salir. */
  version?: string;
  className?: string;
}) {
  const [cerrado, setCerrado] = useState(false);
  // "pendiente" en el servidor y en la hidratación; en el navegador, si ya eligió o no.
  const guardada = useSyncExternalStore(
    suscribir,
    () => (leerDecision(version) ? "elegida" : "sin_elegir"),
    () => "pendiente",
  );
  const idTitulo = useId();
  const idTexto = useId();
  const mostrar = visible ?? (!cerrado && guardada === "sin_elegir");

  if (!mostrar) return null;

  function decidir(decision: DecisionCookies) {
    setCerrado(true);
    guardarDecision(version, decision);
    alDecidir?.(decision);
  }

  return (
    <section
      role="region"
      aria-labelledby={idTitulo}
      aria-describedby={idTexto}
      className={unir(
        "fixed inset-x-2.5 bottom-2.5 z-40 rounded-[22px] bg-fondo p-4 shadow-flotante contorno",
        "md:right-auto md:bottom-6 md:left-8 md:flex md:w-[560px] md:items-center md:gap-5 md:px-5",
        className,
      )}
    >
      <div className="md:flex-1">
        <h2 id={idTitulo} className="text-lg">
          {opcionales ? "¿Te molestan unas cookies?" : "Usamos solo las cookies necesarias"}
        </h2>
        <p id={idTexto} className="mt-1.5 text-sm leading-relaxed">
          {opcionales
            ? textoOpcionales
            : "Sirven para que funcionen tu sesión y el carrito. Si más adelante sumamos analítica o publicidad, te vamos a pedir permiso antes."}{" "}
          {hrefInfo ? (
            <Link href={hrefInfo} className="font-extrabold text-texto">
              Más info
            </Link>
          ) : null}
        </p>
      </div>
      <div className="mt-3 flex gap-2 md:mt-0 md:w-44 md:flex-col">
        {opcionales ? (
          <>
            <Boton variante="oscuro" tamano="chico" ancho onClick={() => decidir("todas")}>
              Aceptar
            </Boton>
            <Boton variante="contorno" tamano="chico" ancho onClick={() => decidir("necesarias")}>
              Solo las necesarias
            </Boton>
          </>
        ) : (
          <Boton variante="oscuro" tamano="chico" ancho onClick={() => decidir("necesarias")}>
            Entendido
          </Boton>
        )}
      </div>
    </section>
  );
}
