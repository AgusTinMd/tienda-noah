import { unir } from "./clases";

export interface PasoPedido {
  titulo: string;
  detalle?: string;
  estado: "hecho" | "actual" | "pendiente";
}

const marcas = {
  hecho: "bg-oscuro text-sobre-oscuro",
  actual: "bg-acento",
  pendiente: "bg-fondo",
};

/**
 * Línea de tiempo del pedido. El paso en curso lleva aria-current="step"; cada paso dice si está
 * listo, en curso o pendiente para los lectores de pantalla.
 */
export function PasosPedido({ pasos, className }: { pasos: PasoPedido[]; className?: string }) {
  return (
    <ol className={unir("flex flex-col", className)}>
      {pasos.map((paso, indice) => (
        <li
          key={paso.titulo}
          aria-current={paso.estado === "actual" ? "step" : undefined}
          className="relative flex gap-4 pb-5 last:pb-0"
        >
          {indice < pasos.length - 1 ? (
            <span
              aria-hidden="true"
              className={unir(
                "absolute top-7 bottom-0 left-[13px] w-[3px]",
                paso.estado === "hecho" ? "bg-oscuro" : "bg-deshabilitado",
              )}
            />
          ) : null}
          <span
            aria-hidden="true"
            className={unir(
              "relative flex size-7 shrink-0 items-center justify-center rounded-full border-[2.5px] border-contorno text-sm font-extrabold",
              marcas[paso.estado],
            )}
          >
            {paso.estado === "hecho" ? "✓" : null}
          </span>
          <div>
            <p
              className={unir("font-extrabold", paso.estado === "pendiente" && "text-texto-suave")}
            >
              {paso.titulo}
              <span className="sr-only">
                {paso.estado === "hecho"
                  ? " (listo)"
                  : paso.estado === "actual"
                    ? " (en curso)"
                    : " (pendiente)"}
              </span>
            </p>
            {paso.detalle ? <p className="text-sm text-texto-suave">{paso.detalle}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
