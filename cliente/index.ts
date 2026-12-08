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
    textoPie: "Pagos con Mercado Pago o transferencia. Envíos por Andreani a todo el país.",
  },
};
