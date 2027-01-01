import "server-only";
import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import { ingresarConGoogle } from "@/core/cuentas/casos-de-uso";
import type { Rol } from "@/core/cuentas/tipos";
import { cookiesSeguras } from "./cookie-sesion";
import { crearDependenciasCuentas } from "./cuentas/dependencias";
import { vincularPedidosSinFallar } from "./cuentas/vincular-pedidos";
import { obtenerPrisma } from "./prisma/cliente";

/**
 * Auth.js (next-auth 4, la versión estable) con sesión en JWT (cookie httpOnly firmada y
 * cifrada con AUTH_SECRET). No usa el adapter de Prisma: la creación y vinculación de cuentas
 * de Google la decide core (`ingresarConGoogle`), y el ingreso con contraseña lo hace la acción
 * de servidor `ingresar`, que emite la misma cookie (ver infra/sesion.ts).
 *
 * URL base: en Vercel se toma del dominio con el que se entró (así Google vuelve al mismo
 * dominio); en local hace falta NEXTAUTH_URL (ver .env.example).
 */

export const DURACION_SESION_S = 30 * 24 * 60 * 60;

export { cookiesSeguras, nombreCookieSesion } from "./cookie-sesion";

export const secretoAuth = () => process.env.AUTH_SECRET;

const cuentas = () => crearDependenciasCuentas(obtenerPrisma());

const proveedores: NextAuthOptions["providers"] =
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
    ? [
        GoogleProvider({
          clientId: process.env.AUTH_GOOGLE_ID,
          clientSecret: process.env.AUTH_GOOGLE_SECRET,
        }),
      ]
    : [];

export const authOptions: NextAuthOptions = {
  secret: secretoAuth(),
  providers: proveedores,
  session: { strategy: "jwt", maxAge: DURACION_SESION_S },
  useSecureCookies: cookiesSeguras(),
  // Pantallas propias de ingreso. Los errores de Google vuelven como /ingresar?error=<código>.
  pages: { signIn: "/ingresar", error: "/ingresar" },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return false;
      const p = (profile ?? {}) as {
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      };
      const r = await ingresarConGoogle(cuentas(), {
        idGoogle: account.providerAccountId ?? p.sub ?? "",
        email: p.email ?? "",
        emailVerificado: p.email_verified === true,
        nombre: p.name ?? null,
        imagen: p.picture ?? null,
      });
      if (!r.ok) return `/ingresar?error=${r.error}`;
      // Google confirma el email: los pedidos de invitado con ese email pasan a la cuenta.
      await vincularPedidosSinFallar(r.usuario.id);
      return true;
    },
    async jwt({ token, account }) {
      // Recién vuelto de Google: la sesión es del usuario de la tienda, no del id de Google.
      if (account?.provider === "google" && account.providerAccountId) {
        const usuario = await cuentas().usuarios.porCuentaGoogle(account.providerAccountId);
        if (usuario) {
          token.sub = usuario.id;
          token.name = usuario.nombre;
          token.email = usuario.email;
          token.picture = usuario.imagen;
          token.rol = usuario.rol;
          token.sv = usuario.versionSesion;
        }
      }
      return token;
    },
    async session({ session, token }) {
      session.user = {
        id: token.sub ?? "",
        nombre: token.name ?? "",
        email: token.email ?? "",
        imagen: token.picture ?? null,
        rol: (token.rol as Rol | undefined) ?? "cliente",
      };
      session.versionSesion = token.sv;
      return session;
    },
  },
};
