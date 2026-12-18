import type {
  AdminDatosLegales,
  RegistroDatosLegales,
  RepositorioDatosLegales,
} from "../datos-legales";

/** Repositorio de datos legales en memoria, para los tests. */
export class DatosLegalesEnMemoria implements RepositorioDatosLegales {
  fila: RegistroDatosLegales | null = null;
  auditoria: { admin: AdminDatosLegales; detalle: string }[] = [];

  async leer() {
    return this.fila ? structuredClone(this.fila) : null;
  }

  async guardar(registro: RegistroDatosLegales, admin: AdminDatosLegales, detalle: string) {
    this.fila = structuredClone(registro);
    this.auditoria.push({ admin, detalle });
  }
}
