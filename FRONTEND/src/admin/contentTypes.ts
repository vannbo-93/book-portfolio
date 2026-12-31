/** @format */
import { FORMATS } from "../data/formats";
import type { UploadFolder } from "./uploads";
import type { ContentItem, Media } from "./types";

// وصف كل نوع محتوى: حقوله في النموذج، وكيف يظهر في القائمة.
// صفحة واحدة (ContentList) تبني نفسها من هذا الوصف لكل الأنواع.

export type Field =
  | {
      name: string;
      label: string;
      kind: "text" | "textarea";
      required?: boolean;
      hint?: string;
      placeholder?: string;
    }
  | {
      name: string;
      label: string;
      kind: "number";
      required?: boolean;
      hint?: string;
    }
  | { name: string; label: string; kind: "checkbox"; hint?: string }
  | {
      name: string;
      label: string;
      kind: "select";
      options: { value: string; label: string }[];
      defaultValue: string;
      hint?: string;
    }
  | {
      name: string;
      label: string;
      kind: "image";
      required?: boolean;
      hint?: string;
      // أقل عرض (بكسل) قبل تحذير "قد تبدو ضبابية"
      minWidth?: number;
    }
  | {
      name: string;
      label: string;
      kind: "images";
      max: number;
      hint?: string;
      minWidth?: number;
    };

export interface ContentType {
  title: string;
  note: string;
  folder: UploadFolder;
  fields: Field[];
  // سطر العنصر في القائمة
  summary: (item: ContentItem) => string;
  // صورته المصغرة في القائمة (إن وجدت)
  thumb?: (item: ContentItem) => Media | null | undefined;
}

const formatOptions = Object.entries(FORMATS).map(([value, f]) => ({
  value,
  label: `${f.label} (${f.w} × ${f.h} in)`,
}));

export const CONTENT_TYPES: Record<string, ContentType> = {
  covers: {
    title: "Exclusive covers",
    note: "The intro screen. Covers without a book also join the 3D book on the home page when no covers are chosen for it. If empty, the books' covers are used.",
    folder: "covers",
    fields: [
      {
        name: "image",
        label: "Cover image",
        kind: "image",
        required: true,
        minWidth: 1200,
      },
      { name: "title", label: "Title", kind: "text" },
      {
        name: "format",
        label: "Book format",
        kind: "select",
        options: formatOptions,
        defaultValue: "standard",
        hint: "For your records. The site shows the cover in the shape of its image.",
      },
      {
        name: "bookSlug",
        label: "Opens book (slug)",
        kind: "text",
        hint: "Optional: the book's link, e.g. mountains. Empty = opens the Works page.",
      },
    ],
    summary: (i) => String(i.title || "Untitled cover"),
    thumb: (i) => i.image as Media,
  },
  testimonials: {
    title: "Testimonials",
    note: "Only testimonials with the client's permission appear on the site. Never publish a testimonial without it.",
    folder: "testimonials",
    fields: [
      { name: "quote", label: "Quote", kind: "textarea", required: true },
      { name: "name", label: "Name", kind: "text", required: true },
      {
        name: "role",
        label: "Role",
        kind: "text",
        placeholder: "Author — Book title",
      },
      {
        name: "consent",
        label: "The client agreed to publish this testimonial",
        kind: "checkbox",
      },
    ],
    summary: (i) =>
      `${i.name}${i.consent ? "" : " — no permission yet (hidden)"}`,
  },
  faqs: {
    title: "FAQ",
    note: "Questions in the order they appear on the home page.",
    folder: "misc",
    fields: [
      { name: "question", label: "Question", kind: "text", required: true },
      {
        name: "tag",
        label: "Short tag",
        kind: "text",
        placeholder: "Timeline",
        hint: "One word shown beside the question.",
      },
      { name: "answer", label: "Answer", kind: "textarea", required: true },
    ],
    summary: (i) => String(i.question),
  },
  services: {
    title: "Services",
    note: "The services list on the home page. The titles are also the topics in the contact form.",
    folder: "services",
    // لا حقل tag ولا images: لم يعودا يظهران في أي مكان من الموقع (ما حُفظ منهما قبلًا يبقى في القاعدة ولا يضر)
    fields: [
      { name: "title", label: "Title", kind: "text", required: true },
      { name: "description", label: "Description", kind: "textarea" },
    ],
    summary: (i) => String(i.title),
  },
  stats: {
    title: "Numbers",
    note: "“The advantage” section. Use real numbers only.",
    folder: "misc",
    fields: [
      { name: "value", label: "Number", kind: "number", required: true },
      {
        name: "suffix",
        label: "After the number",
        kind: "text",
        placeholder: "+ or %",
      },
      {
        name: "label",
        label: "Label",
        kind: "text",
        required: true,
        placeholder: "Delivered works",
      },
    ],
    summary: (i) => `${i.value}${i.suffix ?? ""} ${i.label}`,
  },
  experience: {
    title: "Experience",
    note: "Not shown on the site at the moment: the new About page has no experience table.",
    folder: "misc",
    fields: [
      {
        name: "role",
        label: "Role",
        kind: "text",
        required: true,
        placeholder: "Book designer",
      },
      { name: "type", label: "Type", kind: "text", placeholder: "Freelance" },
      {
        name: "place",
        label: "Place",
        kind: "text",
        required: true,
        placeholder: "Studio name",
      },
      { name: "years", label: "Years", kind: "text", placeholder: "('22–'24)" },
    ],
    summary: (i) => `${i.role} — ${i.place} ${i.years ?? ""}`,
  },
};

// قيم فارغة لعنصر جديد
export const emptyValues = (type: ContentType): Record<string, unknown> =>
  Object.fromEntries(
    type.fields.map((f) => [
      f.name,
      f.kind === "checkbox"
        ? false
        : f.kind === "image"
          ? null
          : f.kind === "images"
            ? []
            : f.kind === "select"
              ? f.defaultValue
              : "",
    ]),
  );
