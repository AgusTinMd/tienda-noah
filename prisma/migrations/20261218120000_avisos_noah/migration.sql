-- Avisos a Noah por email: usan la misma cola que los emails al comprador (emails_pedido),
-- con un tipo propio. Supabase usa PostgreSQL 15+, que acepta varios ADD VALUE en una migración.

-- AlterEnum
ALTER TYPE "TipoEmailPedido" ADD VALUE 'aviso_pedido_pagado';
ALTER TYPE "TipoEmailPedido" ADD VALUE 'aviso_comprobante';
ALTER TYPE "TipoEmailPedido" ADD VALUE 'aviso_pago_revisar';
ALTER TYPE "TipoEmailPedido" ADD VALUE 'aviso_stock_bajo';
