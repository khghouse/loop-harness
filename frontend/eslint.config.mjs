import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import betterTailwindcss from "eslint-plugin-better-tailwindcss";
import playwright from "eslint-plugin-playwright";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { ...playwright.configs["flat/recommended"], files: ["e2e/**"] },
  {
    // 임의 값([...], (...))을 막는다. 임의 variant([...]:)는 허용한다. 시안 값이 토큰에 없으면 @theme에 토큰을 더한다.
    files: ["**/*.{ts,tsx}"],
    plugins: { "better-tailwindcss": betterTailwindcss },
    settings: { "better-tailwindcss": { entryPoint: "app/globals.css", cwd: import.meta.dirname } },
    rules: {
      "better-tailwindcss/no-restricted-classes": [
        "error",
        {
          restrict: [
            { pattern: "\\[([^\\[\\]]*?)\\](?!:)", message: "임의 값 대신 @theme 토큰을 씁니다." },
            // 괄호 형태(leading-(--x))는 위 패턴에 걸리지 않는다.
            { pattern: "\\(([^()]*?)\\)(?!:)", message: "임의 값 대신 @theme 토큰을 씁니다." },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
