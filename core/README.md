# core/

Lógica de negocio en TypeScript puro. **No importa nada de Next, React, Prisma ni de `infra/`, `app/` o `cliente/`**: ESLint lo hace cumplir (`eslint.config.mjs`).

- Cada módulo (`catalogo/`, `pedidos/`, `pagos/`, `envios/`, ...) expone casos de uso que reciben sus dependencias como **puertos** (interfaces).
- Los puertos viven en `core/puertos/` o junto al módulo que los usa; las implementaciones van en `infra/`.
- `app/` arma las piezas: crea las implementaciones de `infra/` y se las pasa a los casos de uso.
- Se trabaja con TDD: cada caso de uso tiene su `*.test.ts` al lado, con dobles en memoria de los puertos.
- Los montos son centavos enteros (`core/compartido/dinero.ts`).
