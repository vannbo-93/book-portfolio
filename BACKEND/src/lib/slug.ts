/** @format */

// تحويل العنوان إلى slug صالح للرابط: "The Silent Sea!" → "the-silent-sea"
// الأحرف غير اللاتينية (مثل العربية) تُحذف، فإن بقي الناتج فارغًا يجب كتابة slug يدويًا
export const slugify = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // é → e
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    // القص قبل حذف الشرطات الطرفية: وإلا قد ينتهي الـ slug الطويل بشرطة فيصير غير صالح
    .slice(0, 80)
    .replace(/^-+|-+$/g, "");

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
