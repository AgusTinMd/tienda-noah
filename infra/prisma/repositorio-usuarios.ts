import type { PrismaClient } from "@/generated/prisma/client";
import type { CambiosUsuario, RegistroIntentos, RepositorioUsuarios } from "@/core/cuentas/puertos";
import type { Usuario } from "@/core/cuentas/tipos";

const PROVEEDOR_GOOGLE = "google";

type FilaUsuario = {
  id: string;
  email: string;
  name: string | null;
  rol: Usuario["rol"];
  passwordHash: string | null;
  emailVerified: Date | null;
  image: string | null;
  versionSesion: number;
};

const aUsuario = (u: FilaUsuario): Usuario => ({
  id: u.id,
  email: u.email,
  nombre: u.name ?? u.email.split("@")[0],
  rol: u.rol,
  passwordHash: u.passwordHash,
  emailVerificado: u.emailVerified,
  imagen: u.image,
  versionSesion: u.versionSesion,
});

const aFila = (c: CambiosUsuario) => ({
  ...(c.nombre !== undefined && { name: c.nombre }),
  ...(c.rol !== undefined && { rol: c.rol }),
  ...(c.passwordHash !== undefined && { passwordHash: c.passwordHash }),
  ...(c.emailVerificado !== undefined && { emailVerified: c.emailVerificado }),
  ...(c.imagen !== undefined && { image: c.imagen }),
  ...(c.versionSesion !== undefined && { versionSesion: c.versionSesion }),
});

/** Usuarios (tabla usuarios) y cuentas de Google vinculadas (tabla cuentas_oauth). */
export class RepositorioUsuariosPrisma implements RepositorioUsuarios {
  constructor(private readonly db: PrismaClient) {}

  async porEmail(email: string) {
    const u = await this.db.user.findUnique({ where: { email } });
    return u ? aUsuario(u) : null;
  }

  async porId(id: string) {
    const u = await this.db.user.findUnique({ where: { id } });
    return u ? aUsuario(u) : null;
  }

  async porCuentaGoogle(idGoogle: string) {
    const cuenta = await this.db.account.findUnique({
      where: {
        provider_providerAccountId: { provider: PROVEEDOR_GOOGLE, providerAccountId: idGoogle },
      },
      include: { user: true },
    });
    return cuenta ? aUsuario(cuenta.user) : null;
  }

  async crear(datos: Omit<Usuario, "id">) {
    try {
      const u = await this.db.user.create({
        data: {
          email: datos.email,
          name: datos.nombre,
          rol: datos.rol,
          passwordHash: datos.passwordHash,
          emailVerified: datos.emailVerificado,
          image: datos.imagen,
        },
      });
      return aUsuario(u);
    } catch (error) {
      // Email repetido (índice único): otro request lo creó antes.
      if ((error as { code?: string }).code === "P2002") return null;
      throw error;
    }
  }

  async vincularGoogle(usuarioId: string, idGoogle: string) {
    await this.db.account.upsert({
      where: {
        provider_providerAccountId: { provider: PROVEEDOR_GOOGLE, providerAccountId: idGoogle },
      },
      update: {},
      create: {
        userId: usuarioId,
        type: "oauth",
        provider: PROVEEDOR_GOOGLE,
        providerAccountId: idGoogle,
      },
    });
  }

  async actualizar(id: string, cambios: CambiosUsuario) {
    return aUsuario(await this.db.user.update({ where: { id }, data: aFila(cambios) }));
  }
}

/** Intentos para el límite de ingresos y registros. Guarda poco y borra lo viejo de la clave. */
export class RegistroIntentosPrisma implements RegistroIntentos {
  constructor(private readonly db: PrismaClient) {}

  async contarDesde(clave: string, desde: Date) {
    return this.db.intentoIngreso.count({ where: { clave, creadoEn: { gt: desde } } });
  }

  async registrar(clave: string, momento: Date) {
    const unDiaAntes = new Date(momento.getTime() - 24 * 60 * 60 * 1000);
    await this.db.$transaction([
      this.db.intentoIngreso.deleteMany({ where: { clave, creadoEn: { lt: unDiaAntes } } }),
      this.db.intentoIngreso.create({ data: { clave, creadoEn: momento } }),
    ]);
  }

  async limpiar(clave: string) {
    await this.db.intentoIngreso.deleteMany({ where: { clave } });
  }

  async purgarAnterioresA(momento: Date) {
    const { count } = await this.db.intentoIngreso.deleteMany({
      where: { creadoEn: { lt: momento } },
    });
    return count;
  }
}
