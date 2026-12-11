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
      vendidas,
      enPedidos: vendidas,
    });
  }

  async listar() {
    return [...this.ediciones.values()].map((e) => ({ ...e }));
  }

  async obtener(id: string) {
    const e = this.ediciones.get(id);
    return e ? { ...e } : null;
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
      vendidas: 0,
      enPedidos: 0,
    };
    this.ediciones.set(id, e);
    return { ...e };
  }

  async actualizar(id: string, cambios: CambiosGuardados) {
    const e = { ...this.ediciones.get(id)!, ...cambios };
    this.ediciones.set(id, e);
    return { ...e };
  }

  async registrarCambio(c: { detalle: string; admin: AdminMailClub; en: Date }) {
    this.cambios.push(c);
  }
}
