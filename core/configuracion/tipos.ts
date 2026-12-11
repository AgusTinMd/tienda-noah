import type { Reloj } from "../puertos/reloj";

/** Lo que Noah configura desde el panel (ConfigTienda). */
export interface Configuracion {
  /** Datos para transferencias: los ve quien compra. Van los tres o ninguno. */
  alias: string;
  /** CBU o CVU, 22 dígitos. */
  cbu: string;
  titular: string;
  /** Opcional. */
  banco: string;
  /** Productos físicos con este stock o menos aparecen como "stock bajo". */
  umbralStockBajo: number;
  /** Lo que se compra hasta este día del mes entra en la carta del mail club. */
  diaCorteMailClub: number;
  /** Avisos de pedidos a Noah: por email si está cargado, y por WhatsApp si se enciende. */
  emailAvisos: string;
  /** WhatsApp (CallMeBot). */
  telefonoAvisos: string;
  avisosWhatsapp: boolean;
}

export type CambiosConfiguracion = Partial<Configuracion>;

export interface AdminCuenta {
  id: string;
  nombre: string | null;
  email: string;
}

/** Quién hace el cambio (va a la auditoría). */
export interface AdminConfiguracion {
  usuarioId: string;
  email: string;
}

export interface CambioConfiguracion {
  /** Qué cambió, con los datos bancarios enmascarados. */
  detalle: string;
  admin: AdminConfiguracion;
  en: Date;
}

export interface RepositorioConfiguracion {
  leer(): Promise<Configuracion>;
  /** Crea la fila si no existe. */
  guardar(cambios: CambiosConfiguracion): Promise<Configuracion>;
  registrarCambio(cambio: CambioConfiguracion): Promise<void>;
  /** Cuentas con rol admin. */
  listarAdmins(): Promise<AdminCuenta[]>;
}

export interface DependenciasConfiguracion {
  repositorio: RepositorioConfiguracion;
  reloj: Reloj;
}
