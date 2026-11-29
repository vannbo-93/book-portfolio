import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import playwright from "eslint-plugin-playwright";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  globalIgnores(["dist", "test-results", "playwright-report", "coverage"]),
  // اختبارات E2E ليست كود React: دالة use في Playwright ليست React Hook
  {
    files: ["e2e/**/*.ts", "playwright.config.ts"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      playwright.configs["flat/recommended"],
    ],
    languageOptions: {
      globals: globals.node,
      // فحص بالأنواع (من e2e/tsconfig.json): ضروري لاكتشاف Promise بلا await
      parserOptions: {
        project: "./e2e/tsconfig.json",
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // await منسي = اختبار قد ينتهي وينجح قبل أن يتحقق من أي شيء
      "@typescript-eslint/no-floating-promises": "error",
      "playwright/missing-playwright-await": "error",
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    ignores: ["e2e/**", "playwright.config.ts"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
]);
