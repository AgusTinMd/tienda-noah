import type {
  DatosEmailArrepentimiento,
  PlantillasArrepentimiento,
} from "@/core/arrepentimiento/arrepentimiento";
import { boton, caja, filasDato, pagina, parrafo, pieTexto } from "./diseno";

/*
 * Emails del botón de arrepentimiento (Res. 424/2020): el código del trámite al comprador y el
 * aviso a Noah con la solicitud para evaluar. El diseño de las plantillas se puede reemplazar sin
 * tocar la lógica (core/arrepentimiento).
 */

const fecha = (d: Date) =>
  d.toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const ESTADOS: Record<string, string> = {
  pendiente_pago: "esperando el pago",
  en_revision: "comprobante en revisión",
  pagado: "pagado, sin despachar",
  despachado: "despachado",
  entregado: "entregado",
  cancelado: "cancelado",
};

/*
 * El del comprador no repite nada de lo que se escribió en el formulario salvo el número de
 * pedido (que solo admite letras, números y un guion): cualquiera puede poner el email de otra
 * persona, y un nombre o motivo con un link convertiría este email en un relé de phishing.
 */
function comprador(d: DatosEmailArrepentimiento) {
  const titulo = "Recibimos tu pedido de arrepentimiento";
  const parrafos = [
    `Hola:`,
    `Recibimos tu pedido para arrepentirte de la compra ${d.numeroPedido} el ${fecha(d.creadaEn)}. Este es el código del trámite: guardalo por si necesitás consultarlo.`,
    `Lo revisamos y te escribimos a este email para coordinar la devolución. Si tenés alguna duda, respondé este email con el código.`,
  ];
  const cuerpo =
    parrafo(parrafos[0]) +
    parrafo(parrafos[1]) +
    caja(
      filasDato([
        ["Código del trámite", d.codigo],
        ["Pedido", d.numeroPedido],
      ]),
    ) +
    parrafo(parrafos[2]);
  const linkTienda = d.linkTienda;
  return {
    asunto: `Tu pedido de arrepentimiento: ${d.codigo}`,
    html: pagina({
      tienda: d.tienda,
      resumen: `Código del trámite: ${d.codigo}.`,
      titulo,
      cuerpo,
      linkPedido: linkTienda,
      gato: "naranja",
    }),
    texto: [
      titulo,
      ...parrafos.slice(0, 2),
      `Código del trámite: ${d.codigo}`,
      `Pedido: ${d.numeroPedido}`,
      parrafos[2],
      "--",
      pieTexto(d.tienda, linkTienda),
    ].join("\n\n"),
  };
}

/** Lo que Noah necesita de una solicitud: datos, motivo y qué se encontró del pedido. */
function partesParaNoah(d: DatosEmailArrepentimiento) {
  const pedido = d.pedido;
  const sobreElPedido = pedido
    ? `El pedido ${pedido.numero} está ${ESTADOS[pedido.estado] ?? pedido.estado}: ${pedido.diasDesdeCompra} días desde la compra` +
      (pedido.diasDesdeEntrega === null
        ? "."
        : `, ${pedido.diasDesdeEntrega} días desde la entrega.`) +
      " La ley da 10 días corridos desde la entrega o la compra, lo que pase último."
    : "No encontramos un pedido con ese número y ese email: revisalo con el comprador.";
  const filas: [string, string][] = [
    ["Código", d.codigo],
    ["Pedido (como lo escribió)", d.numeroPedido],
    ["Nombre", d.nombre],
    ["Email", d.email],
    ["Fecha", fecha(d.creadaEn)],
  ];
  const motivo = d.motivo ? `Motivo: ${d.motivo}` : "Sin motivo.";
  return { pedido, sobreElPedido, filas, motivo };
}

function noah(d: DatosEmailArrepentimiento) {
  const titulo = `Pedido de arrepentimiento: ${d.numeroPedido}`;
  const { pedido, sobreElPedido, filas, motivo } = partesParaNoah(d);
  const cuerpo =
    caja(filasDato(filas, { cortarValores: true })) +
    parrafo(motivo) +
    parrafo(sobreElPedido) +
    parrafo("Hay que responderle al comprador y coordinar la devolución.") +
    (pedido ? boton("Ver el pedido", pedido.linkPanel) : "");
  return {
    asunto: `Arrepentimiento: ${d.numeroPedido} (${d.codigo})`,
    html: pagina({
      tienda: d.tienda,
      resumen: `${d.nombre} pidió arrepentirse de ${d.numeroPedido}.`,
      titulo,
      cuerpo,
      linkPedido: pedido?.linkPanel ?? d.linkTienda,
      gato: "naranja",
    }),
    texto: [
      titulo,
      ...filas.map(([e, v]) => `${e}: ${v}`),
      motivo,
      sobreElPedido,
      "Hay que responderle al comprador y coordinar la devolución.",
      pedido ? `Ver el pedido: ${pedido.linkPanel}` : "",
      "--",
      `${d.tienda} · aviso del panel`,
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
}

/*
 * Resumen de las solicitudes que llegaron pasado el tope por email (muchas desde el mismo email
 * en un día). No tuvieron email individual ni al comprador: hay que contestarle a mano.
 */
function resumenNoah(
  lista: DatosEmailArrepentimiento[],
  resto: { cantidad: number; linkPanel: string },
) {
  const tienda = lista[0]?.tienda ?? "";
  const linkTienda = lista[0]?.linkTienda ?? "";
  const n = lista.length + resto.cantidad;
  // De las que no entraron va solo la cantidad: sus datos están en el panel.
  const faltan = resto.cantidad > 0 ? `Y ${resto.cantidad} más, ver el panel.` : "";
  const titulo =
    n === 1 ? "1 pedido de arrepentimiento sin aviso" : `${n} pedidos de arrepentimiento sin aviso`;
  const intro =
    "Llegaron desde un email que ya había hecho 3 pedidos en el día, así que no se mandó el aviso de cada uno ni el código al comprador. Son válidos igual: revisalos y respondele al comprador.";
  const bloques = lista.map(partesParaNoah);
  const cuerpo =
    parrafo(intro) +
    bloques
      .map(
        (b) =>
          caja(filasDato(b.filas, { cortarValores: true })) +
          parrafo(b.motivo) +
          parrafo(b.sobreElPedido) +
          (b.pedido ? boton("Ver el pedido", b.pedido.linkPanel) : ""),
      )
      .join("") +
    (faltan ? parrafo(faltan) + boton("Ver el panel", resto.linkPanel) : "");
  return {
    asunto: `Arrepentimiento: ${n} ${n === 1 ? "pedido" : "pedidos"} para revisar (sin aviso individual)`,
    html: pagina({
      tienda,
      resumen: intro,
      titulo,
      cuerpo,
      linkPedido: linkTienda,
      gato: "naranja",
    }),
    texto: [
      titulo,
      intro,
      ...bloques.map((b) =>
        [
          ...b.filas.map(([e, v]) => `${e}: ${v}`),
          b.motivo,
          b.sobreElPedido,
          b.pedido ? `Ver el pedido: ${b.pedido.linkPanel}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      ),
      faltan ? `${faltan} ${resto.linkPanel}` : "",
      "--",
      `${tienda} · aviso del panel`,
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
}

export const plantillasArrepentimiento: PlantillasArrepentimiento = {
  comprador,
  noah,
  resumenNoah,
};
