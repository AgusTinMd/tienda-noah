import type { DetalleArrepentimientoPanel, PaginaArrepentimientos } from "@/app/acciones/tipos";
import type { FilaConLimite } from "@/app/panel/arrepentimientos/vista";

const dia = (d: number, h = 10) => new Date(Date.UTC(2026, 11, d, h + 3, 15));

type Ejemplo = DetalleArrepentimientoPanel & Pick<FilaConLimite, "sinEmails">;

/** Solicitudes de prueba: en plazo, fuera de plazo, sin coincidencia, sin emails y resueltas. */
export const arrepentimientosDePrueba: Ejemplo[] = [
  {
    id: "arr-1",
    codigo: "ARR-7K3M9QX2",
    creadaEn: dia(12, 18),
    nombre: "Lucía Fernández",
    email: "lucia.fernandez@tienda.test",
    numeroPedido: "NS-0012",
    motivo: "Pedí el sticker equivocado, quería el de gato naranja.",
    estado: "pendiente",
    nota: null,
    actualizadaEn: null,
    coincide: true,
    pedido: {
      id: "pedido-12",
      numero: "NS-0012",
      estado: "entregado",
      diasDesdeCompra: 8,
      diasDesdeEntrega: 3,
      dentroDelPlazo: true,
    },
    historial: [],
  },
  {
    id: "arr-2",
    codigo: "ARR-P2D8V4LM",
    creadaEn: dia(11, 9),
    nombre: "Martín Gómez",
    email: "martin.gomez@tienda.test",
    numeroPedido: "NS-0007",
    motivo: null,
    estado: "pendiente",
    nota: null,
    actualizadaEn: null,
    coincide: true,
    pedido: {
      id: "pedido-7",
      numero: "NS-0007",
      estado: "entregado",
      diasDesdeCompra: 21,
      diasDesdeEntrega: 14,
      dentroDelPlazo: false,
    },
    historial: [],
  },
  {
    id: "arr-3",
    codigo: "ARR-H6T1Q9ZC",
    creadaEn: dia(10, 22),
    nombre: "Sofía Ruiz",
    email: "sofi.ruiz@tienda.test",
    numeroPedido: "1234",
    motivo: "Ya no lo necesito.",
    estado: "pendiente",
    nota: null,
    actualizadaEn: null,
    coincide: false,
    pedido: null,
    sinEmails: true,
    historial: [],
  },
  {
    id: "arr-4",
    codigo: "ARR-B3N7W5KR",
    creadaEn: dia(2, 15),
    nombre: "Joaquín Pérez",
    email: "joaco.perez@tienda.test",
    numeroPedido: "NS-0003",
    motivo: null,
    estado: "resuelta",
    nota: "Devolvió el print. Reintegro hecho por transferencia el 6/12.",
    actualizadaEn: dia(6, 12),
    coincide: true,
    pedido: {
      id: "pedido-3",
      numero: "NS-0003",
      estado: "pagado",
      diasDesdeCompra: 2,
      diasDesdeEntrega: null,
      dentroDelPlazo: true,
    },
    historial: [
      {
        id: "ev-1",
        de: "pendiente",
        a: "en_curso",
        nota: "Le escribí para coordinar el envío de vuelta.",
        autor: "noah@tienda.test",
        en: dia(3, 11),
      },
      {
        id: "ev-2",
        de: "en_curso",
        a: "resuelta",
        nota: "Devolvió el print. Reintegro hecho por transferencia el 6/12.",
        autor: "noah@tienda.test",
        en: dia(6, 12),
      },
    ],
  },
];

export function paginaDePrueba(
  estado: string,
  pagina: number,
  vacia: boolean,
): PaginaArrepentimientos {
  const todas = vacia
    ? []
    : arrepentimientosDePrueba.filter((s) => estado === "todas" || s.estado === estado);
  return { solicitudes: todas, total: todas.length, pagina, paginas: 1, porPagina: 20 };
}
