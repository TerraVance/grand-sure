import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "coverage/**",
    "next-env.d.ts",
    "public/reviews-widget.js",
  ]),
  {
    // packages/review-hub must stay portable: no app aliases, no Next.js, and Prisma only in
    // its one adapter file (and tests).
    files: ["packages/review-hub/src/**/*.{ts,tsx}"],
    ignores: ["packages/review-hub/src/prisma.ts", "packages/review-hub/src/**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@/*"], message: "review-hub must not import from the host app." },
            { group: ["next", "next/*"], message: "review-hub must not depend on Next.js." },
            { group: ["@prisma/client"], message: "Only src/prisma.ts may import Prisma." },
          ],
        },
      ],
    },
  },
]);
