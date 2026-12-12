import type { Usuario } from "./tipos";

export type CambiosUsuario = Partial<
  Pick<Usuario, "nombre" | "rol" | "passwordHash" | "emailVerificado" | "imagen" | "versionSesion">
>;

export interface RepositorioUsuarios {
  porEmail(email: string): Promise<Usuario | null>;
  porId(id: string): Promise<Usuario | null>;
  /** Usuario vinculado a esa cuenta de Google (por su id de Google, no por email). */
  porCuentaGoogle(idGoogle: string): Promise<Usuario | null>;
  /** Crea el usuario (con versión de sesión 0). Devuelve null si ya existe uno con ese email. */
  crear(datos: Omit<Usuario, "id" | "versionSesion">): Promise<Usuario | null>;
  vincularGoogle(usuarioId: string, idGoogle: string): Promise<void>;
  actualizar(id: string, cambios: CambiosUsuario): Promise<Usuario>;
}

/** Hash de contraseñas (bcrypt en infra). */
export interface Hasheador {
  hashear(contrasenia: string): Promise<string>;
  verificar(contrasenia: string, hash: string): Promise<boolean>;
}

/** Intentos fallidos por clave (email o IP), para el límite de intentos. */
export interface RegistroIntentos {
  contarDesde(clave: string, desde: Date): Promise<number>;
  registrar(clave: string, momento: Date): Promise<void>;
  limpiar(clave: string): Promise<void>;
  /** Borra los intentos anteriores a `momento`, de cualquier clave. Devuelve cuántos borró. */
  purgarAnterioresA(momento: Date): Promise<number>;
}
