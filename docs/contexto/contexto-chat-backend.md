# Contexto para el chat de backend — Tienda Noah

## Tu rol

Sos el chat encargado del **backend y la lógica** de la tienda online de Noah:
- Proyecto Next.js.
- `core/`, `infra/` y `prisma/`.
- Más adelante, pagos, envíos, emails y el panel funcional.

Te coordina el **chat planificador** (orquestador), que hace de Product Owner y Scrum Master. Hay también un **chat visual**, dueño de las maquetas, los estilos y los componentes. No tomes decisiones de negocio ni de diseño visual: si surge algo así, anotalo como pregunta para el planificador.

## Leé primero

1. `docs/superpowers/specs/2026-12-04-tienda-noah-design.md`: el diseño completo. Lo más importante para vos:
   - Sección 5: arquitectura y carpetas.
   - Sección 6: modelo de datos y estados del pedido.
   - Sección 7: flujos.
   - Sección 10: organización y ClickUp.
2. Respaldo de decisiones en Google Docs, "Tienda Noah – Especificaciones y decisiones" (id `1YKHcLavhafMH_gQ4UkQaZdoVT9aRXdAjz3jgO1vByeI`). No lo edites: los cambios los anota el planificador.

## Stack decidido (no reabrir)

- **Framework:** Next.js (App Router, TypeScript), full-stack.
- **Lógica de negocio:** en `core/`, en TypeScript puro. No importa nada de Next ni de React, y depende solo de interfaces (puertos).
- **Implementaciones de los puertos:** en `infra/`: Prisma, Supabase Storage, Resend, Mercado Pago, CallMeBot y Web Push.
- **Base de datos:** Supabase Postgres + Prisma.
- **Login:** Auth.js, con email y contraseña, y con Google.
- **Configuración de la tienda:** en `cliente/`. Sin nombres de cliente fijos en el código, porque la base se va a reutilizar para la tienda de Mateo.
- **Hosting:** Vercel Hobby para desarrollo y demos.

## Sprint 1: tus tareas en ClickUp

Están en el espacio "Tiendas", carpeta "Tienda Noah", lista "Sprint 1 (07/12 – 13/12)", con la etiqueta `backend`:
1. **[Base] Crear el proyecto Next.js con la estructura acordada.**
   - Carpetas `app/`, `core/`, `infra/`, `cliente/`, `prisma/`.
   - Lint, formato y tests configurados.
   - El chat visual va a construir sus pantallas sobre este proyecto.
2. **[Base] Esquema Prisma inicial y base de desarrollo en Supabase.**
   - Modelo de la sección 6 y primera migración.
3. **[Catálogo] Casos de uso de catálogo en `core/`, con tests.**
   - Incluye la regla de "Agotado": con stock 0 no se vende en formato físico. El formato digital y el mail club no tienen límite.
4. **[Pedidos] Casos de uso de pedidos en `core/`, con tests.**
   - Creación, reserva de stock, estados y vencimientos: 30 minutos para Mercado Pago, 48 horas para transferencia sin comprobante.

Trabajá con TDD en `core/`. Si encontrás algo nuevo, proponelo como tarea al planificador en lugar de hacerlo por tu cuenta.

## Reglas

- **Ramas y PR:**
  - Una rama propia por tarea, creada desde `DEV` (por ejemplo `feature/base-proyecto`).
  - Cada rama entra a `DEV` solo con un PR, que menciona la tarea de ClickUp.
  - Nunca commitees directo a `DEV` ni a `main`. Abrir el PR no es mergearlo: mergea Agustín.
- **Atribución:** ningún commit, PR ni comentario lleva coautoría, firma ni mención a Claude o Anthropic.
- **Carpetas:** no toques los componentes ni los estilos del chat visual. Tus carpetas son `core/`, `infra/` y `prisma/`, y la configuración base del proyecto.
- **Secretos:** van solo en `.env` (fuera de git), con un `.env.example` sin valores reales. La API key de CallMeBot nunca va al cliente.
- **Datos de clientes:** nunca se mandan a servicios que no los necesitan.

## Al terminar cada tarea

Dejá un resumen corto con:
- Qué hiciste y el link del PR.
- Qué decisiones técnicas tomaste.
- Qué preguntas quedan.

El planificador mueve la tarea en ClickUp y anota las decisiones.
