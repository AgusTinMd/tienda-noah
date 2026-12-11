import type { AdminZonas, DatosZona, RepositorioPanelZonas } from "../panel-zonas";
import type { ZonaEnvio } from "../tipos";

export class RepositorioPanelZonasEnMemoria implements RepositorioPanelZonas {
  zonas = new Map<string, ZonaEnvio>();
  /** Pedidos por zona. */
  pedidos = new Map<string, number>();
  cambios: { detalle: string; admin: AdminZonas; en: Date }[] = [];
  private n = 0;

  async listar() {
    return [...this.zonas.values()]
      .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre))
      .map((z) => ({ ...z }));
  }

  async crear(d: DatosZona & { orden: number }) {
    const zona = { id: `z${++this.n}`, ...d };
    this.zonas.set(zona.id, zona);
    return { ...zona };
  }

  async actualizar(id: string, cambios: Partial<DatosZona>) {
    const zona = { ...this.zonas.get(id)!, ...cambios };
    this.zonas.set(id, zona);
    return { ...zona };
  }

  async borrar(id: string) {
    this.zonas.delete(id);
  }

  async ordenar(ids: readonly string[]) {
    ids.forEach((id, orden) => (this.zonas.get(id)!.orden = orden));
  }

  async pedidosConZona(id: string) {
    return this.pedidos.get(id) ?? 0;
  }

  async registrarCambio(c: { detalle: string; admin: AdminZonas; en: Date }) {
    this.cambios.push(c);
  }
}
