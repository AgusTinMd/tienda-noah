import type { ReactNode } from "react";
import { unir } from "./clases";

export type TonoInsignia = "agotado" | "acento" | "exito" | "neutro";

const tonos: Record<TonoInsignia, string> = {
  agotado: "bg-oscuro text-sobre-oscuro",
  acento: "bg-acento text-texto",
  exito: "bg-exito text-texto",
  neutro: "bg-fondo text-texto",
};

/** Etiqueta corta de estado: "Agotado", "Nuevo", "En camino", "También en PNG". */
export function Insignia({
  tono = "neutro",
  className,
  children,
}: {
  tono?: TonoInsignia;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={unir(
        "inline-flex items-center rounded-full border-2 border-contorno px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap",
        tonos[tono],
        className,
      )}
    >
      {children}
    </span>
  );
}
