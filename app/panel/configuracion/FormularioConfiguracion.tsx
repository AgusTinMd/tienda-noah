"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type ReactNode } from "react";
import { Boton } from "@/componentes/Boton";
import { Campo } from "@/componentes/Campo";
import { Tarjeta } from "@/componentes/Tarjeta";
import { Interruptor } from "../_piezas/Interruptor";
import { normalizar, revisarConfiguracion, type ErroresConfiguracion } from "./revisar";
import type { AdminPanel, ConfiguracionPanel, GuardarConfiguracion } from "./tipos";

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

/**
 * Configuración de la tienda: datos para transferencias, avisos de pedidos y stock bajo.
 * Muestra también quién tiene acceso al panel, sin poder cambiarlo desde acá.
 */
export function FormularioConfiguracion({
  configuracion: inicial,
  admins,
  guardar,
}: {
  configuracion: ConfiguracionPanel;
  admins: AdminPanel[];
  guardar: GuardarConfiguracion;
}) {
  const router = useRouter();
  const idForm = useId();
  const [enCurso, iniciar] = useTransition();
  const [c, setC] = useState(inicial);
  const [umbral, setUmbral] = useState(String(inicial.umbralStockBajo));
  const [errores, setErrores] = useState<ErroresConfiguracion>({});
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const t = c.transferencia;
  const cambiarTransferencia = (campo: keyof typeof t, valor: string) =>
    setC((x) => ({ ...x, transferencia: { ...x.transferencia, [campo]: valor } }));
  const cambiarAvisos = <K extends keyof typeof c.avisos>(campo: K, valor: (typeof c.avisos)[K]) =>
    setC((x) => ({ ...x, avisos: { ...x.avisos, [campo]: valor } }));

  /** Lleva el foco al primer campo marcado, cuando React ya lo pintó. */
  const enfocarError = () =>
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`#${CSS.escape(idForm)} [aria-invalid="true"]`)?.focus(),
    );

  function enviar() {
    setError(null);
    setAviso(null);
    const datos = normalizar({ ...c, umbralStockBajo: Number(umbral.trim()) });
    const e = revisarConfiguracion(datos, umbral);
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
        setErrores(r.campos ?? {});
        setError(r.mensaje);
        enfocarError();
        return;
      }
      setC(r.configuracion);
      setUmbral(String(r.configuracion.umbralStockBajo));
      setAviso("Listo: guardaste la configuración.");
      router.refresh();
    });
  }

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
        <Seccion titulo="Datos para transferencias">
          <Campo
            etiqueta="Alias"
            value={t.alias}
            onChange={(ev) => cambiarTransferencia("alias", ev.target.value)}
            error={errores.alias}
            autoComplete="off"
            maxLength={20}
            required
          />
          <Campo
            etiqueta="CBU o CVU"
            value={t.cbu}
            onChange={(ev) => cambiarTransferencia("cbu", ev.target.value)}
            error={errores.cbu}
            inputMode="numeric"
            autoComplete="off"
            maxLength={30}
            required
          />
          <Campo
            etiqueta="Titular de la cuenta"
            value={t.titular}
            onChange={(ev) => cambiarTransferencia("titular", ev.target.value)}
            error={errores.titular}
            maxLength={80}
            required
          />
          <Campo
            etiqueta="Banco o billetera"
            ayuda="Opcional. Por ejemplo, Mercado Pago o Banco Macro."
            value={t.banco}
            onChange={(ev) => cambiarTransferencia("banco", ev.target.value)}
            error={errores.banco}
            maxLength={60}
          />
          <div className="rounded-tarjeta bg-acento-claro px-4 py-3 text-sm leading-relaxed">
            <p className="font-extrabold">Así lo ve quien compra:</p>
            <p className="break-words">
              Alias {t.alias.trim() || "—"} · CBU {t.cbu.replace(/[\s.-]/g, "") || "—"} · Titular{" "}
              {t.titular.trim() || "—"}
              {t.banco.trim() ? ` · ${t.banco.trim()}` : ""}
            </p>
          </div>
          <p className="text-sm font-bold">Revisalos bien: si están mal, la plata no te llega.</p>
        </Seccion>

        <div className="flex flex-col gap-4 md:gap-6">
          <Seccion titulo="Avisos de pedidos">
            <Campo
              etiqueta="Email para avisos"
              ayuda="Opcional. Te llega un email cuando entra un pedido o un comprobante."
              type="email"
              value={c.avisos.email}
              onChange={(ev) => cambiarAvisos("email", ev.target.value)}
              error={errores.email}
              autoComplete="email"
            />
            <Interruptor
              etiqueta="Avisos por WhatsApp"
              activo={c.avisos.whatsapp}
              cambiar={(v) => cambiarAvisos("whatsapp", v)}
            />
            {c.avisos.whatsapp ? (
              <>
                <Campo
                  etiqueta="Tu número de WhatsApp"
                  type="tel"
                  inputMode="tel"
                  placeholder="381 555-0100"
                  value={c.avisos.telefono}
                  onChange={(ev) => cambiarAvisos("telefono", ev.target.value)}
                  error={errores.telefono}
                  autoComplete="tel"
                  required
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
              inputMode="numeric"
              value={umbral}
              onChange={(ev) => setUmbral(ev.target.value)}
              error={errores.umbralStockBajo}
              maxLength={3}
              required
            />
          </Seccion>

          <Seccion titulo="Quién entra al panel">
            {admins.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {admins.map((a) => (
                  <li key={a.email} className="rounded-campo px-3 py-2 contorno-interno">
                    <span className="block font-extrabold">{a.nombre}</span>
                    <span className="block text-sm break-all text-texto-suave">{a.email}</span>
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
