/** @format */

// صف خبرة (من لوحة التحكم: useSiteData().experience).
// كان يُعرض في صفحة ABOUT القديمة؛ بقي النوع لأن البيانات ما زالت تُحمَّل وتُدار من لوحة التحكم
export interface ExperienceRow {
  role: string;
  type: string;
  place: string;
  years: string;
}
