-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('cliente', 'admin', 'desarrollador');

-- CreateEnum
CREATE TYPE "TipoProducto" AS ENUM ('normal', 'mail_club');

-- CreateEnum
CREATE TYPE "MedioPago" AS ENUM ('mercadopago', 'transferencia');

-- CreateEnum
CREATE TYPE "EstadoPedido" AS ENUM ('pendiente_pago', 'en_revision', 'pagado', 'despachado', 'entregado', 'cancelado');

-- CreateEnum
CREATE TYPE "Formato" AS ENUM ('fisico', 'digital');

-- CreateEnum
CREATE TYPE "EstadoResena" AS ENUM ('pendiente', 'aprobada', 'rechazada');

-- CreateEnum
CREATE TYPE "EstadoSuscriptor" AS ENUM ('pendiente', 'confirmado', 'baja');

-- CreateEnum
CREATE TYPE "EstadoNewsletter" AS ENUM ('borrador', 'programado', 'enviado');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "emailVerified" TIMESTAMP(3),
    "image" TEXT,
    "passwordHash" TEXT,
    "rol" "Rol" NOT NULL DEFAULT 'cliente',
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuentas_oauth" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "cuentas_oauth_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesiones" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sesiones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tokens_verificacion" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "categorias" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "visible" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "categorias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "productos" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL DEFAULT '',
    "categoriaId" TEXT,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "destacado" BOOLEAN NOT NULL DEFAULT false,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "tipo" "TipoProducto" NOT NULL DEFAULT 'normal',
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "productos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "imagenes_producto" (
    "id" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "ruta" TEXT NOT NULL,
    "alt" TEXT NOT NULL DEFAULT '',
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "imagenes_producto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "formatos_fisicos" (
    "id" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "precio" INTEGER NOT NULL,
    "stock" INTEGER,
    "pesoGramos" INTEGER,

    CONSTRAINT "formatos_fisicos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "formatos_digitales" (
    "id" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "precio" INTEGER NOT NULL,

    CONSTRAINT "formatos_digitales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "archivos_digitales" (
    "id" TEXT NOT NULL,
    "formatoDigitalId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "ruta" TEXT NOT NULL,
    "tamanioBytes" INTEGER,

    CONSTRAINT "archivos_digitales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ediciones_mail_club" (
    "id" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "mes" TEXT NOT NULL,
    "tematica" TEXT NOT NULL DEFAULT '',
    "textoBanner" TEXT NOT NULL DEFAULT '',
    "imagenBanner" TEXT,
    "activa" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ediciones_mail_club_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zonas_envio" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "provincias" TEXT[],
    "codigosPostales" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "precio" INTEGER NOT NULL,
    "plazoEstimado" TEXT NOT NULL DEFAULT '',
    "orden" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "zonas_envio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pedidos" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "usuarioId" TEXT,
    "emailComprador" TEXT NOT NULL,
    "nombreComprador" TEXT NOT NULL,
    "telefono" TEXT,
    "direccionCalle" TEXT,
    "direccionCiudad" TEXT,
    "direccionProvincia" TEXT,
    "direccionCodigoPostal" TEXT,
    "subtotal" INTEGER NOT NULL,
    "costoEnvio" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL,
    "zonaEnvioId" TEXT,
    "medioPago" "MedioPago" NOT NULL,
    "estado" "EstadoPedido" NOT NULL DEFAULT 'pendiente_pago',
    "venceEn" TIMESTAMP(3),
    "comprobanteRuta" TEXT,
    "comprobanteSubidoEn" TIMESTAMP(3),
    "recordatorioEnviadoEn" TIMESTAMP(3),
    "mercadoPagoPreferencia" TEXT,
    "mercadoPagoPago" TEXT,
    "numeroSeguimiento" TEXT,
    "tokenSeguimiento" TEXT NOT NULL,
    "requiereRevision" BOOLEAN NOT NULL DEFAULT false,
    "motivoCancelacion" TEXT,
    "pagadoEn" TIMESTAMP(3),
    "despachadoEn" TIMESTAMP(3),
    "entregadoEn" TIMESTAMP(3),
    "canceladoEn" TIMESTAMP(3),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pedidos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "items_pedido" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "formato" "Formato" NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precioUnitario" INTEGER NOT NULL,
    "nombreProducto" TEXT NOT NULL,

    CONSTRAINT "items_pedido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "descargas" (
    "id" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "archivoDigitalId" TEXT NOT NULL,
    "cantidadDescargas" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "descargas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resenas" (
    "id" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "pedidoId" TEXT NOT NULL,
    "puntaje" INTEGER NOT NULL,
    "texto" TEXT NOT NULL DEFAULT '',
    "estado" "EstadoResena" NOT NULL DEFAULT 'pendiente',
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resenas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suscriptores" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "estado" "EstadoSuscriptor" NOT NULL DEFAULT 'pendiente',
    "tokenConfirmacion" TEXT,
    "tokenBaja" TEXT NOT NULL,
    "resendId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmadoEn" TIMESTAMP(3),

    CONSTRAINT "suscriptores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "newsletters" (
    "id" TEXT NOT NULL,
    "asunto" TEXT NOT NULL,
    "contenido" JSONB NOT NULL DEFAULT '[]',
    "estado" "EstadoNewsletter" NOT NULL DEFAULT 'borrador',
    "programadoPara" TIMESTAMP(3),
    "enviadoEn" TIMESTAMP(3),
    "resendBroadcastId" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "newsletters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suscripciones_push" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "suscripciones_push_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "config_tienda" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "aliasTransferencia" TEXT NOT NULL DEFAULT '',
    "cbu" TEXT NOT NULL DEFAULT '',
    "titularCuenta" TEXT NOT NULL DEFAULT '',
    "emailAvisos" TEXT NOT NULL DEFAULT '',
    "telefonoAvisos" TEXT NOT NULL DEFAULT '',
    "diasDespacho" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "config_tienda_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE UNIQUE INDEX "cuentas_oauth_provider_providerAccountId_key" ON "cuentas_oauth"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "sesiones_sessionToken_key" ON "sesiones"("sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "tokens_verificacion_identifier_token_key" ON "tokens_verificacion"("identifier", "token");

-- CreateIndex
CREATE UNIQUE INDEX "categorias_slug_key" ON "categorias"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "productos_slug_key" ON "productos"("slug");

-- CreateIndex
CREATE INDEX "productos_categoriaId_idx" ON "productos"("categoriaId");

-- CreateIndex
CREATE INDEX "imagenes_producto_productoId_idx" ON "imagenes_producto"("productoId");

-- CreateIndex
CREATE UNIQUE INDEX "formatos_fisicos_productoId_key" ON "formatos_fisicos"("productoId");

-- CreateIndex
CREATE UNIQUE INDEX "formatos_digitales_productoId_key" ON "formatos_digitales"("productoId");

-- CreateIndex
CREATE INDEX "archivos_digitales_formatoDigitalId_idx" ON "archivos_digitales"("formatoDigitalId");

-- CreateIndex
CREATE UNIQUE INDEX "ediciones_mail_club_productoId_key" ON "ediciones_mail_club"("productoId");

-- CreateIndex
CREATE UNIQUE INDEX "pedidos_numero_key" ON "pedidos"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "pedidos_tokenSeguimiento_key" ON "pedidos"("tokenSeguimiento");

-- CreateIndex
CREATE INDEX "pedidos_estado_venceEn_idx" ON "pedidos"("estado", "venceEn");

-- CreateIndex
CREATE INDEX "pedidos_usuarioId_idx" ON "pedidos"("usuarioId");

-- CreateIndex
CREATE INDEX "pedidos_emailComprador_idx" ON "pedidos"("emailComprador");

-- CreateIndex
CREATE INDEX "items_pedido_pedidoId_idx" ON "items_pedido"("pedidoId");

-- CreateIndex
CREATE INDEX "items_pedido_productoId_idx" ON "items_pedido"("productoId");

-- CreateIndex
CREATE UNIQUE INDEX "descargas_pedidoId_archivoDigitalId_key" ON "descargas"("pedidoId", "archivoDigitalId");

-- CreateIndex
CREATE INDEX "resenas_productoId_estado_idx" ON "resenas"("productoId", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "resenas_pedidoId_productoId_key" ON "resenas"("pedidoId", "productoId");

-- CreateIndex
CREATE UNIQUE INDEX "suscriptores_email_key" ON "suscriptores"("email");

-- CreateIndex
CREATE UNIQUE INDEX "suscriptores_tokenConfirmacion_key" ON "suscriptores"("tokenConfirmacion");

-- CreateIndex
CREATE UNIQUE INDEX "suscriptores_tokenBaja_key" ON "suscriptores"("tokenBaja");

-- CreateIndex
CREATE UNIQUE INDEX "suscripciones_push_endpoint_key" ON "suscripciones_push"("endpoint");

-- AddForeignKey
ALTER TABLE "cuentas_oauth" ADD CONSTRAINT "cuentas_oauth_userId_fkey" FOREIGN KEY ("userId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_userId_fkey" FOREIGN KEY ("userId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "productos" ADD CONSTRAINT "productos_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "categorias"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "imagenes_producto" ADD CONSTRAINT "imagenes_producto_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "productos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "formatos_fisicos" ADD CONSTRAINT "formatos_fisicos_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "productos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "formatos_digitales" ADD CONSTRAINT "formatos_digitales_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "productos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archivos_digitales" ADD CONSTRAINT "archivos_digitales_formatoDigitalId_fkey" FOREIGN KEY ("formatoDigitalId") REFERENCES "formatos_digitales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ediciones_mail_club" ADD CONSTRAINT "ediciones_mail_club_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "productos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_zonaEnvioId_fkey" FOREIGN KEY ("zonaEnvioId") REFERENCES "zonas_envio"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "items_pedido" ADD CONSTRAINT "items_pedido_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "pedidos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "items_pedido" ADD CONSTRAINT "items_pedido_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "productos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "descargas" ADD CONSTRAINT "descargas_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "pedidos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "descargas" ADD CONSTRAINT "descargas_archivoDigitalId_fkey" FOREIGN KEY ("archivoDigitalId") REFERENCES "archivos_digitales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resenas" ADD CONSTRAINT "resenas_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "productos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resenas" ADD CONSTRAINT "resenas_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resenas" ADD CONSTRAINT "resenas_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "pedidos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suscripciones_push" ADD CONSTRAINT "suscripciones_push_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─── Reglas que Prisma no expresa en el esquema ───

-- Solo una edición de mail club activa a la vez.
CREATE UNIQUE INDEX "ediciones_mail_club_una_activa" ON "ediciones_mail_club" ("activa") WHERE "activa";

-- Nunca stock negativo ni montos negativos.
ALTER TABLE "formatos_fisicos" ADD CONSTRAINT "formatos_fisicos_stock_no_negativo" CHECK ("stock" IS NULL OR "stock" >= 0);
ALTER TABLE "formatos_fisicos" ADD CONSTRAINT "formatos_fisicos_precio_no_negativo" CHECK ("precio" >= 0);
ALTER TABLE "formatos_digitales" ADD CONSTRAINT "formatos_digitales_precio_no_negativo" CHECK ("precio" >= 0);
ALTER TABLE "items_pedido" ADD CONSTRAINT "items_pedido_cantidad_positiva" CHECK ("cantidad" > 0);
ALTER TABLE "resenas" ADD CONSTRAINT "resenas_puntaje_1_a_5" CHECK ("puntaje" BETWEEN 1 AND 5);

-- Configuración de la tienda: una sola fila.
ALTER TABLE "config_tienda" ADD CONSTRAINT "config_tienda_fila_unica" CHECK ("id" = 1);
