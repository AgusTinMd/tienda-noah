"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type ReactNode } from "react";
import { Boton } from "@/componentes/Boton";
import { Campo } from "@/componentes/Campo";
import { Tarjeta } from "@/componentes/Tarjeta";
import { Interruptor } from "../_piezas/Interruptor";
import {
  normalizar,
  revisarConfiguracion,
  type ErroresConfiguracion,
  type TextosNumeros,
} from "./revisar";
import type { AdminPanel, Configuracion, GuardarConfiguracion } from "./tipos";

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId();
  return (
    <Tarjeta como="section" aria-labelledby={id} className="flex flex-col gap-4 p-4 md:p-6">
      <h2 id={id} className="text-xl md:text-2xl">
        {titulo}
      </h2>
      {children}
    </Tarjeta>
  );
}

const textosDe = (c: Configuracion): TextosNumeros => ({
  umbralStockBajo: String(c.umbralStockBajo),
  diaCorteMailClub: String(c.diaCorteMailClub),
});

type CampoTexto = "alias" | "cbu" | "titular" | "banco" | "emailAvisos" | "telefonoAvisos";

/**
 * Configuración de la tienda: datos para transferencias, avisos de pedidos, mail club y stock
 * bajo. Muestra también quién entra al panel, sin poder cambiarlo desde acá.
 */
export function FormularioConfiguracion({
  configuracion: inicial,
  admins,
  guardar,
}: {
  configuracion: Configuracion;
  admins: AdminPanel[];
  guardar: GuardarConfiguracion;
}) {
  const router = useRouter();
  const idForm = useId();
  const [enCurso, iniciar] = useTransition();
  const [c, setC] = useState(inicial);
  const [textos, setTextos] = useState(textosDe(inicial));
  const [errores, setErrores] = useState<ErroresConfiguracion>({});
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const texto = (campo: CampoTexto) => ({
    value: c[campo],
    onChange: (ev: { target: { value: string } }) =>
      setC((x) => ({ ...x, [campo]: ev.target.value })),
    error: errores[campo],
  });
  const numero = (campo: keyof TextosNumeros) => ({
    value: textos[campo],
    onChange: (ev: { target: { value: string } }) =>
      setTextos((t) => ({ ...t, [campo]: ev.target.value })),
    error: errores[campo],
    inputMode: "numeric" as const,
    maxLength: 3,
  });

  /** Lleva el foco al primer campo marcado, cuando React ya lo pintó. */
  const enfocarError = () =>
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`#${CSS.escape(idForm)} [aria-invalid="true"]`)?.focus(),
    );

  function enviar() {
    setError(null);
    setAviso(null);
    const datos = normalizar(c, textos);
    const e = revisarConfiguracion(datos, textos);
    setErrores(e);
    if (Object.keys(e).length > 0) {
      setError("Revisá los campos marcados.");
      enfocarError();
      return;
    }
    iniciar(async () => {
      const r = await guardar(datos).catch(() => null);
      if (!r) return setError("Algo falló de nuestro lado. Probá de nuevo en un rato.");
      if (!r.ok) {
        const campo = "campo" in r && r.campo !== "avisosWhatsapp" ? r.campo : undefined;
        setErrores(campo ? { [campo]: r.mensaje } : {});
        setError(campo ? "Revisá los campos marcados." : r.mensaje);
        enfocarError();
        return;
      }
      setC(r.configuracion);
      setTextos(textosDe(r.configuracion));
      setAviso("Listo: guardaste la configuración.");
      router.refresh();
    });
  }

  const sinTransferencia = !c.alias.trim() && !c.cbu.trim() && !c.titular.trim();
  const botonGuardar = (
    <Boton type="submit" form={idForm} disabled={enCurso}>
      {enCurso ? "Guardando…" : "Guardar cambios"}
    </Boton>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 md:px-10 md:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[1.6rem] md:text-4xl">Configuración</h1>
        <div className="hidden md:block">{botonGuardar}</div>
      </div>

      <p
        aria-live="polite"
        className="mt-4 rounded-campo bg-retrato px-4 py-3 font-bold empty:hidden"
      >
        {aviso}
      </p>
      <p
        role="alert"
        className="mt-4 rounded-campo bg-error-claro px-4 py-3 font-bold text-error empty:hidden"
      >
        {error}
      </p>

      <form
        id={idForm}
        noValidate
        onSubmit={(ev) => {
          ev.preventDefault();
          enviar();
        }}
        className="mt-4 grid items-start gap-4 md:grid-cols-2 md:gap-6"
      >
        <div className="flex flex-col gap-4 md:gap-6">
          <Seccion titulo="Datos para transferencias">
            <Campo etiqueta="Alias" {...texto("alias")} autoComplete="off" maxLength={20} />
            <Campo
              etiqueta="CBU o CVU"
              {...texto("cbu")}
              inputMode="numeric"
              autoComplete="off"
              maxLength={30}
            />
            <Campo etiqueta="Titular de la cuenta" {...texto("titular")} maxLength={100} />
            <Campo
              etiqueta="Banco o billetera"
              ayuda="Opcional. Por ejemplo, Mercado Pago o Banco Macro."
              {...texto("banco")}
              maxLength={60}
            />
            {sinTransferencia ? (
              <p className="rounded-tarjeta bg-acento-claro px-4 py-3 text-sm leading-relaxed">
                <strong>Sin estos datos, la tienda no ofrece pagar por transferencia.</strong>{" "}
                Alias, CBU y titular van los tres juntos.
              </p>
            ) : (
              <div className="rounded-tarjeta bg-acento-claro px-4 py-3 text-sm leading-relaxed">
                <p className="font-extrabold">Así lo ve quien compra:</p>
                <p className="break-words">
                  Alias {c.alias.trim() || "—"} · CBU {c.cbu.replace(/[\s.-]/g, "") || "—"} ·
                  Titular {c.titular.trim() || "—"}
                  {c.banco.trim() ? ` · ${c.banco.trim()}` : ""}
                </p>
              </div>
            )}
            <p className="text-sm font-bold">Revisalos bien: si están mal, la plata no te llega.</p>
          </Seccion>

          <Seccion titulo="Mail club">
            <Campo
              etiqueta="Día de corte"
              ayuda="Lo que se compra hasta ese día del mes entra en la carta de ese mes. Del 1 al 28."
              {...numero("diaCorteMailClub")}
              required
            />
          </Seccion>
        </div>

        <div className="flex flex-col gap-4 md:gap-6">
          <Seccion titulo="Avisos de pedidos">
            <p className="text-sm leading-relaxed text-texto-suave">
              Te avisamos cuando entra un pedido o un comprobante.
            </p>
            <Campo
              etiqueta="Email para avisos"
              ayuda="Opcional. Si lo cargás, te llega un email con cada pedido."
              type="email"
              {...texto("emailAvisos")}
              autoComplete="email"
            />
            <Interruptor
              etiqueta="Avisos por WhatsApp"
              activo={c.avisosWhatsapp}
              cambiar={(v) => setC((x) => ({ ...x, avisosWhatsapp: v }))}
            />
            <p className="rounded-campo bg-banda px-3 py-2 text-sm leading-relaxed font-bold">
              Próximamente: por ahora los avisos llegan solo por email.
            </p>
            {c.avisosWhatsapp || c.telefonoAvisos ? (
              <>
                <Campo
                  etiqueta="Tu número de WhatsApp"
                  type="tel"
                  inputMode="tel"
                  placeholder="381 555-0100"
                  {...texto("telefonoAvisos")}
                  autoComplete="tel"
                  required={c.avisosWhatsapp}
                />
                <p className="text-sm leading-relaxed text-texto-suave">
                  Para activarlo, mandale una vez desde tu celular el mensaje que te indica
                  CallMeBot (el servicio que te manda los avisos). Después no hace falta repetirlo.
                </p>
              </>
            ) : null}
          </Seccion>

          <Seccion titulo="Stock bajo">
            <Campo
              etiqueta="Avisarme cuando queden"
              ayuda="Unidades o menos. Vale para todos los productos."
              {...numero("umbralStockBajo")}
              required
            />
          </Seccion>

          <Seccion titulo="Quién entra al panel">
            {admins.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {admins.map((a) => (
                  <li key={a.email} className="rounded-campo px-3 py-2 contorno-interno">
                    <span className="block font-extrabold">
                      {a.nombre ?? a.email}
                      {a.sosVos ? (
                        <span className="font-normal text-texto-suave"> (vos)</span>
                      ) : null}
                    </span>
                    {a.nombre ? (
                      <span className="block text-sm break-all text-texto-suave">{a.email}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="text-sm leading-relaxed text-texto-suave">
              Para sumar o sacar a alguien, pedíselo a quien administra la tienda: no se cambia
              desde acá.
            </p>
          </Seccion>
        </div>
      </form>

      <div className="sticky bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 -mx-4 mt-4 border-t-2 border-banda bg-fondo px-4 py-3 md:hidden">
        <div className="flex [&>*]:flex-1">{botonGuardar}</div>
      </div>
    </div>
  );
}
