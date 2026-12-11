import type { Rol } from "@/core/cuentas/tipos";

declare module "next-auth" {
  interface Session {
    user: { id: string; nombre: string; email: string; imagen: string | null; rol: Rol };
    /** Versión de sesión de la cookie (ver Usuario.versionSesion); undefined en cookies viejas. */
    versionSesion?: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    rol?: Rol;
    /** Versión de sesión de la cuenta al ingresar. */
    sv?: number;
  }
}
