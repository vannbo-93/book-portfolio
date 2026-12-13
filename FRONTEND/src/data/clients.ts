/** @format */

// شعارات الشركات التي عمل معها المصمم (شريط الشعارات فوق قسم التواصل في الرئيسية).
// الملفات في public/logos: كلها 480×192 بخلفية شفافة ولون داكن واحد، والهوامش داخل الصورة،
// فتظهر بالحجم نفسه في الشريط. لإضافة شعار: ضع ملفه في public/logos وأضف سطرًا هنا.
// name: اسم الشركة كما يقرؤه قارئ الشاشة (alt)
export interface Client {
  name: string;
  file: string;
}

export const CLIENTS: Client[] = [
  { name: "Aafiyah", file: "aafiyah.png" },
  { name: "APX", file: "apx.png" },
  { name: "Arbor Therapy", file: "arbor-therapy.png" },
  { name: "Arrivos", file: "arrivos.png" },
  { name: "Being In-Between", file: "being-in-between.png" },
  { name: "Betrayal Shrink", file: "betrayal-shrink.png" },
  { name: "Beyond Driven", file: "beyond-driven.png" },
  { name: "Big Action Books", file: "big-action-books.png" },
  { name: "Cardiac Longevity Clinic", file: "cardiac-longevity-clinic.png" },
  {
    name: "Cascade Leadership Partners",
    file: "cascade-leadership-partners.png",
  },
  { name: "Chase Health", file: "chase-health.png" },
  { name: "Flourish", file: "flourish.png" },
  { name: "GEICO", file: "geico.png" },
  { name: "Gently Radiant Skin", file: "gently-radiant-skin.png" },
  {
    name: "Good Ground Literary Services",
    file: "good-ground-literary-services.png",
  },
  { name: "Growth Atlas — Melisa Liberman", file: "growth-atlas.png" },
  { name: "Human in the Room", file: "human-in-the-room.png" },
  { name: "Humans at Heart", file: "humans-at-heart.png" },
  { name: "HyperFocus", file: "hyperfocus.png" },
  { name: "I Got U", file: "i-got-u.png" },
  { name: "iDemandFitness", file: "idemandfitness.png" },
  { name: "Jornaly", file: "jornaly.png" },
  { name: "Leading in Real Life", file: "leading-in-real-life.png" },
  { name: "Luz Kyncl Psychotherapy", file: "luz-kyncl-psychotherapy.png" },
  { name: "Melisa Liberman Coaching", file: "melisa-liberman-coaching.png" },
  { name: "Njeul & Zenith", file: "njeul-and-zenith.png" },
  { name: "Nursing Made Simple", file: "nursing-made-simple.png" },
  { name: "Our Love", file: "our-love.png" },
  { name: "Parting Stone", file: "parting-stone.png" },
  { name: "Perry Mardon", file: "perry-mardon.png" },
  { name: "Quentin Hafner", file: "quentin-hafner.png" },
  { name: "R New York", file: "r-new-york.png" },
  { name: "Retire Ready", file: "retire-ready.png" },
  { name: "Rutter Journal", file: "rutter-journal.png" },
  { name: "SHOW UP", file: "show-up.png" },
  { name: "Soul Luxe Fam", file: "soul-luxe-fam.png" },
  { name: "SPARK", file: "spark.png" },
  { name: "Verity Learning Group", file: "verity-learning-group.png" },
  { name: "Viera Social Media", file: "viera-social-media.png" },
  { name: "Zorg voor Verzuim", file: "zorg-voor-verzuim.png" },
];
