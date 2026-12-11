import type {
  AdminMailClub,
  CambiosGuardados,
  DatosEdicion,
  EdicionGuardada,
  RepositorioPanelMailClub,
} from "../panel-mail-club";

export class RepositorioPanelMailClubEnMemoria implements RepositorioPanelMailClub {
  ediciones = new Map<string, EdicionGuardada>();
  cambios: { detalle: string; admin: AdminMailClub; en: Date }[] = [];
  private n = 0;

  /** Una edición vieja, publicada, con ventas. */
  sembrarCerrada(mes: string, vendidas: number) {
    const id = `mc${++this.n}`;
    this.ediciones.set(id, {
      id,
      slug: `mail-club-${mes}`,
      nombre: `Mail club ${mes}`,
      mes,
      tematica: "",
      textoBanner: "",
      imagenBanner: null,
      publicada: true,
      visible: true,
      precioPapel: 400000,
      precioDigital: null,
      archivosDigitales: 0,
      archivos: [],
      vendidas,
      enPedidos: vendidas,
    });
  }

  private copia(e: EdicionGuardada): EdicionGuardada {
    return {
      ...e,
      archivos: e.archivos.map((a) => ({ ...a })),
      archivosDigitales: e.archivos.length,
    };
  }

  async listar() {
    return [...this.ediciones.values()].map((e) => this.copia(e));
  }

  async obtener(id: string) {
    const e = this.ediciones.get(id);
    return e ? this.copia(e) : null;
  }

  async crear(
    d: Omit<DatosEdicion, "rutaBanner" | "publicada"> & {
      nombre: string;
      slug: string;
      imagenBanner: string | null;
    },
  ) {
    const id = `mc${++this.n}`;
    const e: EdicionGuardada = {
      id,
      ...d,
      publicada: false,
      visible: true,
      archivosDigitales: 0,
      archivos: [],
      vendidas: 0,
      enPedidos: 0,
    };
    this.ediciones.set(id, e);
    return this.copia(e);
  }

  async actualizar(id: string, cambios: CambiosGuardados) {
    const e = { ...this.ediciones.get(id)!, ...cambios };
    // Sin formato digital no quedan archivos (en la base, por cascade).
    if (cambios.precioDigital === null) e.archivos = [];
    this.ediciones.set(id, e);
    return this.copia(e);
  }

  async agregarArchivo(id: string, a: { nombre: string; ruta: string; tamanioBytes: number }) {
    const e = this.ediciones.get(id)!;
    if (e.precioDigital === null) throw new Error("sin formato digital");
    e.archivos.push({ id: `a${++this.n}`, ...a, enPedidos: 0 });
    e.archivos.sort((x, y) => x.nombre.localeCompare(y.nombre));
  }

  async quitarArchivo(archivoId: string) {
    for (const e of this.ediciones.values()) {
      e.archivos = e.archivos.filter((a) => a.id !== archivoId);
    }
  }

  async registrarCambio(c: { detalle: string; admin: AdminMailClub; en: Date }) {
    this.cambios.push(c);
  }
}
