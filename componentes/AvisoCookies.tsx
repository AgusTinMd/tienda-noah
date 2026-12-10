"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Boton } from "./Boton";
import { unir } from "./clases";

export type DecisionCookies = "todas" | "necesarias";

/**
 * Aviso de cookies. Solo la parte visual: no guarda la elección ni activa nada. Quien lo usa
 * recibe la decisión en `alDecidir` y decide si mostrarlo con `visible`.
 * Si no se pasa `visible`, se esconde solo al elegir (hasta recargar la página).
 */
export function AvisoCookies({
  visible,
  alDecidir,
  hrefInfo,
  className,
}: {
  visible?: boolean;
  alDecidir?: (decision: DecisionCookies) => void;
  /** Página con más información sobre las cookies. */
  hrefInfo?: string;
  className?: string;
}) {
  const [cerrado, setCerrado] = useState(false);
  const idTitulo = useId();
  const idTexto = useId();
  const mostrar = visible ?? !cerrado;

  if (!mostrar) return null;

  function decidir(decision: DecisionCookies) {
    setCerrado(true);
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
          ¿Te molestan unas cookies?
        </h2>
        <p id={idTexto} className="mt-1.5 text-sm leading-relaxed">
          Las usamos para saber cómo llegás a la tienda y medir la publicidad. Solo se activan si
          aceptás.{" "}
          {hrefInfo ? (
            <Link href={hrefInfo} className="font-extrabold text-texto">
              Más info
            </Link>
          ) : null}
        </p>
      </div>
      <div className="mt-3 flex gap-2 md:mt-0 md:w-44 md:flex-col">
        <Boton variante="oscuro" tamano="chico" ancho onClick={() => decidir("todas")}>
          Aceptar
        </Boton>
        <Boton variante="contorno" tamano="chico" ancho onClick={() => decidir("necesarias")}>
          Solo las necesarias
        </Boton>
      </div>
    </section>
  );
}
