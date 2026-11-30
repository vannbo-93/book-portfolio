/** @format */

// رابط الكتاب (slug) أثناء الكتابة: يُحوَّل مباشرة إلى الشكل المقبول، فلا تظهر رسالة الخطأ.
// "The Tiny Guide" → "the-tiny-guide" · "Résumé" → "resume" · المسافة والرموز → "-"
// (الشرطة الأخيرة تبقى أثناء الكتابة حتى يمكن كتابة الكلمة التالية، وتُحذف عند الحفظ: slugFinal)
const LIGATURES: Record<string, string> = { œ: "oe", æ: "ae", ß: "ss" };

export const slugTyping = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    // حروف لا يفككها NFKD فكانت تُحذف: "Œuvre" → "uvre". نفس السطر في BACKEND/src/lib/slug.ts
    .replace(/[œæß]/g, (c) => LIGATURES[c])
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 80);

export const slugFinal = (text: string) => slugTyping(text).replace(/-+$/, "");
