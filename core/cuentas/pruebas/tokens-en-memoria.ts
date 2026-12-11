import type { TokensCuenta } from "../tokens";

export class TokensCuentaEnMemoria implements TokensCuenta {
  guardados: { identificador: string; hash: string; vence: Date }[] = [];

  async guardar(identificador: string, hash: string, vence: Date) {
    this.guardados.push({ identificador, hash, vence });
  }

  async buscar(hash: string) {
    return this.guardados.find((t) => t.hash === hash) ?? null;
  }

  async borrarTodos(identificador: string) {
    this.guardados = this.guardados.filter((t) => t.identificador !== identificador);
  }
}
