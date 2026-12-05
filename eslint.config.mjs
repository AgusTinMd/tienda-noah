import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  // core/ es TypeScript puro: no puede depender de Next, React, Prisma ni de las implementaciones.
  {
    files: ["core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["next", "next/*", "react", "react-dom", "react/*"],
              message: "core/ no puede importar Next ni React.",
            },
            {
              group: ["@prisma/*", "@supabase/*", "resend", "mercadopago", "@/generated/*"],
              message: "core/ depende solo de puertos; las librerías externas van en infra/.",
            },
            {
              group: ["@/infra/*", "@/app/*", "@/cliente/*", "**/infra/*", "**/app/*"],
              message:
                "core/ no conoce infra/, app/ ni cliente/: recibe todo por parámetros o puertos.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "generated/**"]),
]);

export default eslintConfig;
