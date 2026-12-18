-- Datos de las páginas legales editables desde el panel: una tabla nueva de una sola fila. Solo
-- agrega: la versión en producción, que comparte la base, no la usa y sigue igual.

-- CreateTable
CREATE TABLE "datos_legales" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "razonSocial" TEXT,
    "cuit" TEXT,
    "localidad" TEXT,
    "emailContacto" TEXT,
    "plazoCambio" TEXT,
    "condicionesCambio" TEXT,
    "devolucionDigitales" TEXT,
    "devolucionArrepentimiento" TEXT,
    "reintegro" TEXT,
    "productoFallado" TEXT,
    "licenciaDigitales" TEXT,
    "conservacionDatos" TEXT,
    "plazoArrepentimientos" TEXT,
    "analitica" TEXT,
    "preliminar" BOOLEAN NOT NULL DEFAULT true,
    "actualizadaEn" TIMESTAMP(3),
    "editadoPor" TEXT,

    CONSTRAINT "datos_legales_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "datos_legales_una_fila" CHECK ("id" = 1)
);

-- Como el resto de las tablas: RLS sin políticas, la Data API no ve nada.
ALTER TABLE "datos_legales" ENABLE ROW LEVEL SECURITY;

-- Fila inicial con los valores provisorios (los mismos de cliente/legales.ts). Sigue siendo una
-- versión preliminar; sin fecha de actualización hasta que se guarde desde el panel.
INSERT INTO "datos_legales" ("id", "razonSocial", "cuit", "localidad", "emailContacto", "plazoCambio", "condicionesCambio", "devolucionDigitales", "devolucionArrepentimiento", "reintegro", "productoFallado", "licenciaDigitales", "conservacionDatos", "plazoArrepentimientos", "analitica", "preliminar")
VALUES (
    1,
    'Noah',
    NULL,
    'San Miguel de Tucumán, Tucumán',
    NULL,
    '30 días corridos desde que recibís el pedido',
    'El producto tiene que estar sin uso y en su empaque original. El envío del cambio lo paga quien compra, salvo que el producto tenga una falla.',
    'Una vez que descargaste el archivo, no se puede pedir el arrepentimiento. Si el archivo no se descarga o está dañado, te lo volvemos a mandar o te devolvemos el dinero.',
    'La devolución y su envío corren por nuestra cuenta: te decimos cómo mandarlo.',
    'Te devolvemos el dinero por el mismo medio con que pagaste, dentro de los 10 días de recibido el producto.',
    'Te lo cambiamos o te devolvemos el dinero, y el envío corre por nuestra cuenta.',
    'Los archivos son para uso personal y no comercial: no se pueden revender, compartir ni usar en productos para vender.',
    'Los guardamos mientras tengas la cuenta activa o hagan falta para tu pedido, y después el tiempo que exijan las leyes (por ejemplo, las impositivas).',
    '3 años desde la solicitud, por si hace falta responder un reclamo',
    'Hoy no usamos ninguna herramienta de analítica ni de publicidad.',
    true
)
ON CONFLICT ("id") DO NOTHING;
