import type { ReactNode } from "react";
import { Boton } from "@/componentes/Boton";
import { GatoAsomado } from "@/componentes/GatoAsomado";
import {
  IconoAlerta,
  IconoArchivo,
  IconoCamion,
  IconoReloj,
  IconoTienda,
} from "@/componentes/iconos";
import { Insignia } from "@/componentes/Insignia";
import { Tarjeta, type TonoTarjeta } from "@/componentes/Tarjeta";
import { secciones } from "../navegacion";

/** Lo que el inicio del panel necesita saber. Todo viene ya resuelto: acá solo se muestra. */
export interface ResumenPanel {
  comprobantesPorRevisar: number;
  /** Pagos de Mercado Pago que no se dieron por pagados (otro monto, pedido cancelado…). */
  pagosParaRevisar: Array<{ numero: string; motivo: string; href: string }>;
  paraDespachar: number;
  /** Desde cuándo espera el pedido pagado más viejo, en palabras ("el lunes"). */
  despachoMasViejo: string | null;
  /** Productos con pocas unidades. `quedan` 0 es agotado. */
  stockBajo: Array<{ nombre: string; quedan: number; href: string }>;
  /** Con cuántas unidades o menos un producto cuenta como stock bajo (Configuración). */
  umbralStockBajo: number;
  /** Transferencias sin comprobante que vencen pronto. */
  porVencer: Array<{ numero: string; vence: string; href: string }>;
}

export const hayPendientes = (r: ResumenPanel) =>
  r.comprobantesPorRevisar > 0 ||
  r.pagosParaRevisar.length > 0 ||
  r.paraDespachar > 0 ||
  r.stockBajo.length > 0 ||
  r.porVencer.length > 0;

const enPedidos = (filtro: string) => `${secciones.pedidos.href}?estado=${filtro}`;

function Aviso({
  icono,
  titulo,
  cantidad,
  tono = "blanco",
  children,
  accion,
}: {
  icono: ReactNode;
  titulo: string;
  cantidad: number;
  tono?: TonoTarjeta;
  children: ReactNode;
  accion?: { texto: string; href: string };
}) {
  return (
    <Tarjeta como="li" tono={tono} className="flex flex-col gap-2.5 p-4 md:p-5">
      <div className="flex items-center gap-3">
        <span className="shrink-0">{icono}</span>
        <h2 className="flex-1 font-texto text-base leading-tight font-extrabold md:text-lg">
          {titulo}
        </h2>
        <span className="font-titulos text-3xl leading-none font-bold" aria-hidden="true">
          {cantidad}
        </span>
      </div>
      <div className="flex-1 text-sm leading-relaxed md:text-[0.95rem]">{children}</div>
      {accion ? (
        <Boton href={accion.href} variante="oscuro" tamano="chico" className="self-start">
          {accion.texto}
          <span className="sr-only"> ({cantidad})</span>
        </Boton>
      ) : null}
    </Tarjeta>
  );
}

function TodoAlDia() {
  return (
    <div className="flex flex-col gap-6">
      <Tarjeta tono="banda" className="mx-auto mt-14 w-full max-w-md px-5 py-6 text-center">
        <GatoAsomado gato="naranja" lado="centro" ancho={86} className="-top-13" />
        <h2 className="text-2xl">Todo al día</h2>
        <p className="mt-2 leading-relaxed">
          No hay comprobantes por revisar ni pedidos para despachar. Cuando entre un pedido te aviso
          por WhatsApp, por email y acá.
        </p>
      </Tarjeta>
      <div className="mx-auto flex w-full max-w-md flex-col gap-2">
        <Boton href={secciones.productos.href} variante="contorno" ancho>
          Cargar un producto
        </Boton>
        <Boton href="/" variante="contorno" ancho icono={<IconoTienda />}>
          Ver mi tienda
        </Boton>
      </div>
    </div>
  );
}

/** El inicio del panel: lo que necesita atención hoy, o "Todo al día". */
export function ResumenInicio({
  resumen,
  nombre,
  fecha,
}: {
  resumen: ResumenPanel;
  nombre: string;
  /** "Miércoles 9 de diciembre". */
  fecha: string;
}) {
  const r = resumen;
  return (
    <div className="mx-auto max-w-6xl px-4 pt-5 md:px-10 md:pt-8">
      <p className="text-xs font-extrabold tracking-wide text-texto-suave uppercase">{fecha}</p>
      <h1 className="text-[1.6rem] md:text-4xl">Hola, {nombre}</h1>

      {!hayPendientes(r) ? (
        <TodoAlDia />
      ) : (
        <>
          <p className="mt-2 mb-4 md:text-lg">Esto es lo que necesita tu atención hoy:</p>
          <ul className="grid gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-4">
            {r.comprobantesPorRevisar > 0 ? (
              <Aviso
                icono={<IconoArchivo />}
                titulo="Comprobantes por revisar"
                cantidad={r.comprobantesPorRevisar}
                tono="acento-claro"
                accion={{ texto: "Revisar comprobantes", href: enPedidos("por-revisar") }}
              >
                Fijate que la plata haya entrado y confirmá el pago.
              </Aviso>
            ) : null}
            {r.pagosParaRevisar.length > 0 ? (
              <Aviso
                icono={<IconoAlerta />}
                titulo="Mercado Pago para revisar"
                cantidad={r.pagosParaRevisar.length}
                tono="acento-claro"
                accion={{ texto: "Ver el pedido", href: r.pagosParaRevisar[0].href }}
              >
                {r.pagosParaRevisar[0].numero}: {r.pagosParaRevisar[0].motivo}
                {r.pagosParaRevisar.length > 1
                  ? ` Y ${r.pagosParaRevisar.length - 1} más en Pedidos.`
                  : ""}
              </Aviso>
            ) : null}
            {r.paraDespachar > 0 ? (
              <Aviso
                icono={<IconoCamion />}
                titulo="Pedidos para despachar"
                cantidad={r.paraDespachar}
                tono="banda"
                accion={{ texto: "Ver pedidos", href: enPedidos("para-despachar") }}
              >
                {r.despachoMasViejo
                  ? `El más viejo está pagado desde ${r.despachoMasViejo}.`
                  : "Están pagados y esperan el envío."}
              </Aviso>
            ) : null}
            {r.porVencer.length > 0 ? (
              <Aviso
                icono={<IconoReloj />}
                titulo="Transferencias por vencer"
                cantidad={r.porVencer.length}
                accion={{ texto: "Ver pedido", href: r.porVencer[0].href }}
              >
                {r.porVencer[0].numero} vence {r.porVencer[0].vence} y todavía no mandó el
                comprobante. Si no llega, se cancela solo.
              </Aviso>
            ) : null}
          </ul>

          {r.stockBajo.length > 0 ? (
            <Tarjeta como="section" aria-labelledby="titulo-stock" className="mt-4 p-4 md:p-5">
              <div className="mb-2 flex items-center gap-3">
                <IconoAlerta />
                <h2 id="titulo-stock" className="flex-1 text-xl">
                  Stock bajo
                </h2>
                <span className="text-sm text-texto-suave">{r.umbralStockBajo} o menos</span>
              </div>
              <ul>
                {r.stockBajo.map((p) => (
                  <li
                    key={p.href}
                    className="flex items-center gap-3 border-t-2 border-banda py-2.5"
                  >
                    <a href={p.href} className="flex-1 font-extrabold no-underline">
                      {p.nombre}
                    </a>
                    {p.quedan === 0 ? (
                      <Insignia tono="agotado">Agotado</Insignia>
                    ) : (
                      <Insignia tono="acento">
                        {p.quedan === 1 ? "Queda 1" : `Quedan ${p.quedan}`}
                      </Insignia>
                    )}
                  </li>
                ))}
              </ul>
            </Tarjeta>
          ) : null}
        </>
      )}
    </div>
  );
}
