/**
 * Forma de la configuración de una tienda. Todo lo que cambia entre clientes vive acá;
 * el resto del código no tiene nombres de cliente fijos.
 */
export interface ConfigCliente {
  /** Nombre público de la tienda. */
  nombre: string;
  /** Descripción corta para metadatos (SEO, redes). */
  descripcion: string;
  /** Prefijo del número legible de pedido, por ejemplo "NS" → NS-0001. */
  prefijoPedido: string;
  /** Módulos que la tienda tiene activos. */
  modulos: {
    mailClub: boolean;
    digitales: boolean;
    resenas: boolean;
    newsletter: boolean;
    whatsapp: boolean;
  };
  /** Valores de marca (colores, tipografías, textos): los define el chat visual. */
  marca: Record<string, unknown>;
}
