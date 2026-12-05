# Contexto para el chat de diseño visual — Tienda Noah

Pegá este documento (o pedile al chat que lo lea desde `docs/contexto/contexto-chat-visual.md`) al empezar el chat visual.

## Tu rol

Sos el chat encargado **solo de la parte visual** de la tienda online de Noah. Hay otros chats:
- Un **planificador**, que toma las decisiones y mantiene los documentos.
- Más adelante, un **backend**.

No decidas temas de negocio, pagos, envíos ni base de datos. Si surge algo de eso, anotalo como pregunta para el planificador.

## Leé primero

1. `docs/superpowers/specs/2026-12-04-tienda-noah-design.md`: el diseño completo. Lo más importante para vos:
   - Sección 6, modelo de datos: tus datos de prueba tienen que tener esa forma.
   - Secciones 7 y 8: flujos y panel.
   - Sección 9: estilo.
2. Brief de Noah en Google Docs, "Brief – Tienda online de merch" (id `1Ul-9cMzl-FkIubMksLRte1TP8d0WgN5MEQevJSpgrvw`). Ahí están sus respuestas, sus referencias y su Instagram.
3. Respaldo de decisiones en Google Docs, "Tienda Noah – Especificaciones y decisiones" (id `1YKHcLavhafMH_gQ4UkQaZdoVT9aRXdAjz3jgO1vByeI`). No lo edites: los cambios los anota el planificador.

## La marca

- **Nombre:** Noah's space. Es una artista de Tucumán que vende su merch.
- **Productos:**
  - Stickers, pins, llaveros y prints. Destacar prints y stickers.
  - Versiones digitales en PNG.
  - Un **mail club** mensual: una carta temática con stickers y prints. No es suscripción; se compra mes a mes. Tiene banner propio en la portada, estilo "¡Unite a mi mail club!".
- **Estilo pedido por Noah:** clásico, tonos naturales o cálidos (verde musgo como base) y **sin colores muy oscuros**.
- **Referencias:**
  - enteoria.mitiendanube.com: cómo organiza los productos.
  - Snaily Mail Club: cómo presenta a la artista y al mail club.
  - El Instagram de Noah (en el brief).
- **Anti-objetivo:** que se vea como una plantilla genérica de tienda. Tiene que transmitir el arte de Noah.

## Qué entregar, en este orden

1. **Dirección visual:** dos o tres propuestas de paleta, tipografías y tono, para elegir una con el usuario.
2. **Maquetas para que Noah apruebe.** Prioridad: celular primero, porque la mayoría de las compras van a venir de Instagram.
   - **Tienda:**
     - Portada, con el banner del mail club y los destacados.
     - Catálogo con categorías, filtros y búsqueda.
     - Ficha de producto: elegir físico o digital, estado "Agotado", reseñas.
     - Carrito.
     - Checkout: datos, envío por zona, medio de pago.
     - Pantalla de transferencia: alias y CBU, total, subir el comprobante (obligatorio), cuenta regresiva de 48 horas.
     - Pedido confirmado.
     - Seguimiento del pedido sin cuenta.
     - Login y registro con Google.
     - Mi cuenta: pedidos y descargas.
     - Página "Sobre mí" y página del mail club.
     - Pie de página con el newsletter.
     - Banner de cookies.
   - **Panel de Noah:**
     - Pedidos: lista y detalle con comprobante.
     - Formulario de producto.
     - Mail club.
     - Zonas de envío.
     - Newsletter: editor simple.
     - Reseñas.
     - Configuración.
   - **Emails:** plantilla de marca para confirmación de pedido, datos de transferencia y newsletter.
3. **Implementación** (solo después de que el usuario apruebe las maquetas):
   - El proyecto Next.js lo crea el chat backend en el sprint 1. Trabajá sobre ese proyecto, en `app/` y `cliente/`.
   - Sistema de diseño (colores, tipografías, espaciados, componentes) con los valores de marca en `cliente/`, para que la tienda de Mateo pueda usar los mismos componentes con otra marca.
   - Pantallas con **datos de prueba** en un solo lugar, con la forma del modelo de datos, para que el backend después reemplace solo la fuente de datos.
   - Sin lógica de negocio real: nada de pagos, base de datos ni login funcionando.

## Reglas del repositorio

- Trabajá en una rama propia desde `DEV` (por ejemplo `feature/visual-maquetas`) y entrá a `DEV` solo con un PR. Nunca commitees directo a `DEV` ni a `main`. Abrir el PR no es mergearlo.
- Ningún commit, PR ni comentario lleva coautoría, firma ni mención a Claude o Anthropic.
- No toques `core/`, `infra/` ni `prisma/` más allá de crear las carpetas vacías.

## Seguimiento (Scrum en ClickUp)

- Este chat lo coordina el chat planificador, que es el orquestador. Tus tareas están en ClickUp, en el espacio "Tiendas", carpeta "Tienda Noah". Son las de la etiqueta `visual` en la lista del sprint actual.
- Trabajá solo en las tareas del sprint actual. Si encontrás algo nuevo, proponelo como tarea al planificador en lugar de hacerlo por tu cuenta.
- Cada PR menciona la tarea de ClickUp que cierra. El planificador mueve los estados de las tareas.
- Para el sprint 1, tus tareas son:
  - "[Diseño visual] Dirección visual: 2 o 3 propuestas de paleta, tipografías y tono"
  - "[Diseño visual] Maquetas mobile de la tienda"

## Al terminar cada etapa

Dejá un resumen corto con:
- Qué decidiste: paleta, tipografías, componentes.
- Qué quedó aprobado.
- Qué preguntas quedan para el planificador o para Noah.

El usuario lo va a pasar al chat planificador para que lo anote en el respaldo.
