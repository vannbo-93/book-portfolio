/** @format */

// تحويل العنوان إلى slug صالح للرابط: "The Silent Sea!" → "the-silent-sea"
// الأحرف غير اللاتينية (مثل العربية) تُحذف، فإن بقي الناتج فارغًا يجب كتابة slug يدويًا
const LIGATURES: Record<string, string> = { œ: "oe", æ: "ae", ß: "ss" };

export const slugify = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // é → e (علامات التشكيل اللاتينية بعد NFKD)
    .toLowerCase()
    // حروف لا يفككها NFKD فكانت تُحذف: "Œuvre" → "uvre". نفس السطر في FRONTEND/src/admin/slug.ts
    .replace(/[œæß]/g, (c) => LIGATURES[c])
    .replace(/[^a-z0-9]+/g, "-")
    // الشرطة الأولى تُحذف قبل القص، والأخيرة بعده: وإلا قد ينتهي الـ slug الطويل بشرطة فيصير غير صالح.
    // النتيجة مطابقة للسلوك القديم تمامًا، ما عدا حذف تلك الشرطة الأخيرة
    .replace(/^-+/, "")
    .slice(0, 80)
    .replace(/-+$/, "");

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
