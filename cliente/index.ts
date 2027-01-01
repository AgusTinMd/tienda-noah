import type { ConfigCliente } from "./tipos";

export type { ConfigCliente, MarcaCliente } from "./tipos";

export const cliente: ConfigCliente = {
  nombre: "Noah's space",
  descripcion: "Stickers, pins, llaveros, prints y mail club de Noah's space.",
  prefijoPedido: "NS",
  modulos: {
    mailClub: true,
    digitales: true,
    resenas: true,
    newsletter: true,
    whatsapp: true,
  },
  marca: {
    eslogan: "Dibujos hechos en Tucumán.",
    instagram: null,
    textoPie:
      "Pagos con Mercado Pago o transferencia. Envíos por Andreani y Correo Argentino a todo el país.",
    saludo: "Hola, soy Noah",
    presentacion:
      "Dibujo desde Tucumán. Acá están mis stickers, prints, pins y llaveros, y los dibujos en PNG para descargar.",
    sobreMi: [
      "[Acá va el texto de Noah: quién es, desde cuándo dibuja y qué le gusta dibujar.]",
      "Todo lo de la tienda lo dibujo yo en Tucumán y lo despacho una vez por semana.",
    ],
    categoriasConFoto: ["prints"],
    mailClub: {
      descripcion:
        "Una carta por mes con stickers y un print. Sin suscripción: comprás solo los meses que quieras.",
      pasos: [
        "Comprás la carta antes del {corte}.",
        "Noah la arma y la despacha el [día de despacho].",
        "Te llega por correo, o la descargás si es digital.",
      ],
    },
  },
};
