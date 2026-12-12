"use client";

import { useId } from "react";
import { Campo } from "@/componentes/Campo";
import { EMPRESAS_ENVIO, NOMBRES_EMPRESA_ENVIO, type EmpresaEnvio } from "@/app/acciones/tipos";

export interface ValorEmpresa {
  ofrecer: boolean;
  /** Tal como lo escribe Noah ("2.700"); se lee al guardar. */
  precio: string;
  plazo: string;
}

export type ValoresEmpresas = Record<EmpresaEnvio, ValorEmpresa>;
export type ErroresEmpresas = Partial<Record<EmpresaEnvio, { precio?: string; plazo?: string }>>;

/**
 * Precio y plazo de cada empresa en una zona, con la casilla para ofrecerla o no. Quien compra
 * elige entre las que estén ofrecidas.
 */
export function EnvioPorEmpresa({
  valores,
  cambiar,
  errores = {},
  errorGeneral,
}: {
  valores: ValoresEmpresas;
  cambiar: (empresa: EmpresaEnvio, cambio: Partial<ValorEmpresa>) => void;
  errores?: ErroresEmpresas;
  /** P. ej. "Ofrecé al menos una empresa". */
  errorGeneral?: string;
}) {
  const id = useId();
  return (
    <fieldset
      id={`${id}-empresas`}
      data-error={errorGeneral ? "" : undefined}
      aria-describedby={`${id}-ayuda`}
      className="flex flex-col gap-3"
    >
      <legend className="mb-1 font-extrabold">Empresas de envío</legend>
      <p id={`${id}-ayuda`} className="text-sm text-texto-suave">
        Un precio por pedido, sin importar cuántas cosas lleve. Si ofrecés las dos, quien compra
        elige; arranca marcada la más barata. El plazo es opcional y lo ve quien compra.
      </p>
      {errorGeneral ? <p className="text-sm font-bold text-error">{errorGeneral}</p> : null}
      {EMPRESAS_ENVIO.map((clave) => {
        const nombre = NOMBRES_EMPRESA_ENVIO[clave];
        const v = valores[clave];
        const e = errores[clave] ?? {};
        return (
          <fieldset
            key={clave}
            className="flex flex-col gap-3 rounded-tarjeta p-3 contorno-interno has-[input[type=checkbox]:checked]:bg-banda md:p-4"
          >
            <legend className="sr-only">{nombre}</legend>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 font-extrabold">
              <input
                type="checkbox"
                checked={v.ofrecer}
                onChange={(ev) => cambiar(clave, { ofrecer: ev.target.checked })}
                className="size-5 shrink-0 accent-oscuro"
              />
              Ofrecer {nombre} en esta zona
            </label>
            {v.ofrecer ? (
              <div className="grid grid-cols-2 gap-3">
                <Campo
                  etiqueta="Precio ($)"
                  inputMode="decimal"
                  placeholder="2.700"
                  value={v.precio}
                  onChange={(ev) => cambiar(clave, { precio: ev.target.value })}
                  error={e.precio}
                  required
                />
                <Campo
                  etiqueta="Plazo"
                  placeholder="3 a 6 días"
                  value={v.plazo}
                  onChange={(ev) => cambiar(clave, { plazo: ev.target.value })}
                  error={e.plazo}
                  maxLength={40}
                />
              </div>
            ) : null}
          </fieldset>
        );
      })}
    </fieldset>
  );
}
