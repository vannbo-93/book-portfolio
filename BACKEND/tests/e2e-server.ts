/** @format */

// خادم اختبارات E2E (Playwright): نفس تطبيق Express الحقيقي، لكن مع:
//   - قاعدة MongoDB مؤقتة في الذاكرة (تختفي عند الإيقاف، لا تلمس البيانات الحقيقية)
//   - بيانات ثابتة معروفة: أدمن + كتابان منشوران + مسودة
//   - قيم بيئة تجريبية: لا بريد، لا Cloudinary حقيقي، لا إعادة بناء للموقع
//   - مسار POST /__e2e/reset يعيد البيانات إلى حالتها الأولى (موجود في هذا الملف فقط، لا في الموقع)
// التشغيل: npm run e2e:server (Playwright يشغّله بنفسه)
import { MongoMemoryServer } from "mongodb-memory-server";

export const E2E_PORT = Number(process.env.E2E_API_PORT ?? 4100);
const CLIENT = process.env.E2E_CLIENT_URL ?? "http://localhost:5174";

const mongo = await MongoMemoryServer.create();
// عنوان القاعدة المؤقتة في ثابت خاص بهذا الملف: الاتصال والمسح يعتمدان عليه هو،
// لا على process.env الذي قد يغيّره ملف آخر (مثل dotenv بخيار override) فيشير إلى القاعدة الحقيقية
const DB_NAME = "book-portfolio-e2e";
const MONGO_URI = mongo.getUri(DB_NAME);

// قبل تحميل الخادم: env.ts يقرأ هذه القيم مرة واحدة عند أول استيراد
Object.assign(process.env, {
  NODE_ENV: "test",
  PORT: String(E2E_PORT),
  MONGODB_URI: MONGO_URI,
  CLIENT_URL: CLIENT,
  JWT_SECRET: "e2e-secret-that-is-at-least-32-characters-long",
  CLOUDINARY_CLOUD_NAME: "e2e-cloud",
  CLOUDINARY_API_KEY: "e2e-key",
  CLOUDINARY_API_SECRET: "e2e-secret",
  CLOUDINARY_FOLDER: "book-portfolio",
  SMTP_HOST: "",
  SMTP_USER: "",
  SMTP_PASS: "",
  NOTIFY_EMAIL: "",
  SITE_DEPLOY_HOOK: "",
  BACKUP_EVERY_DAYS: "0",
  BACKUP_EMAIL: "",
});

const { default: express } = await import("express");
const { default: mongoose } = await import("mongoose");
const { default: app } = await import("../src/app.js");
const { Admin, hashPassword } = await import("../src/models/Admin.js");
const { Book } = await import("../src/models/Book.js");

// نفس القيم في FRONTEND/e2e/fixtures.ts
const ADMIN = { email: "e2e@example.com", password: "e2e-password-123" };
const cover = (name: string) => ({
  // صورة من مجلد public في الواجهة: لا حاجة للإنترنت
  url: `${CLIENT}/og-image.jpg?${name}`,
  publicId: `book-portfolio/e2e/${name}`,
  width: 1200,
  height: 1800,
  alt: `${name} cover`,
});

const seed = async () => {
  // حماية أخيرة قبل المسح: فقط القاعدة المؤقتة على هذا الجهاز وبهذا الاسم
  const { name, host } = mongoose.connection;
  if (name !== DB_NAME || host !== "127.0.0.1")
    throw new Error(`Refusing to wipe a non-E2E database (${host}/${name})`);
  await mongoose.connection.dropDatabase();
  await Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
  });
  await Book.create([
    {
      slug: "blue-journal",
      title: "Blue Journal",
      year: 2025,
      description: ["A guided journal for calm mornings."],
      client: "Calm Press",
      cover: cover("blue-journal"),
      spreads: [cover("blue-journal-spread")],
      categories: ["journals"],
      status: "published",
      order: 0,
    },
    {
      slug: "math-workbook",
      title: "Math Workbook",
      year: 2024,
      cover: cover("math-workbook"),
      categories: ["workbooks"],
      status: "published",
      order: 1,
    },
    {
      slug: "secret-draft",
      title: "Secret Draft",
      year: 2026,
      status: "draft",
      order: 2,
    },
  ]);
};

await mongoose.connect(MONGO_URI);
await seed();

const server = express();
server.post("/__e2e/reset", async (_req, res) => {
  await seed();
  res.json({ ok: true });
});
server.use(app);

// هذا الجهاز فقط: لا يصل أحد من الشبكة نفسها (واي فاي عام مثلًا) إلى /__e2e/reset أو حساب الأدمن التجريبي
const http = server.listen(E2E_PORT, "127.0.0.1", () =>
  console.log(`✓ E2E API on http://localhost:${E2E_PORT}`),
);

// إيقاف نظيف: إغلاق الخادم ثم قاعدة البيانات المؤقتة
const stop = async () => {
  http.close();
  await mongoose.disconnect();
  await mongo.stop();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
