import type { RequestHandler } from "express";
import { z } from "zod";
import { Book, BOOK_STATUSES } from "../models/Book.js";
import { AppError } from "../middleware/error.js";
import { SLUG_PATTERN, slugify } from "../lib/slug.js";
import { BOOK_FORMATS } from "../lib/formats.js";
import { deleteMediaMany, isOwnMedia } from "../services/media.js";
import { scheduleSiteRebuild } from "../services/siteRebuild.js";

// ===== فحص البيانات المرسلة من لوحة التحكم =====

// صورة: يجب أن تكون مرفوعة عبر /api/uploads (داخل مجلد الموقع على Cloudinary)
const imageInput = z.object({
  url: z.url(),
  publicId: z
    .string()
    .min(1)
    .refine(isOwnMedia, "Image must be uploaded through /api/uploads"),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string().trim().max(300).default(""),
});

const bookFields = {
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(SLUG_PATTERN, "Slug: lowercase letters, numbers and dashes only"),
  title: z.string().trim().min(1, "Title is required").max(200),
  year: z.number().int().min(1900).max(2100),
  format: z.enum(BOOK_FORMATS),
  // فقرة واحدة (نص) أو عدة فقرات (مصفوفة): تُحفظ دائمًا كمصفوفة، والفقرات الفارغة تُحذف
  description: z
    .union([z.string(), z.array(z.string())])
    .transform((v) =>
      (Array.isArray(v) ? v : v.split(/\n\s*\n/))
        .map((p) => p.trim())
        .filter(Boolean),
    ),
  client: z.string().trim().max(200),
  services: z.string().trim().max(200),
  location: z.string().trim().max(200),
  cover: imageInput.nullable(),
  spreads: z.array(imageInput).max(60),
  status: z.enum(BOOK_STATUSES),
  // مفاتيح التصنيفات (حروف صغيرة وشرطات). القائمة نفسها في الواجهة، فإضافة تصنيف لا تحتاج تعديل الخادم
  categories: z
    .array(
      z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9-]{1,40}$/, "Invalid category"),
    )
    .max(6)
    .transform((v) => [...new Set(v)]),
};

const createSchema = z.object({
  ...bookFields,
  slug: bookFields.slug.optional(),
  format: bookFields.format.default("standard"),
  description: bookFields.description.default([]),
  client: bookFields.client.default(""),
  services: bookFields.services.default(""),
  location: bookFields.location.default(""),
  cover: bookFields.cover.default(null),
  spreads: bookFields.spreads.default([]),
  status: bookFields.status.default("draft"),
  categories: bookFields.categories.default([]),
});

// التعديل: كل الحقول اختيارية (يُرسل ما تغيّر فقط)
const updateSchema = z.object(bookFields).partial();

const orderSchema = z.object({
  ids: z.array(z.string().regex(/^[a-f\d]{24}$/i, "Invalid id")).min(1),
});

// الكتاب المنشور يحتاج غلافًا: الزائر لا يجب أن يرى كتابًا بلا صورة
const assertPublishable = (book: { status: string; cover?: unknown }) => {
  if (book.status === "published" && !book.cover)
    throw new AppError(400, "A published book needs a cover image");
};

// كل صور الكتاب (لمعرفة ما حُذف منها)
const imageIds = (book: {
  cover?: { publicId: string } | null;
  spreads?: { publicId: string }[];
}) => [
  ...(book.cover ? [book.cover.publicId] : []),
  ...(book.spreads ?? []).map((s) => s.publicId),
];

// ليس في السلة. { deletedAt: null } يطابق أيضًا الكتب القديمة التي لا تملك هذا الحقل أصلًا
const NOT_TRASHED = { deletedAt: null };

// ===== للزوار =====

// GET /api/books: الكتب المنشورة بالترتيب
export const listPublished: RequestHandler = async (_req, res) => {
  const books = await Book.find({ status: "published", ...NOT_TRASHED })
    .sort({ order: 1, year: -1 })
    .select("-status -__v")
    .lean();
  res.json({ books });
};

// GET /api/books/:slug: كتاب منشور واحد (المسودة = غير موجود)
export const getPublished: RequestHandler = async (req, res) => {
  const book = await Book.findOne({
    slug: req.params.slug,
    status: "published",
    ...NOT_TRASHED,
  })
    .select("-status -__v")
    .lean();
  if (!book) throw new AppError(404, "Book not found");
  res.json({ book });
};

// ===== للأدمن =====

// GET /api/admin/books: كل الكتب مع المسودات (بلا كتب السلة)
export const listAll: RequestHandler = async (_req, res) => {
  const books = await Book.find(NOT_TRASHED)
    .sort({ order: 1, year: -1 })
    .lean();
  res.json({ books });
};

// GET /api/admin/books/trash: كتب السلة، الأحدث حذفًا أولًا
export const listTrash: RequestHandler = async (_req, res) => {
  const books = await Book.find({ deletedAt: { $ne: null } })
    .sort({ deletedAt: -1 })
    .lean();
  res.json({ books });
};

// GET /api/admin/books/:id
export const getOne: RequestHandler = async (req, res) => {
  const book = await Book.findById(req.params.id).lean();
  if (!book) throw new AppError(404, "Book not found");
  res.json({ book });
};

// POST /api/admin/books
export const create: RequestHandler = async (req, res) => {
  const data = createSchema.parse(req.body);
  const slug = data.slug ?? slugify(data.title);
  if (!slug)
    throw new AppError(
      400,
      "Could not build a slug from the title, please provide one",
    );
  assertPublishable(data);
  // الكتاب الجديد يظهر في آخر القائمة
  const last = await Book.findOne().sort({ order: -1 }).select("order").lean();
  const book = await Book.create({
    ...data,
    slug,
    order: (last?.order ?? -1) + 1,
  });
  scheduleSiteRebuild();
  res.status(201).json({ book });
};

// PATCH /api/admin/books/:id
export const update: RequestHandler = async (req, res) => {
  const data = updateSchema.parse(req.body);
  const book = await Book.findById(req.params.id);
  if (!book) throw new AppError(404, "Book not found");
  if (book.deletedAt)
    throw new AppError(400, "This book is in the trash. Restore it first");

  const before = imageIds(book);
  book.set(data);
  assertPublishable(book);
  await book.save();

  // الصور التي أُزيلت من الكتاب تُحذف من Cloudinary (بعد نجاح الحفظ فقط)
  const after = new Set(imageIds(book));
  await deleteMediaMany(before.filter((id) => !after.has(id)));
  scheduleSiteRebuild();
  res.json({ book });
};

// DELETE /api/admin/books/:id: ينقل الكتاب إلى السلة (يختفي من الموقع فورًا، وصوره تبقى)
export const remove: RequestHandler = async (req, res) => {
  const book = await Book.findOneAndUpdate(
    { _id: req.params.id, ...NOT_TRASHED },
    { deletedAt: new Date() },
    { returnDocument: "after" },
  ).lean();
  if (!book) throw new AppError(404, "Book not found");
  scheduleSiteRebuild();
  res.json({ book });
};

// POST /api/admin/books/:id/restore: يعيد الكتاب من السلة بحالته السابقة (منشور أو مسودة)، في آخر القائمة
export const restore: RequestHandler = async (req, res) => {
  const last = await Book.findOne(NOT_TRASHED)
    .sort({ order: -1 })
    .select("order")
    .lean();
  const book = await Book.findOneAndUpdate(
    { _id: req.params.id, deletedAt: { $ne: null } },
    { deletedAt: null, order: (last?.order ?? -1) + 1 },
    { returnDocument: "after" },
  ).lean();
  if (!book) throw new AppError(404, "Book not found in the trash");
  scheduleSiteRebuild();
  res.json({ book });
};

// DELETE /api/admin/books/:id/permanent: حذف نهائي من السلة، مع كل صوره من Cloudinary (لا رجعة فيه)
export const removeForever: RequestHandler = async (req, res) => {
  const book = await Book.findOneAndDelete({
    _id: req.params.id,
    deletedAt: { $ne: null },
  });
  if (!book)
    throw new AppError(
      404,
      "Book not found in the trash (move it to the trash first)",
    );
  await deleteMediaMany(imageIds(book));
  scheduleSiteRebuild();
  res.status(204).end();
};

// PUT /api/admin/books/order   { ids: [id1, id2, ...] }: الترتيب الجديد كما سُحب في لوحة التحكم
export const reorder: RequestHandler = async (req, res) => {
  const { ids } = orderSchema.parse(req.body);
  if (new Set(ids).size !== ids.length)
    throw new AppError(400, "Duplicate ids");
  const result = await Book.bulkWrite(
    ids.map((id, order) => ({
      updateOne: { filter: { _id: id }, update: { order } },
    })),
  );
  if (result.matchedCount !== ids.length)
    throw new AppError(400, "Some books were not found");
  res.json({ ok: true });
};
