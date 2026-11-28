import { scheduleSiteRebuild } from "../services/siteRebuild.js";
import type { RequestHandler } from "express";
import { z } from "zod";
import { Settings } from "../models/Settings.js";
import { mediaInput } from "../lib/mediaInput.js";
import { deleteRemovedMedia } from "../services/media.js";

// المستند الوحيد للإعدادات: يُنشأ بالقيم الافتراضية أول مرة يُطلب فيها
const getSettings = async () =>
  (await Settings.findOne()) ?? (await Settings.create({}));

// المنطقة الزمنية يجب أن يعرفها المتصفح، وإلا تتعطل الساعة في الناف بار
const isTimezone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const video = mediaInput("video").nullable();

// اسم حساب إنستغرام: يقبل "name" أو "@name" أو رابط الحساب كاملًا، ويحفظ الاسم فقط
const instagramHandle = z
  .string()
  .trim()
  .transform((v) =>
    v
      // الرابط بكل أشكاله: مع https:// أو بدونه، مع www. أو m. أو بدونهما
      .replace(/^(https?:\/\/)?((www|m)\.)?instagram\.com\//i, "")
      .replace(/^@/, "")
      .replace(/[/?#].*$/, ""),
  )
  // "instagram.com" وحده (رابط ناقص) ليس اسم مستخدم
  .refine(
    (v) => !/^(www\.)?instagram\.com$/i.test(v),
    "Instagram: enter the username only, e.g. ussain_isawi",
  )
  .refine(
    (v) => /^[A-Za-z0-9._]{0,30}$/.test(v),
    "Instagram username: letters, numbers, . and _ only",
  );

// كل الحقول اختيارية: يُرسل ما تغيّر فقط
const updateSchema = z
  .object({
    email: z.union([z.email(), z.literal("")]),
    location: z.string().trim().max(150),
    responseTime: z.string().trim().max(100),
    city: z.string().trim().max(100),
    timezone: z
      .string()
      .trim()
      .refine(isTimezone, "Unknown timezone (example: Africa/Casablanca)"),
    available: z.boolean(),
    availableText: z.string().trim().max(100),
    busyText: z.string().trim().max(100),
    socials: z
      .array(
        z.object({ label: z.string().trim().min(1).max(40), href: z.url() }),
      )
      .max(12),
    instagram: instagramHandle,
    videos: z
      .object({ reel: video, stackLeft: video, stackRight: video })
      .partial(),
    fanPages: z
      .array(mediaInput("image"))
      .max(12, "The 3D book takes 12 covers at most"),
  })
  .partial()
  .strict();

const toPublic = (s: Awaited<ReturnType<typeof getSettings>>) => {
  const { _id, __v, createdAt, updatedAt, ...rest } = s.toObject();
  return rest;
};

// GET /api/settings (للزوار) و GET /api/admin/settings
export const getPublic: RequestHandler = async (_req, res) => {
  res.json({ settings: toPublic(await getSettings()) });
};

// PATCH /api/admin/settings
export const update: RequestHandler = async (req, res) => {
  const { videos, ...data } = updateSchema.parse(req.body);
  const settings = await getSettings();
  const before = settings.toObject();
  settings.set(data);
  // الفيديوهات: يُغيَّر المرسل منها فقط
  for (const [key, value] of Object.entries(videos ?? {}))
    settings.set(`videos.${key}`, value);
  await settings.save();
  await deleteRemovedMedia(before, settings.toObject());
  // أغلفة الكتاب الدوّار تغيّرت: الصفحة الرئيسية الثابتة تحمّل أول غلافين مسبقًا (prerender.mjs)، فنعيد بناءها
  if (data.fanPages !== undefined) scheduleSiteRebuild();
  res.json({ settings: toPublic(settings) });
};
