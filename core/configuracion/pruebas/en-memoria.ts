import { CONFIGURACION } from "../reglas";
import type {
  AdminCuenta,
  CambioConfiguracion,
  CambiosConfiguracion,
  Configuracion,
  RepositorioConfiguracion,
} from "../tipos";

export class RepositorioConfiguracionEnMemoria implements RepositorioConfiguracion {
  config: Configuracion = { ...CONFIGURACION.porDefecto };
  admins: AdminCuenta[] = [];
  cambios: CambioConfiguracion[] = [];
  guardados = 0;

  async leer() {
    return { ...this.config };
  }

  async guardar(cambios: CambiosConfiguracion) {
    this.guardados += 1;
    this.config = { ...this.config, ...cambios };
    return { ...this.config };
  }

  async registrarCambio(cambio: CambioConfiguracion) {
    this.cambios.push(cambio);
  }

  async listarAdmins() {
    return this.admins;
  }
}
