import type {
  AdminResenas,
  EstadoResena,
  PedidoParaResenar,
  ProductoResenado,
  RepositorioResenas,
  Resena,
  UsuarioQueResena,
} from "../resenas";

export class ResenasEnMemoria implements RepositorioResenas {
  productos = new Map<string, ProductoResenado>();
  usuarios = new Map<string, UsuarioQueResena>();
  /** Por token. */
  pedidos = new Map<string, PedidoParaResenar>();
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

  async pedidoPorToken(token: string) {
    return this.pedidos.get(token) ?? null;
  }

  async dePersona(usuarioId: string, productoId: string) {
    const r = this.filas.find((x) => x.usuarioId === usuarioId && x.productoId === productoId);
    return r ? { ...r } : null;
  }

  async delUsuario(usuarioId: string) {
    return this.filas.filter((r) => r.usuarioId === usuarioId).map((r) => ({ ...r }));
  }

  async porId(id: string) {
    const r = this.filas.find((x) => x.id === id);
    return r ? { ...r } : null;
  }

  async crear(datos: Omit<Resena, "id" | "estado" | "motivoRechazo" | "moderadoEn" | "moderador">) {
    if (await this.dePersona(datos.usuarioId, datos.productoId)) return null;
    const r: Resena = {
      id: `r${++this.n}`,
      ...datos,
      estado: "pendiente",
      motivoRechazo: null,
      moderadoEn: null,
      moderador: null,
    };
    this.filas.push(r);
    return { ...r };
  }

  async moderar(
    id: string,
    c: Pick<Resena, "estado" | "motivoRechazo" | "moderadoEn" | "moderador">,
  ) {
    Object.assign(
      this.filas.find((x) => x.id === id)!,
      c,
    );
  }

  async listar(filtro: { estado?: EstadoResena }) {
    const pedidos = [...this.pedidos.values()];
    return this.filas
      .filter((r) => !filtro.estado || r.estado === filtro.estado)
      .sort((a, b) => b.creadaEn.getTime() - a.creadaEn.getTime())
      .map((r) => {
        const { nombre, slug } = this.productos.get(r.productoId)!;
        return {
          ...r,
          producto: { nombre, slug },
          email: this.usuarios.get(r.usuarioId)!.email,
          pedidoNumero: pedidos.find((p) => p.id === r.pedidoId)!.numero,
        };
      });
  }

  async aprobadas(productoId: string) {
    return this.filas.filter((r) => r.productoId === productoId && r.estado === "aprobada");
  }

  async registrarCambio(c: { detalle: string; admin: AdminResenas; en: Date }) {
    this.cambios.push(c);
  }
}
