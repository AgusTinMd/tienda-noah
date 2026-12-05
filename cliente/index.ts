import type { ConfigCliente } from "./tipos";

export type { ConfigCliente } from "./tipos";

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
  marca: {},
};
