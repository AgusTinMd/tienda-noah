import { useId } from "react";
import { unir } from "./clases";
import { textoEstrellas } from "./resenas";

const PUNTA = "M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z";

/** Una estrella con contorno; `lleno` va de 0 a 1 (media estrella = 0.5). */
export function Estrella({ lleno, tamanio }: { lleno: number; tamanio: number }) {
  const id = useId();
  const parte = Math.max(0, Math.min(1, lleno));
  return (
    <svg
      width={tamanio}
      height={tamanio}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <clipPath id={id}>
          <rect x="0" y="0" width={24 * parte} height="24" />
        </clipPath>
      </defs>
      <path d={PUNTA} className="fill-fondo" />
      {parte > 0 ? <path d={PUNTA} clipPath={`url(#${id})`} className="fill-acento" /> : null}
      <path
        d={PUNTA}
        fill="none"
        className="stroke-contorno"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Puntaje de 1 a 5 con estrellas. Para lectores de pantalla es una imagen con el texto
 * "4,5 de 5 estrellas"; el promedio se redondea a la media estrella más cercana al dibujar.
 */
export function Estrellas({
  puntaje,
  tamanio = 16,
  className,
}: {
  puntaje: number;
  tamanio?: number;
  className?: string;
}) {
  const dibujado = Math.round(puntaje * 2) / 2;
  return (
    <span
      role="img"
      aria-label={`${textoEstrellas(puntaje)} estrellas`}
      className={unir("inline-flex gap-0.5 align-middle", className)}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <Estrella key={i} lleno={dibujado - i} tamanio={tamanio} />
      ))}
    </span>
  );
}
