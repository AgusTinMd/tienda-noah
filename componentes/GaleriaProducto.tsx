"use client";

import Image from "next/image";
import { useState } from "react";
import { unir } from "./clases";
import { GatoAsomado } from "./GatoAsomado";

export interface FotoGaleria {
  url: string;
  alt: string;
}

/**
 * Fotos de la ficha: la grande y, si hay más de una, miniaturas para cambiarla.
 * `recorte`: el dibujo va entero sobre el color destacado; `foto`: la foto llena el recuadro.
 */
export function GaleriaProducto({
  fotos,
  presentacion = "foto",
  agotado = false,
  className,
}: {
  fotos: FotoGaleria[];
  presentacion?: "foto" | "recorte";
  agotado?: boolean;
  className?: string;
}) {
  const [actual, setActual] = useState(0);
  const foto = fotos[actual] ?? fotos[0];

  return (
    <div className={className}>
      <div
        className={unir(
          "relative aspect-square rounded-grande contorno md:aspect-[6/5]",
          presentacion === "recorte" ? "bg-destacado" : "bg-banda",
        )}
      >
        <GatoAsomado gato="negro" lado="derecha" ancho={84} className="right-10" />
        <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
          {foto ? (
            <Image
              src={foto.url}
              alt={foto.alt}
              fill
              preload
              sizes="(min-width: 768px) 560px, 100vw"
              className={unir(
                presentacion === "recorte" ? "object-contain p-[12%]" : "object-contain p-6",
                agotado && "opacity-60",
              )}
            />
          ) : null}
        </div>
      </div>
      {fotos.length > 1 ? (
        <ul className="mt-3 flex gap-3" aria-label="Fotos del producto">
          {fotos.map((miniatura, indice) => (
            <li key={miniatura.url}>
              <button
                type="button"
                onClick={() => setActual(indice)}
                aria-pressed={indice === actual}
                aria-label={`Ver foto ${indice + 1} de ${fotos.length}`}
                className="relative block size-16 overflow-hidden rounded-xl border-2 border-contorno bg-banda aria-pressed:border-[3px] aria-pressed:outline-2 aria-pressed:outline-acento md:size-20"
              >
                <Image src={miniatura.url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
