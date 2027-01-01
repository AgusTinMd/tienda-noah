"use server";

import { esEmpresaEnvio, NOMBRES_EMPRESA_ENVIO } from "@/core/envios/tipos";
import { numeroLegible } from "@/core/pedidos/numero";
import { cliente } from "@/cliente";
import { checkout } from "@/infra/checkout";
import { dependenciasCuentas, sesionActual } from "@/infra/sesion";
import { fallo } from "./mensajes";
import { carritoActual, guardarItems, leerItems } from "./sesion-carrito";
import type {
  DatosCheckout,
  DestinoEntrada,
  ResultadoEnvio,
  ResultadoPagoMercadoPago,
  ResultadoPedidoNuevo,
} from "./tipos";

/*
 * Checkout con el carrito de la cookie, como invitado o con la sesión iniciada (en ese caso el
 * pedido queda en la cuenta). Contrato en ./tipos.ts.
 * Todo (precios, envío, total) se calcula en el servidor.
 */

const texto = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Id de la cuenta de la sesión, si sigue existiendo (si no, el pedido va como invitado). */
async function usuarioDeLaSesion(): Promise<string | null> {
  const u = await sesionActual();
  if (!u) return null;
  return (await dependenciasCuentas().usuarios.porId(u.id)) ? u.id : null;
}

function destinoDe(valor: unknown) {
  if (!valor || typeof valor !== "object") return null;
  const d = valor as Record<string, unknown>;
  const provincia = texto(d.provincia, 80);
  const codigoPostal = texto(d.codigoPostal, 12);
  return provincia && codigoPostal ? { provincia, codigoPostal } : null;
}

/** Costo de envío para lo que hay en el carrito. Sin físicos no hace falta destino. */
export async function cotizarEnvio(destino: DestinoEntrada | null): Promise<ResultadoEnvio> {
  const items = await leerItems();
  if (items.length === 0) return fallo("carrito_vacio");
  const r = await checkout.cotizarEnvio(
    items.map((i) => i.formato),
    destinoDe(destino),
  );
  if (r.ok) {
    if (!r.requiereEnvio) return { ok: true, requiereEnvio: false, costo: 0 };
    return {
      ok: true,
      requiereEnvio: true,
      nombreZona: r.nombreZona,
      opciones: r.opciones.map((o) => ({
        empresa: o.empresa,
        nombreEmpresa: NOMBRES_EMPRESA_ENVIO[o.empresa],
        costo: o.costo,
        plazoEstimado: o.plazoEstimado,
      })),
    };
  }
  return r.error === "sin_envio"
    ? { ok: false, error: "sin_envio", mensaje: r.mensaje }
    : fallo("falta_direccion");
}

/** Crea el pedido con el carrito y, si sale bien, lo vacía. */
export async function crearPedido(datos: DatosCheckout): Promise<ResultadoPedidoNuevo> {
  const items = await leerItems();
  if (items.length === 0) return fallo("carrito_vacio");
  const carrito = await carritoActual(items);
  if (!carrito.listoParaComprar) return { ...fallo("carrito_con_problemas"), carrito };

  const d = (datos ?? {}) as Partial<DatosCheckout>;
  const medioPago =
    d.medioPago === "mercadopago" || d.medioPago === "transferencia" ? d.medioPago : null;
  if (!medioPago) return fallo("comprador_invalido");
  const comprador = d.comprador ?? ({} as DatosCheckout["comprador"]);
  const direccion = d.direccion
    ? {
        calle: texto(d.direccion.calle),
        ciudad: texto(d.direccion.ciudad, 100),
        provincia: texto(d.direccion.provincia, 80),
        codigoPostal: texto(d.direccion.codigoPostal, 12),
      }
    : null;

  const r = await checkout.crearPedido({
    usuarioId: await usuarioDeLaSesion(),
    comprador: {
      email: texto(comprador.email, 254),
      nombre: texto(comprador.nombre, 120),
      telefono: texto(comprador.telefono, 40) || null,
    },
    direccion,
    items: items.map(({ productoId, formato, cantidad }) => ({ productoId, formato, cantidad })),
    // Solo una empresa conocida; el precio lo pone core con su propia cotización.
    empresaEnvio: esEmpresaEnvio(d.empresaEnvio) ? d.empresaEnvio : null,
    medioPago,
  });
  if (!r.ok) {
    switch (r.error) {
      case "comprador_invalido":
      case "falta_direccion":
      case "falta_empresa_envio":
      case "empresa_envio_no_disponible":
        return fallo(r.error);
      case "sin_envio":
        return { ok: false, error: "sin_envio", mensaje: r.mensaje };
      case "sin_stock":
        return { ...fallo("sin_stock"), carrito: await carritoActual(items) };
      default:
        return { ...fallo("carrito_con_problemas"), carrito: await carritoActual(items) };
    }
  }

  const pedido = r.pedido;
  await guardarItems([]);
  let urlPago: string | null = null;
  if (pedido.medioPago === "mercadopago") {
    try {
      const pago = await checkout.pagarConMercadoPago(pedido.id);
      if (pago.ok) urlPago = pago.urlPago;
    } catch (error) {
      // El pedido ya quedó creado: desde /pedido/<token> se puede reintentar el pago.
      console.error("[checkout] Mercado Pago no respondió al crear el pago:", error);
    }
  }
  return {
    ok: true,
    token: pedido.tokenSeguimiento,
    numero: numeroLegible(cliente.prefijoPedido, pedido.numero),
    medioPago: pedido.medioPago,
    total: pedido.total,
    urlPago,
  };
}

/** Link de Checkout Pro de un pedido de Mercado Pago que sigue reservado. */
export async function pagarConMercadoPago(token: string): Promise<ResultadoPagoMercadoPago> {
  const t = texto(token, 100);
  if (!t) return fallo("no_existe", "pedido_no_existe");
  try {
    const r = await checkout.pagarConMercadoPagoPorToken(t);
    if (r.ok) return { ok: true, urlPago: r.urlPago };
    if (r.error === "no_existe") return fallo("no_existe", "pedido_no_existe");
    if (r.error === "vencido") return fallo("vencido");
    return fallo("no_corresponde");
  } catch (error) {
    console.error("[checkout] Mercado Pago no respondió:", error);
    return fallo("error_mercadopago");
  }
}
