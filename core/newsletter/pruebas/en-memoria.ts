import type { CambiosSuscriptor, RepositorioSuscriptores, Suscriptor } from "../suscripciones";

export class SuscriptoresEnMemoria implements RepositorioSuscriptores {
  private filas: Suscriptor[] = [];
  private n = 0;

  todos() {
    return this.filas.map((s) => ({ ...s }));
  }

  async porEmail(email: string) {
    const s = this.filas.find((x) => x.email === email);
    return s ? { ...s } : null;
  }

  async porTokenConfirmacion(hash: string) {
    const s = this.filas.find((x) => x.tokenConfirmacion === hash);
    return s ? { ...s } : null;
  }

  async porTokenBaja(token: string) {
    const s = this.filas.find((x) => x.tokenBaja === token);
    return s ? { ...s } : null;
  }

  async crear(datos: Omit<Suscriptor, "id">) {
    if (this.filas.some((x) => x.email === datos.email)) return null;
    const s = { ...datos, id: `s${++this.n}` };
    this.filas.push(s);
    return { ...s };
  }

  async actualizar(id: string, cambios: CambiosSuscriptor) {
    Object.assign(
      this.filas.find((x) => x.id === id)!,
      cambios,
    );
  }

  async confirmar(hash: string, ahora: Date) {
    const s = this.filas.find(
      (x) =>
        x.tokenConfirmacion === hash && x.confirmacionVence !== null && x.confirmacionVence > ahora,
    );
    if (!s) return false;
    Object.assign(s, {
      estado: "confirmado",
      confirmadoEn: ahora,
      tokenConfirmacion: null,
      confirmacionVence: null,
    });
    return true;
  }
}
