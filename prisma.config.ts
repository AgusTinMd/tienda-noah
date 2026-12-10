import "dotenv/config";
import { defineConfig } from "prisma/config";

// Las migraciones usan la conexión directa (DIRECT_URL): el pooler en modo transacción
// (DATABASE_URL, puerto 6543) no sirve para migrar. La app usa DATABASE_URL (ver infra/prisma).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env["DIRECT_URL"],
  },
});
