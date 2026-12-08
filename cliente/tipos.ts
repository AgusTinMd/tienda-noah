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
  /**
   * Textos y redes de la marca. Los colores y formas están en `marca.css`, las tipografías en
   * `fuentes.ts` y las ilustraciones en `ilustraciones.ts`.
   */
  marca: MarcaCliente;
}

export interface MarcaCliente {
  /** Frase corta debajo del nombre, en el pie y en la portada. */
  eslogan: string;
  /** Usuario de Instagram sin la arroba. Null mientras no esté confirmado. */
  instagram: string | null;
  /** Texto corto sobre envíos y pagos para el pie de página. */
  textoPie: string;
  /** Título grande de la portada, por ejemplo "Hola, soy Noah". */
  saludo: string;
  /** Párrafo de la portada debajo del saludo. */
  presentacion: string;
  /** Párrafos de la página "Sobre mí". Los que van entre corchetes son textos pendientes. */
  sobreMi: string[];
  /**
   * Slugs de categorías cuyas fotos llenan la tarjeta (prints). En el resto el dibujo va entero
   * sobre el color destacado (stickers, pins, llaveros).
   */
  categoriasConFoto: string[];
  /** Textos de la página del mail club. */
  mailClub: {
    descripcion: string;
    /** Pasos de "Cómo funciona". `{corte}` se reemplaza por el día de corte. */
    pasos: string[];
  };
}
