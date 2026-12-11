import type {
  AdminResenas,
  EstadoResena,
  ProductoResenado,
  RepositorioResenas,
  Resena,
} from "../resenas";

export class ResenasEnMemoria implements RepositorioResenas {
  productos = new Map<string, ProductoResenado>();
  usuarios = new Map<string, { id: string; email: string; emailVerificado: boolean }>();
  cambios: { detalle: string; admin: AdminResenas; en: Date }[] = [];
  private filas: Resena[] = [];
  private n = 0;

  todas() {
    return this.filas.map((r) => ({ ...r }));
  }

  async producto(id: string) {
    return this.productos.get(id) ?? null;
  }

  async usuario(id: string) {
    return this.usuarios.get(id) ?? null;
  }

  async dePersona(usuarioId: string, productoId: string) {
    const r = this.filas.find((x) => x.usuarioId === usuarioId && x.productoId === productoId);
    return r ? { ...r } : null;
  }

  async porId(id: string) {
    const r = this.filas.find((x) => x.id === id);
    return r ? { ...r } : null;
  }

  async guardar(datos: Omit<Resena, "id" | "estado" | "motivoRechazo" | "moderadoEn">) {
    const nuevos = {
      ...datos,
      estado: "pendiente" as const,
      motivoRechazo: null,
      moderadoEn: null,
    };
    const r = this.filas.find(
      (x) => x.usuarioId === datos.usuarioId && x.productoId === datos.productoId,
    );
    if (r) Object.assign(r, nuevos);
    else this.filas.push({ id: `r${++this.n}`, ...nuevos });
    return (await this.dePersona(datos.usuarioId, datos.productoId))!;
  }

  async moderar(
    id: string,
    c: { estado: EstadoResena; motivoRechazo: string | null; moderadoEn: Date },
  ) {
    const r = this.filas.find((x) => x.id === id)!;
    Object.assign(r, {
      estado: c.estado,
      motivoRechazo: c.motivoRechazo,
      moderadoEn: c.moderadoEn,
    });
    return { ...r };
  }

  async listar(filtro: { estado?: EstadoResena }) {
    return this.filas
      .filter((r) => !filtro.estado || r.estado === filtro.estado)
      .map((r) => ({
        ...r,
        producto: this.productos.get(r.productoId)!,
        email: this.usuarios.get(r.usuarioId)!.email,
      }));
  }

  async aprobadas(productoId: string) {
    return this.filas.filter((r) => r.productoId === productoId && r.estado === "aprobada");
  }

  async registrarCambio(c: { detalle: string; admin: AdminResenas; en: Date }) {
    this.cambios.push(c);
  }
}
