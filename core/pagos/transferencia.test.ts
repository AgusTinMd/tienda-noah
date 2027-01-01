import { beforeEach, describe, expect, it } from "vitest";
import { productoDePrueba } from "../catalogo/pruebas/fabricas";
import { RepositorioCatalogoEnMemoria } from "../catalogo/pruebas/repositorio-en-memoria";
import {
  crearPedido,
  rechazarTransferencia,
  type DatosPedido,
  type DependenciasPedidos,
} from "../pedidos/casos-de-uso";
import { RepositorioPedidosEnMemoria } from "../pedidos/pruebas/repositorio-en-memoria";
import { COMPROBANTE, PLAZOS } from "../pedidos/reglas";
import type { Pedido } from "../pedidos/tipos";
import type { AlmacenComprobantes, DatosBancarios } from "./puertos";
import {
  confirmarComprobante,
  DURACION_LINK_COMPROBANTE_S,
  linkComprobante,
  prepararComprobante,
  verTransferencia,
  type DependenciasTransferencia,
} from "./transferencia";

const HORA = 60 * 60 * 1000;
const PDF = new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n");
const ZIP = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0, 0, 0, 0, 0]);

let ahora: Date;
let repositorio: RepositorioPedidosEnMemoria;
let pedidos: DependenciasPedidos;
let almacen: AlmacenFalso;
let bancarios: DatosBancarios;

/** Bucket privado simulado: guarda tamaño y primeros bytes de lo que "subió" el navegador. */
class AlmacenFalso implements AlmacenComprobantes {
  archivos = new Map<string, Uint8Array>();
  subidasFirmadas: string[] = [];
  borrados: string[] = [];
  lecturas: { ruta: string; segundos: number }[] = [];
  async urlDeSubida(ruta: string) {
    this.subidasFirmadas.push(ruta);
    return `https://storage.test/subir/${ruta}?token=firmado`;
  }
  async leerInicio(ruta: string, cantidad: number) {
    const archivo = this.archivos.get(ruta);
    return archivo ? { tamanioBytes: archivo.length, inicio: archivo.slice(0, cantidad) } : null;
  }
  async borrar(ruta: string) {
    this.borrados.push(ruta);
    this.archivos.delete(ruta);
  }
  async urlDeLectura(ruta: string, segundos: number) {
    this.lecturas.push({ ruta, segundos });
    return `https://storage.test/leer/${ruta}?token=corto`;
  }
  /** Lo que haría el navegador con la URL firmada. */
  subir(ruta: string, contenido: Uint8Array, rellenoHasta = contenido.length) {
    const archivo = new Uint8Array(rellenoHasta);
    archivo.set(contenido);
    this.archivos.set(ruta, archivo);
  }
}

beforeEach(() => {
  ahora = new Date("2026-12-10T12:00:00-03:00");
  const catalogo = new RepositorioCatalogoEnMemoria([
    productoDePrueba({
      id: "sticker",
      nombre: "Sticker",
      formatoFisico: { precio: 1000, stock: 5 },
      formatoDigital: { precio: 400, tieneArchivo: true },
    }),
  ]);
  repositorio = new RepositorioPedidosEnMemoria({ sticker: 5 });
  let token = 0;
  pedidos = {
    repositorio,
    reloj: { ahora: () => ahora },
    catalogo: {
      repositorio: catalogo,
      reloj: { ahora: () => ahora },
      configuracion: { diaCorteMailClub: async () => 20 },
    },
    cotizador: {
      cotizar: async () => ({
        zonaEnvioId: "zona-tuc",
        nombreZona: "Tucumán",
        opciones: [{ empresa: "andreani", costo: 2500, plazoEstimado: "" }],
      }),
    },
    tokens: { token: () => `tok${++token}` },
  };
  almacen = new AlmacenFalso();
  bancarios = { alias: "EJEMPLO.FALSO.ALIAS", cbu: "0000000000000000000000", titular: "Titular" };
});

const deps = (): DependenciasTransferencia => ({
  pedidos,
  almacen,
  configuracion: { datosBancarios: async () => bancarios },
});

function datos(cambios: Partial<DatosPedido> = {}): DatosPedido {
  return {
    usuarioId: null,
    comprador: { email: "ana@example.com", nombre: "Ana", telefono: null },
    direccion: {
      calle: "San Martín 100",
      ciudad: "San Miguel de Tucumán",
      provincia: "Tucumán",
      codigoPostal: "4000",
    },
    items: [{ productoId: "sticker", formato: "fisico", cantidad: 2 }],
    empresaEnvio: "andreani",
    medioPago: "transferencia",
    ...cambios,
  };
}

async function pedidoDeTransferencia(cambios: Partial<DatosPedido> = {}): Promise<Pedido> {
  const r = await crearPedido(pedidos, datos(cambios));
  if (!r.ok) throw new Error(r.error);
  return r.pedido;
}

/** Prepara la subida y "sube" el archivo como lo haría el navegador. */
async function subir(pedido: Pedido, contenido: Uint8Array, rellenoHasta?: number) {
  const r = await prepararComprobante(deps(), pedido.tokenSeguimiento);
  if (!r.ok) throw new Error(r.error);
  almacen.subir(r.ruta, contenido, rellenoHasta);
  return r.ruta;
}

describe("verTransferencia", () => {
  it("da los datos para transferir: alias, CBU, titular, total y vencimiento de la reserva", async () => {
    const pedido = await pedidoDeTransferencia();

    const r = await verTransferencia(deps(), pedido.tokenSeguimiento);

    expect(r).toEqual({
      ok: true,
      transferencia: {
        numero: pedido.numero,
        estado: "pendiente_pago",
        total: 2000 + 2500,
        venceEn: new Date(ahora.getTime() + PLAZOS.reservaTransferenciaMs),
        alias: "EJEMPLO.FALSO.ALIAS",
        cbu: "0000000000000000000000",
        titular: "Titular",
        banco: null,
        comprobanteSubido: false,
        comprobante: COMPROBANTE,
      },
    });
    expect(PLAZOS.reservaTransferenciaMs).toBe(48 * HORA);
  });

  it("suma el banco si la tienda lo cargó", async () => {
    const pedido = await pedidoDeTransferencia();
    bancarios = { ...bancarios, banco: " Macro " };
    const r = await verTransferencia(deps(), pedido.tokenSeguimiento);
    expect(r.ok && r.transferencia.banco).toBe("Macro");
  });

  it("no existe si el token no es de ningún pedido", async () => {
    expect(await verTransferencia(deps(), "otro")).toEqual({ ok: false, error: "no_existe" });
  });

  it("no aplica a pedidos pagados con Mercado Pago", async () => {
    const pedido = await pedidoDeTransferencia({ medioPago: "mercadopago" });
    expect(await verTransferencia(deps(), pedido.tokenSeguimiento)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });
  });

  it("avisa si la tienda todavía no cargó sus datos bancarios", async () => {
    const pedido = await pedidoDeTransferencia();
    bancarios = { alias: "", cbu: " ", titular: "Titular" };
    expect(await verTransferencia(deps(), pedido.tokenSeguimiento)).toEqual({
      ok: false,
      error: "sin_datos_bancarios",
    });
  });
});

describe("prepararComprobante", () => {
  it("da una URL firmada para subir a la carpeta de comprobantes del pedido", async () => {
    const pedido = await pedidoDeTransferencia();

    const r = await prepararComprobante(deps(), pedido.tokenSeguimiento);

    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.ruta).toMatch(
      new RegExp(`^comprobantes/${pedido.id}/${ahora.getTime()}-[A-Za-z0-9_-]+$`),
    );
    expect(r.urlSubida).toBe(`https://storage.test/subir/${r.ruta}?token=firmado`);
    expect(r.comprobante).toEqual(COMPROBANTE);
  });

  it("cada intento usa una ruta nueva", async () => {
    const pedido = await pedidoDeTransferencia();
    const a = await prepararComprobante(deps(), pedido.tokenSeguimiento);
    const b = await prepararComprobante(deps(), pedido.tokenSeguimiento);
    expect(a.ok && b.ok && a.ruta !== b.ruta).toBe(true);
  });

  it("no da URL si el pedido no espera comprobante o ya venció", async () => {
    expect(await prepararComprobante(deps(), "otro")).toEqual({ ok: false, error: "no_existe" });

    const mp = await pedidoDeTransferencia({ medioPago: "mercadopago" });
    expect(await prepararComprobante(deps(), mp.tokenSeguimiento)).toEqual({
      ok: false,
      error: "transicion_invalida",
    });

    const vencido = await pedidoDeTransferencia();
    ahora = new Date(ahora.getTime() + PLAZOS.reservaTransferenciaMs + 1);
    expect(await prepararComprobante(deps(), vencido.tokenSeguimiento)).toEqual({
      ok: false,
      error: "vencido",
    });
    expect(almacen.subidasFirmadas).toEqual([]);
  });
});

describe("confirmarComprobante", () => {
  it("revisa el archivo subido y pasa el pedido a en_revision", async () => {
    const pedido = await pedidoDeTransferencia();
    const ruta = await subir(pedido, PDF, 200_000);

    const r = await confirmarComprobante(deps(), pedido.tokenSeguimiento, ruta);

    expect(r.ok).toBe(true);
    const guardado = await repositorio.obtenerPorId(pedido.id);
    expect(guardado).toMatchObject({
      estado: "en_revision",
      comprobanteRuta: ruta,
      comprobanteSubidoEn: ahora,
      venceEn: null,
    });
    expect(almacen.borrados).toEqual([]);
  });

  it("valida el tipo por el contenido: un ZIP no pasa y se borra", async () => {
    const pedido = await pedidoDeTransferencia();
    const ruta = await subir(pedido, ZIP);

    const r = await confirmarComprobante(deps(), pedido.tokenSeguimiento, ruta);

    expect(r).toEqual({ ok: false, error: "comprobante_invalido" });
    expect(almacen.borrados).toEqual([ruta]);
    expect((await repositorio.obtenerPorId(pedido.id))?.estado).toBe("pendiente_pago");
  });

  it("rechaza y borra archivos de más de 5 MB", async () => {
    const pedido = await pedidoDeTransferencia();
    const ruta = await subir(pedido, PDF, COMPROBANTE.tamanioMaximoBytes + 1);

    const r = await confirmarComprobante(deps(), pedido.tokenSeguimiento, ruta);

    expect(r).toEqual({ ok: false, error: "comprobante_invalido" });
    expect(almacen.borrados).toEqual([ruta]);
  });

  it("acepta un archivo de exactamente 5 MB", async () => {
    const pedido = await pedidoDeTransferencia();
    const ruta = await subir(pedido, PDF, COMPROBANTE.tamanioMaximoBytes);
    expect((await confirmarComprobante(deps(), pedido.tokenSeguimiento, ruta)).ok).toBe(true);
  });

  it("fuera de plazo se rechaza y el archivo se borra", async () => {
    const pedido = await pedidoDeTransferencia();
    const ruta = await subir(pedido, PDF);
    ahora = new Date(ahora.getTime() + PLAZOS.reservaTransferenciaMs + 1);

    const r = await confirmarComprobante(deps(), pedido.tokenSeguimiento, ruta);

    expect(r).toEqual({ ok: false, error: "vencido" });
    expect(almacen.borrados).toEqual([ruta]);
  });

  it("solo acepta rutas de la carpeta de ese pedido", async () => {
    const pedido = await pedidoDeTransferencia();
    const otro = await pedidoDeTransferencia();
    const rutaAjena = await subir(otro, PDF);

    for (const ruta of [
      rutaAjena,
      `comprobantes/${pedido.id}/../${otro.id}/1-a`,
      `comprobantes/${pedido.id}/`,
      `digitales/${pedido.id}/1-a`,
    ]) {
      expect(await confirmarComprobante(deps(), pedido.tokenSeguimiento, ruta)).toEqual({
        ok: false,
        error: "ruta_invalida",
      });
    }
    expect(almacen.borrados).toEqual([]);
  });

  it("si el archivo no llegó a subirse, avisa sin cambiar el pedido", async () => {
    const pedido = await pedidoDeTransferencia();
    const r = await prepararComprobante(deps(), pedido.tokenSeguimiento);
    if (!r.ok) throw new Error(r.error);

    expect(await confirmarComprobante(deps(), pedido.tokenSeguimiento, r.ruta)).toEqual({
      ok: false,
      error: "sin_archivo",
    });
    expect((await repositorio.obtenerPorId(pedido.id))?.estado).toBe("pendiente_pago");
  });

  it("confirmar dos veces el mismo comprobante no lo borra ni falla", async () => {
    const pedido = await pedidoDeTransferencia();
    const ruta = await subir(pedido, PDF);
    await confirmarComprobante(deps(), pedido.tokenSeguimiento, ruta);

    const r = await confirmarComprobante(deps(), pedido.tokenSeguimiento, ruta);

    expect(r).toMatchObject({ ok: true, sinCambios: true });
    expect(almacen.borrados).toEqual([]);
  });

  it("un segundo archivo cuando ya hay uno en revisión no se acepta y se borra", async () => {
    const pedido = await pedidoDeTransferencia();
    const primera = await subir(pedido, PDF);
    const segunda = `comprobantes/${pedido.id}/${ahora.getTime()}-tokotro`;
    almacen.subir(segunda, PDF);
    await confirmarComprobante(deps(), pedido.tokenSeguimiento, primera);

    const r = await confirmarComprobante(deps(), pedido.tokenSeguimiento, segunda);

    expect(r).toEqual({ ok: false, error: "transicion_invalida" });
    expect(almacen.borrados).toEqual([segunda]);
    expect((await repositorio.obtenerPorId(pedido.id))?.comprobanteRuta).toBe(primera);
  });
});

describe("linkComprobante", () => {
  it("da un link firmado de pocos minutos para que Noah vea el comprobante", async () => {
    const pedido = await pedidoDeTransferencia();
    const ruta = await subir(pedido, PDF);
    await confirmarComprobante(deps(), pedido.tokenSeguimiento, ruta);

    const r = await linkComprobante(deps(), pedido.id);

    expect(r).toEqual({ ok: true, url: `https://storage.test/leer/${ruta}?token=corto` });
    expect(almacen.lecturas).toEqual([{ ruta, segundos: DURACION_LINK_COMPROBANTE_S }]);
    expect(DURACION_LINK_COMPROBANTE_S).toBeLessThanOrEqual(10 * 60);
  });

  it("también firma un comprobante rechazado, buscándolo por su evento del historial", async () => {
    const pedido = await pedidoDeTransferencia();
    const ruta = await subir(pedido, PDF);
    await confirmarComprobante(deps(), pedido.tokenSeguimiento, ruta);
    await rechazarTransferencia(pedidos, pedido.id, "Ilegible", {
      tipo: "admin",
      usuarioId: "u1",
      email: "noah@example.com",
    });
    const evento = (await repositorio.historial(pedido.id)).at(-1)!;

    expect(await linkComprobante(deps(), pedido.id)).toEqual({
      ok: false,
      error: "sin_comprobante",
    });
    expect(await linkComprobante(deps(), pedido.id, evento.id)).toEqual({
      ok: true,
      url: `https://storage.test/leer/${ruta}?token=corto`,
    });
    const otro = (await repositorio.historial(pedido.id))[0];
    expect(await linkComprobante(deps(), pedido.id, otro.id)).toEqual({
      ok: false,
      error: "sin_comprobante",
    });
    expect(await linkComprobante(deps(), "otro", evento.id)).toEqual({
      ok: false,
      error: "no_existe",
    });
  });

  it("avisa si el pedido no existe o no tiene comprobante", async () => {
    expect(await linkComprobante(deps(), "otro")).toEqual({ ok: false, error: "no_existe" });
    const pedido = await pedidoDeTransferencia();
    expect(await linkComprobante(deps(), pedido.id)).toEqual({
      ok: false,
      error: "sin_comprobante",
    });
  });
});
