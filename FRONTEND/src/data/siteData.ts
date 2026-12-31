/** @format */
import { createContext, useContext } from "react";
import { api } from "../lib/api";
import { sized, videoPoster, videoSized } from "../lib/image";
import type { Book, Img } from "../types";
import type { FormatKey, LatestItem } from "./formats";
import type { Faq } from "./faq";
import type { Service } from "./services";
import type { Testimonial } from "./testimonials";
import type { Stat } from "./Advantage";
import type { ExperienceRow } from "./servicesPage";
import type { NavItem } from "./site";

// كل محتوى الموقع القادم من الخادم: يُحمَّل مرة واحدة عند فتح الموقع (SiteDataProvider)،
// وتقرؤه المكونات بـ useSiteData() بدل ملفات data الثابتة القديمة.

export interface Settings {
  email: string;
  location: string;
  responseTime: string;
  city: string;
  timezone: string;
  available: boolean;
  // النص تحت نقطة التوفر: حسب available
  availability: string;
  socials: NavItem[];
  // اسم حساب إنستغرام لزر الرسالة المباشرة تحت نموذج التواصل ("" = لا زر)
  instagram: string;
  // روابط الفيديوهات (فارغ = لا فيديو، يبقى المربع الأسود)
  videos: { reel?: Video; stackLeft?: Video; stackRight?: Video };
  // أغلفة الكتاب الدوّار المختارة من لوحة التحكم (فارغة = أغلفة الكتب)
  fanPages: { src: string; alt: string }[];
}

// فيديو جاهز للعرض: الرابط المضغوط + صورة أول لقطة
export interface Video {
  src: string;
  poster?: string;
}

export interface SiteData {
  books: Book[];
  // كل الأغلفة لشريط الأغلفة وشاشة الدخول وأول صفحة About
  covers: LatestItem[];
  faqs: Faq[];
  services: Service[];
  testimonials: Testimonial[];
  stats: Stat[];
  experience: ExperienceRow[];
  settings: Settings;
}

// ===== شكل البيانات كما يرسلها الخادم =====
interface ApiMedia {
  url: string;
  width: number;
  height: number;
  alt?: string;
}
interface ApiBook {
  slug: string;
  title: string;
  year: number;
  format?: FormatKey;
  description: string[];
  client: string;
  services: string;
  location: string;
  cover: ApiMedia | null;
  spreads: ApiMedia[];
  categories?: string[];
}
interface ApiContent {
  covers: {
    title: string;
    image: ApiMedia;
    bookSlug?: string;
  }[];
  testimonials: {
    quote: string;
    name: string;
    role: string;
    photo: ApiMedia | null;
  }[];
  faqs: Faq[];
  services: {
    title: string;
    tag: string;
    description: string;
    images: ApiMedia[];
  }[];
  stats: Stat[];
  experience: ExperienceRow[];
}
interface ApiSettings {
  email: string;
  location: string;
  responseTime: string;
  city: string;
  timezone: string;
  available: boolean;
  availableText: string;
  busyText: string;
  socials: { label: string; href: string }[];
  instagram?: string;
  videos: Record<"reel" | "stackLeft" | "stackRight", ApiMedia | null>;
  fanPages?: ApiMedia[];
}

// ===== التحويل إلى الشكل الذي تستعمله المكونات =====
// الهاتف لا يحتاج فيديو بدقة الحاسوب: فك ترميزه أثقل على المعالج (فيتقطع أثناء التمرير)
// وتنزيله أبطأ. مقاسان ثابتان فقط (لا مقاس لكل جهاز)، حتى يجهّز Cloudinary كل نسخة مرة واحدة
const isPhone = () => typeof window !== "undefined" && window.innerWidth < 768;

const toVideo = (m: ApiMedia | null, width: number): Video | undefined =>
  m
    ? { src: videoSized(m.url, width), poster: videoPoster(m.url, width) }
    : undefined;

const toImg = (m: ApiMedia, width: number): Img => ({
  src: sized(m.url, width),
  width: m.width,
  height: m.height,
  alt: m.alt ?? "",
});

const toBook = (b: ApiBook): Book | null =>
  // كتاب بلا غلاف لا يُعرض (الخادم يمنع نشره أصلًا، هذا احتياط)
  b.cover
    ? {
        slug: b.slug,
        title: b.title,
        year: b.year,
        format: b.format ?? "standard",
        description: b.description,
        client: b.client,
        services: b.services,
        location: b.location,
        cover: toImg(b.cover, 900),
        spreads: b.spreads.map((s) => toImg(s, 2000)),
        categories: b.categories ?? [],
      }
    : null;

// إن لم تُضف أغلفة حصرية بعد: أغلفة الكتب وصفحاتها المزدوجة
const coversFromBooks = (books: Book[]): LatestItem[] =>
  books.flatMap((book) => [
    {
      src: book.cover.src,
      title: book.title,
      href: `/books/${book.slug}`,
      width: book.cover.width,
      height: book.cover.height,
    },
    ...book.spreads.map((s, i) => ({
      src: s.src,
      title: `${book.title} · ${String(i + 1).padStart(2, "0")}`,
      href: `/books/${book.slug}`,
      width: s.width,
      height: s.height,
    })),
  ]);

export const loadSiteData = async (): Promise<SiteData> => {
  const [{ books: apiBooks }, content, { settings: s }] = await Promise.all([
    api<{ books: ApiBook[] }>("/api/books"),
    api<ApiContent>("/api/content"),
    api<{ settings: ApiSettings }>("/api/settings"),
  ]);

  const books = apiBooks.map(toBook).filter((b): b is Book => b !== null);
  // رابط الغلاف الحصري: صفحة الكتاب إن طابق bookSlug كتابًا منشورًا (بالـ slug أو بالعنوان)،
  // وإلا صفحة Works. هكذا لا يقود slug مكتوب خطأً أو كتاب في المسودة إلى صفحة 404
  const key = (v: string) => v.trim().toLowerCase();
  const coverHref = (bookSlug?: string) => {
    if (!bookSlug) return "/work";
    const book = books.find(
      (b) => key(b.slug) === key(bookSlug) || key(b.title) === key(bookSlug),
    );
    return book ? `/books/${book.slug}` : "/work";
  };
  const covers: LatestItem[] = content.covers.length
    ? content.covers.map((c) => ({
        src: sized(c.image.url, 900),
        title: c.title,
        href: coverHref(c.bookSlug),
        width: c.image.width,
        height: c.image.height,
      }))
    : coversFromBooks(books);

  return {
    books,
    covers,
    faqs: content.faqs,
    // الصور بالرابط الأصلي: كل مكون يطلب الحجم الذي يحتاجه (sized)
    services: content.services.map((sv) => ({
      ...sv,
      images: sv.images.map((m) => m.url),
    })),
    testimonials: content.testimonials.map((t) => ({
      quote: t.quote,
      name: t.name,
      role: t.role,
    })),
    stats: content.stats,
    experience: content.experience,
    settings: {
      email: s.email,
      location: s.location,
      responseTime: s.responseTime,
      city: s.city,
      timezone: s.timezone || "UTC",
      available: s.available,
      availability: s.available ? s.availableText : s.busyText,
      socials: s.socials,
      instagram: s.instagram ?? "",
      // المربع الكبير يملأ الشاشة: 1920px (الهاتف 1080). اللوحتان نصف الشاشة: 1080px (الهاتف 720)
      videos: {
        reel: toVideo(s.videos.reel, isPhone() ? 1080 : 1920),
        stackLeft: toVideo(s.videos.stackLeft, isPhone() ? 720 : 1080),
        stackRight: toVideo(s.videos.stackRight, isPhone() ? 720 : 1080),
      },
      fanPages: (s.fanPages ?? []).map((m) => ({
        src: sized(m.url, 900),
        alt: m.alt ?? "",
      })),
    },
  };
};

export const SiteDataContext = createContext<SiteData | null>(null);

// المحتوى داخل أي مكون: const { books, settings } = useSiteData()
export const useSiteData = () => {
  const data = useContext(SiteDataContext);
  if (!data)
    throw new Error("useSiteData must be used inside <SiteDataProvider>");
  return data;
};
