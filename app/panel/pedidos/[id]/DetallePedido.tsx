"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type ReactNode } from "react";
import {
  cancelarPedido,
  confirmarTransferencia,
  marcarEntregado,
  marcarPagoRevisado,
  rechazarTransferencia,
} from "@/app/acciones/panel/pedidos";
import type { DetallePedidoPanel, ResultadoAccionPanel } from "@/app/acciones/tipos";
import { Boton } from "@/componentes/Boton";
import { DatoCopiable } from "@/componentes/DatoCopiable";
import { EnlaceSeguimiento } from "@/componentes/EnlaceSeguimiento";
import { formatearPrecio } from "@/componentes/formato";
import { Campo, CampoSelector } from "@/componentes/Campo";
import { IconoAlerta, IconoArchivo, IconoCamion } from "@/componentes/iconos";
import { Insignia } from "@/componentes/Insignia";
import { Tarjeta, type TonoTarjeta } from "@/componentes/Tarjeta";
import { fechaConHora } from "@/componentes/tiempo";
import { Dialogo } from "../../_piezas/Dialogo";
import { hrefPedidos, TONO_ESTADO } from "../filtros";
import { EnlaceComprobante } from "./EnlaceComprobante";

const MEDIO = { transferencia: "Transferencia", mercadopago: "Mercado Pago" } as const;
const FORMATO = { fisico: "Físico", digital: "Digital (PNG)" } as const;
const fecha = (d: Date | string) => fechaConHora(new Date(d));

type Dialogos = "rechazar" | "cancelar" | "revisado" | "despachar" | null;

/** Empresas de envío que ofrece el diálogo de despacho. La primera es la de siempre. */
export const EMPRESAS_ENVIO = ["Andreani", "Correo Argentino", "OCA", "Otra"] as const;

/** Al despachar arranca elegida la empresa que eligió quien compró (o Andreani). */
export const empresaParaDespachar = (elegida: string | null): string =>
  EMPRESAS_ENVIO.find((e) => e === elegida) ?? EMPRESAS_ENVIO[0];

/** Despachar un pedido (despacharPedido). La empresa va vacía cuando es Andreani. */
export type Despachar = (
  id: string,
  numeroSeguimiento: string,
  empresa?: string,
) => Promise<ResultadoAccionPanel>;

function Bloque({
  titulo,
  tono = "blanco",
  accion,
  children,
}: {
  titulo: string;
  tono?: TonoTarjeta;
  accion?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <Tarjeta como="section" tono={tono} aria-labelledby={id} className="p-4 md:p-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id={id} className="text-lg md:text-xl">
          {titulo}
        </h2>
        {accion}
      </div>
      {children}
    </Tarjeta>
  );
}

function Linea({ a, b, fuerte }: { a: ReactNode; b: ReactNode; fuerte?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 py-1 ${fuerte ? "font-extrabold" : ""}`}>
      <span className="min-w-0">{a}</span>
      <span className="shrink-0">{b}</span>
    </div>
  );
}

/** Campo de texto largo para el motivo o la nota de una acción. */
function CampoMotivo({
  etiqueta,
  ayuda,
  valor,
  cambiar,
  requerido,
}: {
  etiqueta: string;
  ayuda: string;
  valor: string;
  cambiar: (v: string) => void;
  requerido: boolean;
}) {
  const id = useId();
  return (
    <div className="mt-4">
      <label htmlFor={id} className="mb-1.5 block text-sm font-extrabold">
        {etiqueta}{" "}
        <span className="font-normal text-texto-suave">
          {requerido ? "(obligatorio)" : "(opcional)"}
        </span>
      </label>
      <textarea
        id={id}
        value={valor}
        onChange={(e) => cambiar(e.target.value)}
        required={requerido}
        maxLength={500}
        rows={3}
        aria-describedby={`${id}-ayuda`}
        className="w-full rounded-campo border-2 border-contorno bg-fondo px-3.5 py-2.5 text-base placeholder:text-texto-suave"
      />
      <p id={`${id}-ayuda`} className="mt-1 text-sm text-texto-suave">
        {ayuda}
      </p>
    </div>
  );
}

/** Detalle de un pedido en el panel, con las acciones que su estado permite. */
export function DetallePedido({
  pedido: inicial,
  despachar,
}: {
  pedido: DetallePedidoPanel;
  despachar?: Despachar;
}) {
  const router = useRouter();
  const [pedido, setPedido] = useState(inicial);
  const [enCurso, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [dialogo, setDialogo] = useState<Dialogos>(null);
  const [texto, setTexto] = useState("");
  const [empresa, setEmpresa] = useState<string>(() => empresaParaDespachar(inicial.empresaEnvio));
  const [otraEmpresa, setOtraEmpresa] = useState("");

  const p = pedido;
  /** Solo un pedido que espera la transferencia puede tener el comprobante pendiente. */
  const esperaComprobante = p.estado === "pendiente_pago";
  const nombre = p.comprador.nombre.split(/\s+/)[0] || p.comprador.nombre;

  function abrir(d: Dialogos) {
    setError(null);
    setAviso(null);
    setTexto("");
    setEmpresa(empresaParaDespachar(pedido.empresaEnvio));
    setOtraEmpresa("");
    setDialogo(d);
  }

  /** Corre una acción; si sale bien, muestra el pedido actualizado y refresca el menú. */
  function ejecutar(accion: () => Promise<ResultadoAccionPanel>, listo: string) {
    setError(null);
    setAviso(null);
    iniciar(async () => {
      let r: ResultadoAccionPanel;
      try {
        r = await accion();
      } catch {
        setError("Algo falló de nuestro lado. Probá de nuevo en un rato.");
        return;
      }
      if (!r.ok) {
        setError(r.mensaje);
        return;
      }
      setPedido(r.pedido);
      setDialogo(null);
      setAviso(listo);
      router.refresh();
    });
  }

  const errorEnPantalla =
    error && dialogo === null ? (
      <p
        role="alert"
        className="rounded-campo bg-error-claro px-4 py-3 text-sm font-bold text-error"
      >
        {error}
      </p>
    ) : null;

  const botonesDialogo = (confirmar: string, deshabilitado = false) => (
    <>
      <p role="alert" className="mt-3 text-sm font-bold text-error empty:hidden">
        {error}
      </p>
      <div className="mt-5 flex flex-col gap-2 md:flex-row-reverse">
        <Boton type="submit" disabled={enCurso || deshabilitado} className="md:flex-1">
          {enCurso ? "Un momento…" : confirmar}
        </Boton>
        <Boton
          type="button"
          variante="contorno"
          onClick={() => setDialogo(null)}
          className="md:flex-1"
        >
          Volver
        </Boton>
      </div>
    </>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 md:px-10 md:pt-8">
      <Link href={hrefPedidos()} className="text-sm font-extrabold">
        ← Pedidos
      </Link>
      <p className="mt-2 text-xs font-extrabold tracking-wide text-texto-suave uppercase">Pedido</p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h1 className="text-[1.75rem] md:text-4xl">{p.numero}</h1>
        <Insignia tono={TONO_ESTADO[p.estado]}>{p.estadoTexto}</Insignia>
        {p.requiereRevision ? <Insignia tono="acento">Para revisar</Insignia> : null}
      </div>
      <p className="mt-1 text-sm text-texto-suave">
        {fecha(p.creadoEn)} · {MEDIO[p.medioPago]}
      </p>

      <p
        aria-live="polite"
        className="empty:hidden mt-4 rounded-campo bg-retrato px-4 py-3 font-bold"
      >
        {aviso}
      </p>

      <div className="mt-4 grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-4">
          {p.acciones.despachar && despachar ? (
            <Bloque titulo="Para despachar" tono="banda">
              <div className="flex gap-3">
                <span className="shrink-0">
                  <IconoCamion />
                </span>
                <p className="leading-relaxed">
                  Está pagado. Cuando lo lleves a la sucursal, cargá el número de seguimiento: le
                  mandamos a {nombre} un email para que siga el envío.
                </p>
              </div>
              <Boton className="mt-3" onClick={() => abrir("despachar")} disabled={enCurso}>
                Marcar como despachado
              </Boton>
            </Bloque>
          ) : null}

          {p.requiereRevision ? (
            <Bloque titulo="Pago de Mercado Pago para revisar" tono="acento-claro">
              <div className="flex gap-3">
                <span className="shrink-0">
                  <IconoAlerta />
                </span>
                <p className="leading-relaxed">
                  Mercado Pago aprobó un pago que no coincide con este pedido (otro monto, o llegó
                  cuando el pedido ya estaba cancelado). Por eso no lo di por pagado. Revisalo en
                  Mercado Pago y, cuando lo resuelvas, marcalo como revisado.
                </p>
              </div>
              {p.mercadoPagoPago ? (
                <div className="mt-2 rounded-campo bg-fondo px-4">
                  <DatoCopiable
                    etiqueta="Número de pago en Mercado Pago"
                    valor={p.mercadoPagoPago}
                  />
                </div>
              ) : null}
              {p.acciones.marcarPagoRevisado ? (
                <Boton
                  variante="oscuro"
                  tamano="chico"
                  className="mt-3"
                  onClick={() => abrir("revisado")}
                >
                  Ya lo revisé
                </Boton>
              ) : null}
            </Bloque>
          ) : null}

          {p.medioPago === "transferencia" &&
          (p.comprobante || p.comprobantesRechazados.length > 0 || esperaComprobante) ? (
            <Bloque titulo="Comprobante">
              {p.comprobante ? (
                <div className="flex items-start gap-3">
                  <span className="flex h-16 w-13 shrink-0 items-center justify-center rounded-campo bg-acento-claro contorno-interno">
                    <IconoArchivo />
                  </span>
                  <div className="flex flex-col gap-2">
                    <p className="text-sm text-texto-suave">
                      {p.comprobante.subidoEn
                        ? `Subido el ${fecha(p.comprobante.subidoEn)}`
                        : "Subido"}
                    </p>
                    <EnlaceComprobante
                      key={p.comprobante.url}
                      pedidoId={p.id}
                      url={p.comprobante.url}
                      duracionSegundos={p.comprobante.duracionSegundos}
                    />
                  </div>
                </div>
              ) : esperaComprobante ? (
                <p className="leading-relaxed">
                  Todavía no lo subió.
                  {p.venceEn
                    ? ` Si no llega, el pedido se cancela solo el ${fecha(p.venceEn)}.`
                    : ""}
                </p>
              ) : null}
              {p.acciones.confirmarTransferencia ? (
                <>
                  <p className="mt-3 rounded-campo bg-acento-claro px-4 py-3 text-sm leading-relaxed">
                    Tiene que haber entrado <strong>{formatearPrecio(p.total)}</strong>. Fijate en
                    tu cuenta antes de confirmar.
                  </p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <Boton
                      onClick={() =>
                        ejecutar(
                          () => confirmarTransferencia(p.id),
                          `Listo: confirmaste el pago. Le mandamos a ${nombre} el email de pago confirmado.`,
                        )
                      }
                      disabled={enCurso}
                      className="sm:flex-1"
                    >
                      {enCurso && dialogo === null ? "Confirmando…" : "Confirmar pago"}
                    </Boton>
                    <Boton
                      variante="contorno"
                      onClick={() => abrir("rechazar")}
                      disabled={enCurso}
                      className="sm:flex-1"
                    >
                      Rechazar
                    </Boton>
                  </div>
                </>
              ) : null}
              {p.comprobantesRechazados.length > 0 ? (
                <div className="mt-4 border-t-2 border-banda pt-3">
                  <h3 className="font-texto text-base font-extrabold">
                    {p.comprobantesRechazados.length === 1
                      ? "Comprobante rechazado"
                      : "Comprobantes rechazados"}
                  </h3>
                  <ul className="mt-2 flex flex-col gap-3">
                    {[...p.comprobantesRechazados].reverse().map((c) => (
                      <li key={c.id} className="flex flex-col gap-1.5 text-sm">
                        <span className="text-texto-suave">
                          Rechazado el {fecha(c.rechazadoEn)}
                        </span>
                        {c.motivo ? (
                          <span className="rounded-campo bg-banda px-3 py-2 break-words whitespace-pre-line">
                            “{c.motivo}”
                          </span>
                        ) : null}
                        <EnlaceComprobante
                          pedidoId={p.id}
                          comprobanteId={c.id}
                          url={c.url}
                          duracionSegundos={c.duracionSegundos}
                          texto="Ver el comprobante rechazado"
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </Bloque>
          ) : null}

          {p.estado === "despachado" || p.numeroSeguimiento ? (
            <Bloque titulo="Seguimiento">
              {p.numeroSeguimiento ? (
                <DatoCopiable
                  etiqueta={`Número de ${p.empresaEnvio ?? "Andreani"}`}
                  valor={p.numeroSeguimiento}
                />
              ) : null}
              {p.urlSeguimiento ? (
                <EnlaceSeguimiento url={p.urlSeguimiento} empresa={p.empresaEnvio ?? "Andreani"} />
              ) : null}
              {p.despachadoEn ? (
                <p className="text-sm text-texto-suave">Despachado el {fecha(p.despachadoEn)}.</p>
              ) : null}
              {p.acciones.marcarEntregado ? (
                <div className="mt-3 flex flex-col items-start gap-1">
                  <Boton
                    variante="contorno"
                    tamano="chico"
                    disabled={enCurso}
                    onClick={() =>
                      ejecutar(
                        () => marcarEntregado(p.id),
                        "Listo: el pedido quedó como entregado.",
                      )
                    }
                  >
                    Marcar como entregado
                  </Boton>
                  <p className="text-sm text-texto-suave">
                    Si no lo marcás, pasa a entregado solo a los 15 días del despacho.
                  </p>
                </div>
              ) : null}
            </Bloque>
          ) : null}

          {p.estado === "cancelado" ? (
            <Bloque titulo="Cancelado" tono="banda">
              <p className="leading-relaxed">
                {p.canceladoEn ? `Se canceló el ${fecha(p.canceladoEn)}. ` : ""}
                {p.causaCancelacion === "vencimiento"
                  ? "Venció la reserva sin que se acreditara el pago."
                  : "Lo cancelaste desde el panel."}
              </p>
              {p.motivoCancelacion && p.causaCancelacion !== "vencimiento" ? (
                <p className="mt-2 rounded-campo bg-fondo px-3 py-2 text-sm break-words whitespace-pre-line">
                  “{p.motivoCancelacion}”
                </p>
              ) : null}
            </Bloque>
          ) : null}

          {errorEnPantalla}

          <Bloque titulo="Productos">
            <ul>
              {p.items.map((i, n) => (
                <li key={n} className="border-b-2 border-banda py-2 last:border-b-0">
                  <Linea
                    a={
                      <>
                        <span className="block font-extrabold">{i.nombre}</span>
                        <span className="block text-sm text-texto-suave">
                          {FORMATO[i.formato]} · {i.cantidad} × {formatearPrecio(i.precioUnitario)}
                        </span>
                      </>
                    }
                    b={formatearPrecio(i.subtotal)}
                  />
                </li>
              ))}
            </ul>
            <div className="mt-2 border-t-2 border-banda pt-2">
              <Linea a="Subtotal" b={formatearPrecio(p.subtotal)} />
              {p.tieneFisicos ? (
                <Linea
                  a={p.empresaEnvio ? `Envío (${p.empresaEnvio})` : "Envío"}
                  b={formatearPrecio(p.costoEnvio)}
                />
              ) : null}
              <Linea a="Total" b={formatearPrecio(p.total)} fuerte />
            </div>
          </Bloque>
        </div>

        <div className="flex flex-col gap-4">
          <Bloque titulo="Comprador">
            <p className="font-extrabold break-words">{p.comprador.nombre}</p>
            <p className="break-all">
              <a href={`mailto:${p.comprador.email}`}>{p.comprador.email}</a>
            </p>
            {p.telefono ? (
              <p>
                <a href={`tel:${p.telefono.replace(/[^\d+]/g, "")}`}>{p.telefono}</a>
              </p>
            ) : null}
          </Bloque>

          {p.direccion ? (
            <Bloque titulo="Envío">
              {p.empresaEnvio ? (
                <p className="mb-2">
                  Por <strong>{p.empresaEnvio}</strong>
                  <span className="text-sm text-texto-suave">
                    {p.numeroSeguimiento ? "" : " · la eligió quien compró"}
                  </span>
                </p>
              ) : null}
              <DatoCopiable
                etiqueta="Dirección"
                valor={`${p.direccion.calle}, ${p.direccion.ciudad}, ${p.direccion.provincia} (CP ${p.direccion.codigoPostal})`}
              />
            </Bloque>
          ) : (
            <Bloque titulo="Envío">
              <p className="text-sm">Solo archivos digitales: no lleva envío.</p>
            </Bloque>
          )}

          <Bloque titulo="Historial">
            <ol className="flex flex-col gap-3 text-sm">
              {[...p.historial].reverse().map((e) => (
                <li key={e.id} className="border-l-4 border-retrato pl-3">
                  <span className="block font-extrabold">{e.texto}</span>
                  <span className="block text-texto-suave">
                    {fecha(e.en)} · {e.autor}
                  </span>
                  {e.detalle ? (
                    <span className="mt-1 block break-words whitespace-pre-line">
                      “{e.detalle}”
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>
          </Bloque>

          <Link href={`/pedido/${p.token}`} target="_blank" className="text-sm font-extrabold">
            Ver el pedido como lo ve {nombre}
            <span className="sr-only"> (se abre en otra pestaña)</span>
          </Link>

          {p.acciones.cancelar ? (
            <Boton variante="contorno" onClick={() => abrir("cancelar")} disabled={enCurso}>
              Cancelar pedido
            </Boton>
          ) : null}
        </div>
      </div>

      <Dialogo
        abierto={dialogo === "rechazar"}
        alCerrar={() => setDialogo(null)}
        titulo="¿Rechazar este comprobante?"
      >
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            ejecutar(
              () => rechazarTransferencia(p.id, texto),
              `Listo: rechazaste el comprobante. Le mandamos a ${nombre} el motivo por email.`,
            );
          }}
        >
          <p className="mt-2 leading-relaxed">
            El pedido vuelve a “Esperando pago” y {nombre} puede subir otro comprobante
            {p.venceEn ? ` hasta el ${fecha(p.venceEn)}` : ""}. El stock sigue reservado.
          </p>
          <CampoMotivo
            etiqueta="Motivo"
            ayuda={`Se lo mandamos a ${nombre} por email, tal cual lo escribís.`}
            valor={texto}
            cambiar={setTexto}
            requerido
          />
          {botonesDialogo("Rechazar y avisarle", !texto.trim())}
        </form>
      </Dialogo>

      <Dialogo
        abierto={dialogo === "cancelar"}
        alCerrar={() => setDialogo(null)}
        titulo={`¿Cancelar ${p.numero}?`}
      >
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            ejecutar(
              () => cancelarPedido(p.id, texto),
              `Listo: cancelaste el pedido. Le mandamos a ${nombre} el email con el motivo.`,
            );
          }}
        >
          <p className="mt-2 leading-relaxed">
            El stock vuelve a la tienda y le mandamos a {nombre} el email de pedido cancelado.
          </p>
          <p className="mt-2 font-extrabold">No se puede deshacer.</p>
          <CampoMotivo
            etiqueta="Motivo"
            ayuda={`Va en el email que recibe ${nombre}.`}
            valor={texto}
            cambiar={setTexto}
            requerido
          />
          {botonesDialogo("Sí, cancelar el pedido", !texto.trim())}
        </form>
      </Dialogo>

      <Dialogo
        abierto={dialogo === "revisado"}
        alCerrar={() => setDialogo(null)}
        titulo="¿Ya lo resolviste?"
      >
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            ejecutar(() => marcarPagoRevisado(p.id, texto), "Listo: el pago quedó como revisado.");
          }}
        >
          <p className="mt-2 leading-relaxed">
            El pedido deja de aparecer en “Mercado Pago para revisar”. Su estado no cambia.
          </p>
          <CampoMotivo
            etiqueta="Nota"
            ayuda="Queda en el historial, para acordarte qué hiciste."
            valor={texto}
            cambiar={setTexto}
            requerido={false}
          />
          {botonesDialogo("Marcar como revisado")}
        </form>
      </Dialogo>

      <Dialogo
        abierto={dialogo === "despachar"}
        alCerrar={() => setDialogo(null)}
        titulo={`Despachar ${p.numero}`}
      >
        <form
          noValidate
          onSubmit={(ev) => {
            ev.preventDefault();
            if (!despachar) return;
            const numero = texto.replace(/\s+/g, "");
            const nombreEmpresa = empresa === "Otra" ? otraEmpresa.trim() : empresa;
            if (!numero) return setError("Escribí el número de seguimiento.");
            if (!nombreEmpresa) return setError("Escribí el nombre de la empresa de envío.");
            ejecutar(
              () => despachar(p.id, numero, nombreEmpresa === "Andreani" ? "" : nombreEmpresa),
              `Listo: el pedido está en camino. Le mandamos a ${nombre} el email con el número de seguimiento.`,
            );
          }}
        >
          <p className="mt-2 leading-relaxed">
            Copiá el número que te dio la empresa de envío. Le mandamos a {nombre} un email con el
            número para que siga el envío.
          </p>
          <CampoSelector
            etiqueta="Empresa"
            className="mt-4"
            value={empresa}
            onChange={(ev) => setEmpresa(ev.target.value)}
            opciones={EMPRESAS_ENVIO.map((e) => ({ valor: e, texto: e }))}
          />
          {empresa === "Otra" ? (
            <Campo
              etiqueta="Nombre de la empresa"
              className="mt-3"
              value={otraEmpresa}
              onChange={(ev) => setOtraEmpresa(ev.target.value)}
              maxLength={40}
              required
            />
          ) : null}
          <Campo
            etiqueta="Número de seguimiento"
            className="mt-3"
            value={texto}
            onChange={(ev) => setTexto(ev.target.value)}
            ayuda={
              empresa === "Andreani"
                ? "Son 15 números. Lo encontrás en el ticket de Andreani."
                : "Lo encontrás en el ticket del envío."
            }
            autoComplete="off"
            inputMode={empresa === "Andreani" ? "numeric" : "text"}
            maxLength={60}
            required
          />
          {botonesDialogo("Marcar como despachado", !texto.trim())}
        </form>
      </Dialogo>
    </div>
  );
}
