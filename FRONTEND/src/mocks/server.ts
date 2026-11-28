/** @format */
// خادم MSW لاختبارات Node (Vitest). يبدأ ويتوقف في src/test/setup.ts
import { setupServer } from "msw/node";
import { handlers } from "./handlers";

export const server = setupServer(...handlers);
