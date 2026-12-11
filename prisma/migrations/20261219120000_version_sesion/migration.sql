-- Versión de las sesiones de cada cuenta: va en la cookie de la sesión y, al restablecer la
-- contraseña, sube para cerrar las sesiones abiertas. Las cookies existentes cuentan como 0.
ALTER TABLE "usuarios" ADD COLUMN "versionSesion" INTEGER NOT NULL DEFAULT 0;
