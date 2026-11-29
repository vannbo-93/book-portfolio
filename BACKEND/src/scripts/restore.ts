import { readFileSync } from "node:fs";
import mongoose, { type Model } from "mongoose";
import { connectDB } from "../config/db.js";
import { BACKUP_COLLECTIONS, BACKUP_VERSION } from "../lib/backup.js";

// استعادة نسخة احتياطية (الملف الذي نزّلته من لوحة التحكم ← Account ← Download backup):
//   npm run restore -- site-backup-2026-10-11.json --yes
// ⚠ يستبدل كل المحتوى الحالي بمحتوى الملف (الكتب، الأقسام، الإعدادات، الرسائل).
// حساب الأدمن لا يتأثر. بدون --yes يعرض ما سيحدث فقط ولا يغيّر شيئًا.

const file = process.argv.slice(2).find((a) => !a.startsWith("--"));
const confirmed = process.argv.includes("--yes");
if (!file) {
  console.error("Usage: npm run restore -- <backup.json> --yes");
  process.exit(1);
}

const backup = JSON.parse(readFileSync(file, "utf8")) as {
  version?: number;
  exportedAt?: string;
  data?: Record<string, unknown[]>;
};
if (backup.version !== BACKUP_VERSION || !backup.data) {
  console.error("✗ This file is not a site backup");
  process.exit(1);
}

// قسم غير موجود في الملف (مثل قسم أُضيف للموقع بعد أخذ النسخة) لا يُمَس: لا يُفرَّغ ولا يُستعاد.
// أما قسم موجود بقائمة فارغة فهو بيانات حقيقية (لم يكن فيه شيء)، فيُفرَّغ
const docsIn = (name: string) => {
  const docs = backup.data![name];
  return Array.isArray(docs) ? docs : null;
};

console.log(`Backup from ${backup.exportedAt}:`);
for (const name of Object.keys(BACKUP_COLLECTIONS))
  console.log(
    `  ${name}: ${docsIn(name)?.length ?? "not in this backup, left as is"}`,
  );
if (!confirmed) {
  console.log(
    "\nNothing changed. Add --yes to replace the current content with this backup.",
  );
  process.exit(0);
}

await connectDB();
for (const [name, model] of Object.entries(BACKUP_COLLECTIONS)) {
  const docs = docsIn(name);
  if (!docs) {
    console.log(`– ${name}: not in this backup, left as is`);
    continue;
  }
  await model.deleteMany({});
  // نفس المعرّفات والتواريخ كما في النسخة (بلا فحص Mongoose: البيانات خرجت من القاعدة نفسها)
  if (docs.length)
    await model.collection.insertMany(
      docs.map((doc) => revive(model, doc)) as never[],
    );
  console.log(`✓ ${name}: restored ${docs.length}`);
}
await mongoose.disconnect();

// JSON يحوّل المعرّفات والتواريخ إلى نصوص: نعيدها إلى أنواعها حسب نموذج كل قسم
// (كل حقل Date أو ObjectId، مثل deletedAt في الكتب، لا _id والتواريخ الأساسية فقط).
// castObject يحذف القيم null والحقول غير المعروفة، لذلك ندمج نتيجته فوق الأصل فلا يضيع شيء
function revive(model: Model<any>, doc: unknown): unknown {
  const d = doc as Record<string, unknown>;
  return { ...d, ...model.castObject(d) };
}
