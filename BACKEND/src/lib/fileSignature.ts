/** @format */

// هل محتوى الملف يطابق نوعه المعلن؟
// المتصفح يرسل النوع (mimetype) حسب امتداد الملف، ويمكن تغييره بسهولة: ملف نصي باسم photo.jpg
// يصل كـ image/jpeg. لذلك نقرأ البايتات الأولى من الملف نفسه (التوقيع) ونتأكد أنها توقيع النوع المعلن.
// بلا مكتبة إضافية: الأنواع المسموحة قليلة وتوقيعاتها ثابتة ومعروفة.

const ascii = (buf: Buffer, start: number, end: number) =>
  buf.length >= end ? buf.toString("latin1", start, end) : "";

const startsWith = (buf: Buffer, bytes: number[]) =>
  buf.length >= bytes.length && bytes.every((b, i) => buf[i] === b);

// صندوق ftyp في ملفات ISO (MP4، MOV، AVIF): الحجم (4 بايت) ثم "ftyp" ثم العلامة الرئيسية والعلامات المتوافقة
const ftypBrands = (buf: Buffer): string[] => {
  // صندوق كامل على الأقل: الحجم + "ftyp" + علامة رئيسية (12 بايت)
  if (buf.length < 12 || ascii(buf, 4, 8) !== "ftyp") return [];
  const size = Math.min(buf.readUInt32BE(0), buf.length, 256);
  const brands = [ascii(buf, 8, 12)];
  for (let i = 16; i + 4 <= size; i += 4) brands.push(ascii(buf, i, i + 4));
  return brands;
};

const isAvif = (buf: Buffer) =>
  ftypBrands(buf).some((b) => b === "avif" || b === "avis");

// صناديق تبدأ بها ملفات MOV القديمة (قبل أن تُضاف ftyp إلى QuickTime)
const QUICKTIME_ATOMS = ["moov", "mdat", "wide", "free", "skip", "pnot"];

const CHECKS: Record<string, (buf: Buffer) => boolean> = {
  "image/jpeg": (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  "image/png": (b) =>
    startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  "image/webp": (b) => ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP",
  "image/avif": isAvif,
  // MP4: أي ملف ISO (صندوق ftyp)، إلا صور AVIF
  "video/mp4": (b) => ftypBrands(b).length > 0 && !isAvif(b),
  "video/quicktime": (b) =>
    (ftypBrands(b).length > 0 && !isAvif(b)) ||
    QUICKTIME_ATOMS.includes(ascii(b, 4, 8)),
  // WebM: حاوية EBML (نفس توقيع MKV)
  "video/webm": (b) => startsWith(b, [0x1a, 0x45, 0xdf, 0xa3]),
};

export const matchesDeclaredType = (buf: Buffer, mimetype: string) =>
  CHECKS[mimetype]?.(buf) ?? false;
