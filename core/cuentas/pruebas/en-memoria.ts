import type { CambiosUsuario, RegistroIntentos, RepositorioUsuarios } from "../puertos";
import type { Usuario } from "../tipos";

export class RepositorioUsuariosEnMemoria implements RepositorioUsuarios {
  private usuarios: Usuario[] = [];
  private google = new Map<string, string>();
  private siguiente = 0;

  todos() {
    return [...this.usuarios];
  }
  async porEmail(email: string) {
    return this.usuarios.find((u) => u.email === email) ?? null;
  }
  async porId(id: string) {
    return this.usuarios.find((u) => u.id === id) ?? null;
  }
  async porCuentaGoogle(idGoogle: string) {
    const id = this.google.get(idGoogle);
    return id ? this.porId(id) : null;
  }
  async crear(datos: Omit<Usuario, "id" | "versionSesion">) {
    if (this.usuarios.some((u) => u.email === datos.email)) return null;
    const usuario = { ...datos, id: `u${++this.siguiente}`, versionSesion: 0 };
    this.usuarios.push(usuario);
    return { ...usuario };
  }
  async vincularGoogle(usuarioId: string, idGoogle: string) {
    this.google.set(idGoogle, usuarioId);
  }
  async actualizar(id: string, cambios: CambiosUsuario) {
    const u = this.usuarios.find((x) => x.id === id);
    if (!u) throw new Error("no existe");
    Object.assign(u, cambios);
    return { ...u };
  }
}

export class RegistroIntentosEnMemoria implements RegistroIntentos {
  private intentos: { clave: string; momento: Date }[] = [];
  async contarDesde(clave: string, desde: Date) {
    return this.intentos.filter((i) => i.clave === clave && i.momento > desde).length;
  }
  async registrar(clave: string, momento: Date) {
    this.intentos.push({ clave, momento });
  }
  async limpiar(clave: string) {
    this.intentos = this.intentos.filter((i) => i.clave !== clave);
  }
  async purgarAnterioresA(momento: Date) {
    const antes = this.intentos.length;
    this.intentos = this.intentos.filter((i) => i.momento >= momento);
    return antes - this.intentos.length;
  }
}
