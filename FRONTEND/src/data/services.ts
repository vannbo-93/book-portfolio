/** @format */
// الخدمات: شكل الخدمة هنا، والخدمات نفسها تُضاف وتُعدّل من لوحة التحكم.
// tag: الكلمة الصغيرة أسفل يسار كل خدمة

export interface Service {
  title: string;
  tag: string;
  description: string;
  // 4 صور: الثالثة تظهر أعرض من الباقي
  images: string[];
}

// القائمة نفسها تأتي من الخادم (لوحة التحكم): useSiteData().services

// قسم "ماذا أفعل"
export const WHAT_I_DO =
  "I design books that feel as considered on the inside as they look on the outside. From the cover to the smallest line of type, I shape how readers move through a book.";
