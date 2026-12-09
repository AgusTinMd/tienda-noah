export type Rol = "cliente" | "admin" | "desarrollador";

export interface Usuario {
  id: string;
  /** Siempre en minúsculas y sin espacios. */
  email: string;
  nombre: string;
  rol: Rol;
  /** Hash bcrypt; null si la cuenta entra solo con Google. */
  passwordHash: string | null;
  /** Cuándo se comprobó que el email es de la persona (hoy: al entrar con Google). */
  emailVerificado: Date | null;
  imagen: string | null;
}

/** Lo que va a la sesión y a las pantallas: sin el hash. */
export type UsuarioSesion = Pick<Usuario, "id" | "email" | "nombre" | "rol" | "imagen">;
