import type { ReactNode } from "react";
import { unir } from "./clases";

export interface FilaResumen {
  etiqueta: string;
  valor: ReactNode;
}

/** Caja de resumen (subtotal, envío, total) con los botones debajo. */
export function ResumenCompra({
  titulo = "Resumen",
  filas,
  total,
  children,
  className,
}: {
  titulo?: string;
  filas: FilaResumen[];
  total?: FilaResumen;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label={titulo}
      className={unir("rounded-tarjeta bg-banda p-5 contorno", className)}
    >
      <h2 className="sr-only">{titulo}</h2>
      <dl className="space-y-2">
        {filas.map((fila) => (
          <div key={fila.etiqueta} className="flex items-baseline justify-between gap-4">
            <dt>{fila.etiqueta}</dt>
            <dd className="text-right font-extrabold">{fila.valor}</dd>
          </div>
        ))}
        {total ? (
          <div className="flex items-baseline justify-between gap-4 border-t-2 border-contorno pt-3">
            <dt className="text-lg font-extrabold">{total.etiqueta}</dt>
            <dd className="font-titulos text-2xl font-bold">{total.valor}</dd>
          </div>
        ) : null}
      </dl>
      {children ? <div className="mt-4 flex flex-col gap-2">{children}</div> : null}
    </section>
  );
}
