import { beforeEach, describe, expect, it } from "vitest";
import {
  crearEdicion,
  editarEdicion,
  estadoEdicion,
  listarEdiciones,
  periodoDeVenta,
  confirmarArchivoEdicion,
  prepararArchivoEdicion,
  prepararBanner,
  publicarEdicion,
  quitarArchivoEdicion,
  type DatosEdicion,
  type DependenciasPanelMailClub,
} from "./panel-mail-club";
import { AlmacenCatalogoFalso } from "./pruebas/panel-en-memoria";
import { RepositorioPanelMailClubEnMemoria } from "./pruebas/panel-mail-club-en-memoria";

const NOAH = { usuarioId: "u1", email: "noah@example.com" };
/** 10 de diciembre de 2026, 12:00 en Argentina: se vende la carta de diciembre. */
const DIC_10 = new Date("2026-12-10T15:00:00Z");
/** 21 de diciembre: ya cerró diciembre, se vende la de enero. */
const DIC_21 = new Date("2026-12-21T15:00:00Z");

let ahora: Date;
let repo: RepositorioPanelMailClubEnMemoria;
let almacen: AlmacenCatalogoFalso;
let deps: DependenciasPanelMailClub;
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

beforeEach(() => {
  ahora = DIC_10;
  repo = new RepositorioPanelMailClubEnMemoria();
  almacen = new AlmacenCatalogoFalso();
  let n = 0;
  deps = {
    repositorio: repo,
    configuracion: { diaCorteMailClub: async () => 20 },
    reloj: { ahora: () => ahora },
    almacen,
    aleatorio: () => `r${++n}`,
    urlImagen: (ruta) => `https://cdn.test/${ruta}`,
  };
});

const enero: DatosEdicion = {
  mes: "2027-01",
  tematica: "Verano en el cerro",
  textoBanner: "¡Unite a mi mail club de enero!",
  precioPapel: 450000,
  precioDigital: 220000,
};

async function nueva(datos: Partial<DatosEdicion> = {}) {
  const r = await crearEdicion(deps, { ...enero, ...datos }, NOAH);
  if (!r.ok) throw new Error(r.error);
  return r.edicion;
}

describe("periodo de venta y estado", () => {
  it("la carta de un mes se vende desde el día después del corte del mes anterior hasta el corte", () => {
    expect(periodoDeVenta("2027-01", 20)).toEqual({ desde: "2026-12-21", hasta: "2027-01-20" });
    expect(periodoDeVenta("2026-03", 28)).toEqual({ desde: "2026-03-01", hasta: "2026-03-28" });
  });

  it("estado según el mes de entrega de hoy, si está publicada y si es visible", () => {
    const e = (mes: string, publicada: boolean) => ({ mes, publicada, visible: true });
    expect(estadoEdicion(e("2026-12", true), DIC_10, 20)).toBe("a_la_venta");
    expect(estadoEdicion(e("2026-12", false), DIC_10, 20)).toBe("oculta");
    expect(estadoEdicion(e("2027-01", true), DIC_10, 20)).toBe("publicada");
    expect(estadoEdicion(e("2027-01", false), DIC_10, 20)).toBe("oculta");
    expect(estadoEdicion(e("2026-11", true), DIC_10, 20)).toBe("cerrada");
    // Pasado el corte, diciembre se cierra sola y enero queda a la venta.
    expect(estadoEdicion(e("2026-12", true), DIC_21, 20)).toBe("cerrada");
    expect(estadoEdicion(e("2027-01", true), DIC_21, 20)).toBe("a_la_venta");
  });
});

describe("crearEdicion", () => {
  it("crea la edición oculta, con nombre y slug del mes, papel sin límite y registro", async () => {
    const e = await nueva();
    expect(e).toMatchObject({
      mes: "2027-01",
      nombre: "Mail club de enero 2027",
      slug: "mail-club-2027-01",
      tematica: "Verano en el cerro",
      publicada: false,
      estado: "oculta",
      precioPapel: 450000,
      precioDigital: 220000,
      periodo: { desde: "2026-12-21", hasta: "2027-01-20" },
      vendidas: 0,
    });
    expect(repo.cambios.at(-1)).toMatchObject({
      detalle: "Mail club: creó la edición de enero 2027",
      admin: NOAH,
    });
  });

  it("una edición por mes, y no de un mes que ya cerró", async () => {
    await nueva();
    expect(await crearEdicion(deps, enero, NOAH)).toEqual({
      ok: false,
      error: "mes_repetido",
      campo: "mes",
    });
    expect(await crearEdicion(deps, { ...enero, mes: "2026-11" }, NOAH)).toEqual({
      ok: false,
      error: "mes_cerrado",
      campo: "mes",
    });
    ahora = DIC_21;
    expect(await crearEdicion(deps, { ...enero, mes: "2026-12" }, NOAH)).toEqual({
      ok: false,
      error: "mes_cerrado",
      campo: "mes",
    });
  });

  it("valida mes, textos y precios", async () => {
    const error = async (d: Partial<DatosEdicion>) => {
      const r = await crearEdicion(deps, { ...enero, ...d }, NOAH);
      return r.ok ? null : r.error;
    };
    const campo = async (d: Partial<DatosEdicion>) => {
      const r = await crearEdicion(deps, { ...enero, ...d }, NOAH);
      return r.ok ? null : r.campo;
    };
    expect(await campo({ textoBanner: "x".repeat(201) })).toBe("textoBanner");
    expect(await campo({ precioDigital: 0 })).toBe("precioDigital");
    expect(await campo({ precioPapel: null, precioDigital: null })).toBe("precioPapel");
    expect(await error({ mes: "2027-13" })).toBe("mes_invalido");
    expect(await error({ mes: "enero" })).toBe("mes_invalido");
    expect(await error({ tematica: "x".repeat(121) })).toBe("tematica_larga");
    expect(await error({ textoBanner: "x".repeat(201) })).toBe("texto_banner_largo");
    expect(await error({ precioPapel: 0 })).toBe("precio_invalido");
    expect(await error({ precioDigital: 1.5 })).toBe("precio_invalido");
    expect(await error({ precioPapel: null, precioDigital: null })).toBe("sin_formatos");
    expect(await error({ tematica: "" })).toBeNull();
  });
});

describe("publicar y despublicar", () => {
  it("pueden estar publicadas varias a la vez", async () => {
    const dic = await nueva({ mes: "2026-12" });
    const ene = await nueva();
    expect(await publicarEdicion(deps, dic.id, true, NOAH)).toMatchObject({
      ok: true,
      edicion: { publicada: true, estado: "a_la_venta" },
    });
    expect(await publicarEdicion(deps, ene.id, true, NOAH)).toMatchObject({
      ok: true,
      edicion: { publicada: true, estado: "publicada" },
    });
    expect(repo.cambios.at(-1)!.detalle).toBe("Mail club: publicó la edición de enero 2027");
    expect(await publicarEdicion(deps, dic.id, false, NOAH)).toMatchObject({
      ok: true,
      edicion: { estado: "oculta" },
    });
  });

  it("una edición cerrada no se publica ni se edita", async () => {
    const dic = await nueva({ mes: "2026-12" });
    ahora = DIC_21;
    expect(await publicarEdicion(deps, dic.id, true, NOAH)).toEqual({
      ok: false,
      error: "edicion_cerrada",
    });
    expect(await editarEdicion(deps, dic.id, { tematica: "x" }, NOAH)).toEqual({
      ok: false,
      error: "edicion_cerrada",
    });
  });
});

describe("editarEdicion", () => {
  it("cambia temática, banner y precios, y registra qué cambió", async () => {
    const e = await nueva();
    const r = await editarEdicion(deps, e.id, { tematica: "Sorpresa", precioPapel: 500000 }, NOAH);
    expect(r).toMatchObject({ ok: true, edicion: { tematica: "Sorpresa", precioPapel: 500000 } });
    expect(repo.cambios.at(-1)!.detalle).toBe(
      "Mail club: enero 2027: temática, precio en papel $4.500 → $5.000",
    );
  });

  it("puede cambiar de mes si no tiene pedidos y el mes nuevo está libre", async () => {
    const e = await nueva();
    await nueva({ mes: "2027-02" });
    expect(await editarEdicion(deps, e.id, { mes: "2027-02" }, NOAH)).toEqual({
      ok: false,
      error: "mes_repetido",
      campo: "mes",
    });
    const r = await editarEdicion(deps, e.id, { mes: "2027-03" }, NOAH);
    expect(r).toMatchObject({
      ok: true,
      edicion: { mes: "2027-03", nombre: "Mail club de marzo 2027", slug: "mail-club-2027-03" },
    });
    repo.ediciones.get(e.id)!.enPedidos = 1;
    expect(await editarEdicion(deps, e.id, { mes: "2027-04" }, NOAH)).toEqual({
      ok: false,
      error: "tiene_pedidos",
      campo: "mes",
    });
  });

  it("con pedidos no se le quita un formato (los compradores siguen con sus descargas)", async () => {
    const e = await nueva();
    repo.ediciones.get(e.id)!.enPedidos = 1;
    expect(await editarEdicion(deps, e.id, { precioDigital: null }, NOAH)).toEqual({
      ok: false,
      error: "tiene_pedidos",
      campo: "precioDigital",
    });
    expect((await editarEdicion(deps, e.id, { precioDigital: 250000 }, NOAH)).ok).toBe(true);
  });

  it("no existe si el id no es de una edición", async () => {
    expect(await editarEdicion(deps, "nada", { tematica: "x" }, NOAH)).toEqual({
      ok: false,
      error: "no_existe",
    });
  });
});

describe("listarEdiciones", () => {
  it("de la más nueva a la más vieja, con estado, periodo y vendidas", async () => {
    await nueva({ mes: "2026-12" });
    await nueva();
    repo.sembrarCerrada("2026-11", 31);
    const lista = await listarEdiciones(deps);
    expect(lista.map((e) => [e.mes, e.estado, e.vendidas])).toEqual([
      ["2027-01", "oculta", 0],
      ["2026-12", "oculta", 0],
      ["2026-11", "cerrada", 31],
    ]);
  });
});

describe("publicada en los datos", () => {
  it("se puede crear ya publicada y publicar o despublicar al editar", async () => {
    const e = await nueva({ publicada: true });
    expect(e).toMatchObject({ publicada: true, estado: "publicada" });
    expect(repo.cambios.at(-1)!.detalle).toBe(
      "Mail club: creó la edición de enero 2027 (publicada)",
    );
    const r = await editarEdicion(deps, e.id, { publicada: false, tematica: "Otra" }, NOAH);
    expect(r).toMatchObject({ ok: true, edicion: { publicada: false, estado: "oculta" } });
    expect(repo.cambios.at(-1)!.detalle).toBe("Mail club: enero 2027: temática, despublicada");
  });
});

describe("banner", () => {
  async function subido(contenido = PNG) {
    const p = await prepararBanner(deps);
    if (!p.ok) throw new Error();
    almacen.subir("imagenes", p.ruta, contenido);
    return p;
  }

  it("se prepara la subida al bucket imagenes, con la URL para la vista previa", async () => {
    expect(await prepararBanner(deps)).toEqual({
      ok: true,
      ruta: "mail-club/r1",
      urlSubida: "https://storage.test/subir/imagenes/mail-club/r1",
      url: "https://cdn.test/mail-club/r1",
      limites: {
        tiposPermitidos: ["image/jpeg", "image/png", "image/webp"],
        tamanioMaximoBytes: 5242880,
      },
    });
  });

  it("se valida al crear y la edición trae su URL", async () => {
    const p = await subido();
    const e = await nueva({ rutaBanner: p.ruta });
    expect(e).toMatchObject({ imagenBanner: p.ruta, banner: p.url });
  });

  it("al reemplazarlo se borra el anterior; sin rutaBanner queda como estaba", async () => {
    const viejo = await subido();
    const e = await nueva({ rutaBanner: viejo.ruta });
    const nuevo = await subido();
    const r = await editarEdicion(deps, e.id, { rutaBanner: nuevo.ruta }, NOAH);
    expect(r).toMatchObject({ ok: true, edicion: { imagenBanner: nuevo.ruta } });
    expect(almacen.borrados).toEqual([`imagenes/${viejo.ruta}`]);
    expect(repo.cambios.at(-1)!.detalle).toBe("Mail club: enero 2027: imagen del banner");
    const sinCambio = await editarEdicion(deps, e.id, { tematica: "Otra" }, NOAH);
    expect(sinCambio).toMatchObject({ ok: true, edicion: { imagenBanner: nuevo.ruta } });
  });

  it("rechaza lo que no es imagen, rutas ajenas y archivos que no llegaron", async () => {
    const pdf = await subido(new TextEncoder().encode("%PDF-1.7 hola"));
    expect(await crearEdicion(deps, { ...enero, rutaBanner: pdf.ruta }, NOAH)).toEqual({
      ok: false,
      error: "banner_invalido",
      campo: "banner",
    });
    expect(almacen.borrados).toEqual([`imagenes/${pdf.ruta}`]);
    for (const ruta of ["productos/x/r1", "mail-club/../x", "mail-club/nada"]) {
      expect(await crearEdicion(deps, { ...enero, rutaBanner: ruta }, NOAH)).toMatchObject({
        error: "banner_invalido",
      });
    }
    expect(repo.ediciones.size).toBe(0);
  });
});

describe("archivo digital de la edición", () => {
  const PDF = new TextEncoder().encode("%PDF-1.7\n%âãÏÓ\n1 0 obj");

  async function subirArchivo(id: string, nombre = "Carta enero.pdf", contenido = PDF) {
    const p = await prepararArchivoEdicion(deps, id, nombre);
    if (!p.ok) throw new Error(p.error);
    almacen.subir("privado", p.ruta, contenido);
    return p;
  }

  async function conArchivo() {
    const e = await nueva();
    const p = await subirArchivo(e.id);
    const r = await confirmarArchivoEdicion(deps, e.id, p.ruta, "Carta enero.pdf", NOAH);
    if (!r.ok) throw new Error(r.error);
    return { edicion: r.edicion, ruta: p.ruta };
  }

  it("prepara la subida al bucket privado, en la carpeta del producto", async () => {
    const e = await nueva();
    expect(await prepararArchivoEdicion(deps, e.id, "Carta enero.pdf")).toEqual({
      ok: true,
      ruta: `digitales/${e.id}/r1-carta-enero.pdf`,
      urlSubida: `https://storage.test/subir/privado/digitales/${e.id}/r1-carta-enero.pdf`,
      limites: {
        tiposPermitidos: [
          "image/png",
          "image/jpeg",
          "image/webp",
          "application/pdf",
          "application/zip",
        ],
        tamanioMaximoBytes: 52428800,
      },
    });
  });

  it("sin formato digital, sin nombre o sin edición no se prepara", async () => {
    const e = await nueva({ precioDigital: null });
    expect(await prepararArchivoEdicion(deps, e.id, "a.pdf")).toEqual({
      ok: false,
      error: "sin_formato_digital",
      campo: "precioDigital",
    });
    const d = await nueva({ mes: "2027-02" });
    expect(await prepararArchivoEdicion(deps, d.id, "  ")).toEqual({
      ok: false,
      error: "nombre_invalido",
      campo: "archivo",
    });
    expect(await prepararArchivoEdicion(deps, "nada", "a.pdf")).toEqual({
      ok: false,
      error: "no_existe",
    });
  });

  it("al confirmarlo queda en la edición (una sola vez) y se registra", async () => {
    const { edicion, ruta } = await conArchivo();
    expect(edicion).toMatchObject({
      archivosDigitales: 1,
      archivos: [{ nombre: "Carta enero.pdf", ruta, tamanioBytes: PDF.length, enPedidos: 0 }],
    });
    expect(repo.cambios.at(-1)!.detalle).toBe("Mail club: enero 2027: archivo Carta enero.pdf");
    const otra = await confirmarArchivoEdicion(deps, edicion.id, ruta, "Carta enero.pdf", NOAH);
    expect(otra).toMatchObject({ ok: true, edicion: { archivosDigitales: 1 } });
  });

  it("rechaza rutas ajenas, archivos que no llegaron y tipos no permitidos (que borra)", async () => {
    const e = await nueva();
    const otra = await nueva({ mes: "2027-02" });
    for (const ruta of [`digitales/${otra.id}/r9-a.pdf`, `digitales/${e.id}/../x.pdf`, "x.pdf"]) {
      expect(await confirmarArchivoEdicion(deps, e.id, ruta, "a.pdf", NOAH)).toEqual({
        ok: false,
        error: "ruta_invalida",
        campo: "archivo",
      });
    }
    const p = await prepararArchivoEdicion(deps, e.id, "a.pdf");
    if (!p.ok) throw new Error();
    expect(await confirmarArchivoEdicion(deps, e.id, p.ruta, "a.pdf", NOAH)).toEqual({
      ok: false,
      error: "sin_archivo",
      campo: "archivo",
    });
    const exe = await subirArchivo(e.id, "a.pdf", new TextEncoder().encode("MZ ejecutable"));
    expect(await confirmarArchivoEdicion(deps, e.id, exe.ruta, "a.pdf", NOAH)).toEqual({
      ok: false,
      error: "tipo_invalido",
      campo: "archivo",
    });
    expect(almacen.borrados).toEqual([`privado/${exe.ruta}`]);
    expect(repo.ediciones.get(e.id)!.archivos).toEqual([]);
  });

  it("se quita si nadie lo compró, y se borra del bucket", async () => {
    const { edicion, ruta } = await conArchivo();
    const q = await quitarArchivoEdicion(deps, edicion.id, edicion.archivos[0].id, NOAH);
    expect(q).toMatchObject({ ok: true, edicion: { archivosDigitales: 0, archivos: [] } });
    expect(almacen.borrados).toEqual([`privado/${ruta}`]);
    expect(repo.cambios.at(-1)!.detalle).toBe(
      "Mail club: enero 2027: quitó el archivo Carta enero.pdf",
    );
  });

  it("un archivo que ya está en un pedido no se quita", async () => {
    const { edicion } = await conArchivo();
    repo.ediciones.get(edicion.id)!.archivos[0].enPedidos = 1;
    expect(await quitarArchivoEdicion(deps, edicion.id, edicion.archivos[0].id, NOAH)).toEqual({
      ok: false,
      error: "archivo_en_pedidos",
      campo: "archivo",
    });
    expect(await quitarArchivoEdicion(deps, edicion.id, "nada", NOAH)).toEqual({
      ok: false,
      error: "no_existe",
    });
    expect(almacen.borrados).toEqual([]);
  });

  it("una edición cerrada no cambia sus archivos", async () => {
    repo.sembrarCerrada("2026-11", 3);
    const [cerrada] = await repo.listar();
    repo.ediciones.get(cerrada.id)!.precioDigital = 200000;
    expect(await prepararArchivoEdicion(deps, cerrada.id, "a.pdf")).toEqual({
      ok: false,
      error: "edicion_cerrada",
    });
  });

  it("al sacarle el formato digital (sin pedidos) se borran sus archivos del bucket", async () => {
    const { edicion, ruta } = await conArchivo();
    const r = await editarEdicion(deps, edicion.id, { precioDigital: null }, NOAH);
    expect(r).toMatchObject({ ok: true, edicion: { precioDigital: null, archivos: [] } });
    expect(almacen.borrados).toEqual([`privado/${ruta}`]);
  });
});
