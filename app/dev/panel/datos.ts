import type {
  DetallePedidoPanel,
  FilaPedidoPanel,
  ListaPedidosPanel,
  ResumenPanel,
} from "@/app/acciones/tipos";
import type { Centavos } from "@/core/compartido/dinero";

// Datos de ejemplo para la vista previa del panel. No salen de la base.

const $ = (pesos: number) => (pesos * 100) as Centavos;
const hace = (horas: number) => new Date(Date.UTC(2026, 11, 9, 13) - horas * 3_600_000);

export const resumenDePrueba: ResumenPanel = {
  comprobantesPorRevisar: 2,
  pagosParaRevisar: 1,
  paraDespachar: 3,
  transferenciasPorVencer: 1,
  umbralStockBajo: 3,
  stockBajo: [
    { productoId: "p1", nombre: "Gato gris", slug: "gato-gris", stock: 0 },
    { productoId: "p2", nombre: "Gato naranja", slug: "gato-naranja", stock: 1 },
    { productoId: "p3", nombre: "Print café", slug: "print-cafe", stock: 2 },
  ],
  emailsPerdidos: [
    {
      pedidoId: "p12",
      numero: "NS-0012",
      texto: "Pago confirmado, al comprador",
      creadoEn: hace(50),
    },
    {
      pedidoId: "p9",
      numero: "NS-0009",
      texto: "Aviso de stock bajo, a la tienda",
      creadoEn: hace(74),
    },
  ],
};

export const resumenVacio: ResumenPanel = {
  comprobantesPorRevisar: 0,
  pagosParaRevisar: 0,
  paraDespachar: 0,
  transferenciasPorVencer: 0,
  umbralStockBajo: 3,
  stockBajo: [],
  emailsPerdidos: [],
};

function fila(n: number, cambios: Partial<FilaPedidoPanel>): FilaPedidoPanel {
  return {
    id: `prueba-${n}`,
    numero: `NS-${String(n).padStart(4, "0")}`,
    estado: "pagado",
    estadoTexto: "Pagado: para despachar",
    medioPago: "transferencia",
    comprador: { nombre: "Lucía Pérez", email: "lucia@ejemplo.com" },
    total: $(15300),
    unidades: 3,
    tieneFisicos: true,
    tieneDigitales: true,
    creadoEn: hace(n),
    venceEn: null,
    reservaVencida: false,
    comprobanteSubido: false,
    requiereRevision: false,
    ...cambios,
  };
}

const filas: FilaPedidoPanel[] = [
  fila(42, {
    estado: "en_revision",
    estadoTexto: "Comprobante por revisar",
    comprobanteSubido: true,
  }),
  fila(41, {
    estado: "en_revision",
    estadoTexto: "Comprobante por revisar",
    comprador: { nombre: "Martín Gómez", email: "martin@ejemplo.com" },
    total: $(4800),
    comprobanteSubido: true,
  }),
  fila(40, { comprador: { nombre: "Sofía Díaz", email: "sofia@ejemplo.com" }, total: $(22100) }),
  fila(39, {
    estado: "pendiente_pago",
    estadoTexto: "Esperando la transferencia",
    comprador: { nombre: "Juan Ríos", email: "juan@ejemplo.com" },
    total: $(9600),
    venceEn: hace(-5),
  }),
  fila(38, {
    estado: "despachado",
    estadoTexto: "Despachado",
    medioPago: "mercadopago",
    comprador: { nombre: "Ana Luna", email: "ana@ejemplo.com" },
    total: $(7200),
  }),
  fila(35, {
    estado: "cancelado",
    estadoTexto: "Cancelado",
    medioPago: "mercadopago",
    comprador: { nombre: "Carla Paz", email: "carla@ejemplo.com" },
    requiereRevision: true,
  }),
];

export const listaDePrueba: ListaPedidosPanel = {
  pedidos: filas,
  total: 46,
  pagina: 1,
  paginas: 3,
  porPagina: 20,
};

export const listaVacia: ListaPedidosPanel = {
  pedidos: [],
  total: 0,
  pagina: 1,
  paginas: 1,
  porPagina: 20,
};

const SIN_ACCIONES = {
  confirmarTransferencia: false,
  rechazarTransferencia: false,
  cancelar: false,
  despachar: false,
  marcarEntregado: false,
  marcarPagoRevisado: false,
};

function detalle(base: FilaPedidoPanel, cambios: Partial<DetallePedidoPanel>): DetallePedidoPanel {
  return {
    ...base,
    telefono: "381 555-0142",
    direccion: {
      calle: "Av. Mate de Luna 1234, 2° B",
      ciudad: "San Miguel de Tucumán",
      provincia: "Tucumán",
      codigoPostal: "4000",
    },
    items: [
      {
        nombre: "Print café",
        formato: "fisico",
        cantidad: 1,
        precioUnitario: $(6500),
        subtotal: $(6500),
      },
      {
        nombre: "Gato con corona",
        formato: "fisico",
        cantidad: 2,
        precioUnitario: $(1800),
        subtotal: $(3600),
      },
      {
        nombre: "Print amigas",
        formato: "digital",
        cantidad: 1,
        precioUnitario: $(2500),
        subtotal: $(2500),
      },
    ],
    subtotal: $(12600),
    costoEnvio: $(2700),
    token: "token-de-prueba",
    numeroSeguimiento: null,
    empresaEnvio: "correo_argentino",
    nombreEmpresaEnvio: "Correo Argentino",
    urlSeguimiento: null,
    mercadoPagoPago: null,
    causaCancelacion: null,
    motivoCancelacion: null,
    pagadoEn: null,
    despachadoEn: null,
    entregadoEn: null,
    canceladoEn: null,
    comprobante: null,
    acciones: SIN_ACCIONES,
    comprobantesRechazados: [],
    historial: [],
    descargas: [],
    ...cambios,
  };
}

/** Las acciones de la vista previa llaman al servidor de verdad: sin sesión de admin, fallan. */
export const detallesDePrueba: Record<string, DetallePedidoPanel> = {
  revision: detalle(filas[0], {
    venceEn: hace(-30),
    comprobante: { url: "/dev/sistema", subidoEn: hace(1), duracionSegundos: 300 },
    acciones: {
      ...SIN_ACCIONES,
      confirmarTransferencia: true,
      rechazarTransferencia: true,
      cancelar: true,
    },
    comprobantesRechazados: [
      {
        id: "e2",
        url: null,
        duracionSegundos: 300,
        motivo: "El monto no coincide: transferiste $ 12.600 y el total es $ 15.300.",
        rechazadoEn: hace(3),
      },
    ],
    historial: [
      {
        id: "e1",
        de: null,
        a: "pendiente_pago",
        texto: "Pedido creado",
        autor: "Comprador",
        detalle: null,
        en: hace(42),
      },
      {
        id: "e2",
        de: "en_revision",
        a: "pendiente_pago",
        texto: "Comprobante rechazado",
        autor: "noah@ejemplo.com",
        detalle: "El monto no coincide: transferiste $ 12.600 y el total es $ 15.300.",
        en: hace(3),
      },
      {
        id: "e3",
        de: "pendiente_pago",
        a: "en_revision",
        texto: "Comprobante subido",
        autor: "Comprador",
        detalle: null,
        en: hace(1),
      },
    ],
  }),
  camino: detalle(filas[4], {
    numeroSeguimiento: "360002123450038",
    urlSeguimiento: "https://seguimiento.example.com/360002123450038",
    pagadoEn: hace(60),
    despachadoEn: hace(48),
    acciones: { ...SIN_ACCIONES, marcarEntregado: true },
    historial: [
      {
        id: "e1",
        de: null,
        a: "pendiente_pago",
        texto: "Pedido creado",
        autor: "Comprador",
        detalle: null,
        en: hace(61),
      },
      {
        id: "e2",
        de: "pendiente_pago",
        a: "pagado",
        texto: "Pago aprobado",
        autor: "Mercado Pago",
        detalle: null,
        en: hace(60),
      },
      {
        id: "e3",
        de: "pagado",
        a: "despachado",
        texto: "Despachado",
        autor: "noah@ejemplo.com",
        detalle: "360002123450038",
        en: hace(48),
      },
    ],
  }),
  despachar: detalle(filas[2], {
    pagadoEn: hace(20),
    acciones: { ...SIN_ACCIONES, despachar: true },
    historial: [
      {
        id: "e1",
        de: null,
        a: "pendiente_pago",
        texto: "Pedido creado",
        autor: "Comprador",
        detalle: null,
        en: hace(22),
      },
      {
        id: "e2",
        de: "pendiente_pago",
        a: "pagado",
        texto: "Pago aprobado",
        autor: "Mercado Pago",
        detalle: null,
        en: hace(20),
      },
    ],
  }),
  "mercado-pago": detalle(filas[5], {
    mercadoPagoPago: "1325849123",
    causaCancelacion: "vencimiento",
    canceladoEn: hace(30),
    acciones: { ...SIN_ACCIONES, marcarPagoRevisado: true },
    historial: [
      {
        id: "e1",
        de: null,
        a: "pendiente_pago",
        texto: "Pedido creado",
        autor: "Comprador",
        detalle: null,
        en: hace(31),
      },
      {
        id: "e2",
        de: "pendiente_pago",
        a: "cancelado",
        texto: "Venció la reserva",
        autor: "Automático",
        detalle: null,
        en: hace(30),
      },
    ],
  }),
};
