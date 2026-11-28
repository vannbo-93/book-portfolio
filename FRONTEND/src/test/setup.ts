/** @format */
// يعمل قبل كل ملف اختبار للمكونات (*.test.tsx)، بعد src/test/msw.ts
import "@testing-library/jest-dom/vitest"; // toBeInTheDocument، toBeDisabled...
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => cleanup()); // إزالة ما رُسم في الاختبار السابق

// jsdom لا يرسم الصفحة فلا يعرف التمرير: scrollTo فيه رسالة "Not implemented" فقط
window.scrollTo = () => {};
