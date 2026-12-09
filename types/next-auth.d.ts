import type { Rol } from "@/core/cuentas/tipos";

declare module "next-auth" {
  interface Session {
    user: { id: string; nombre: string; email: string; imagen: string | null; rol: Rol };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    rol?: Rol;
  }
}
