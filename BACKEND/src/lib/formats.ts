// مقاسات الكتب: نفس المفاتيح في الواجهة (FRONTEND/src/data/formats.ts).
// مقاس الغلاف يحدد شكله في الموقع (جيب طويل، مربع، أفقي عريض...)
export const BOOK_FORMATS = [
  "pocket",
  "novel",
  "standard",
  "a5",
  "workbook",
  "square",
  "landscape",
] as const;
