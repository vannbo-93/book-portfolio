/** @format */
// تشغيل خادم MSW حول كل ملف اختبار (الدوال والمكونات)
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "../mocks/server";

// أي طلب ليس له رد وهمي يُفشل الاختبار: لا يصل اختبار إلى الإنترنت دون أن نعلم
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers()); // إلغاء الردود الخاصة باختبار واحد (server.use)
afterAll(() => server.close());
