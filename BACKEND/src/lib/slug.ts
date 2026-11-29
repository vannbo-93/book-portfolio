/** @format */

// تحويل العنوان إلى slug صالح للرابط: "The Silent Sea!" → "the-silent-sea"
// الأحرف غير اللاتينية (مثل العربية) تُحذف، فإن بقي الناتج فارغًا يجب كتابة slug يدويًا
export const slugify = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // é → e (علامات التشكيل اللاتينية بعد NFKD)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    // الشرطة الأولى تُحذف قبل القص، والأخيرة بعده: وإلا قد ينتهي الـ slug الطويل بشرطة فيصير غير صالح.
    // النتيجة مطابقة للسلوك القديم تمامًا، ما عدا حذف تلك الشرطة الأخيرة
    .replace(/^-+/, "")
    .slice(0, 80)
    .replace(/-+$/, "");

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
