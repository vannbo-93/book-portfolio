/** @format */
// MSW: ردود خادم وهمية لاختبارات المكونات. المكوّن يطلب من الخادم كما في الموقع الحقيقي،
// وMSW يعترض الطلب قبل أن يغادر الجهاز ويرد بهذه البيانات. لا شبكة ولا خادم حقيقي.
// كل البيانات هنا وهمية (example.com، صور res.cloudinary.com/demo).
import { http, HttpResponse } from "msw";
import { API_URL } from "../lib/api";

const media = (name: string) => ({
  url: `https://res.cloudinary.com/demo/image/upload/v1/test/${name}.jpg`,
  width: 1200,
  height: 1800,
  alt: `${name} image`,
});

export const fixtures = {
  books: [
    {
      slug: "blue-journal",
      title: "Blue Journal",
      year: 2025,
      format: "standard",
      description: ["A guided journal."],
      client: "Example Press",
      services: "Cover, interior",
      location: "Remote",
      cover: media("blue-journal"),
      spreads: [media("blue-journal-spread")],
      categories: ["journals"],
    },
    {
      // كتاب بلا غلاف: الموقع يجب أن يتجاهله
      slug: "no-cover",
      title: "No Cover",
      year: 2024,
      description: [],
      client: "",
      services: "",
      location: "",
      cover: null,
      spreads: [],
    },
  ],
  content: {
    covers: [],
    testimonials: [],
    faqs: [
      {
        question: "How long does a cover take?",
        tag: "Time",
        answer: "Two weeks.",
      },
    ],
    services: [
      {
        title: "Book cover",
        tag: "Cover",
        description: "Front, back and spine.",
        images: [],
      },
    ],
    stats: [],
    experience: [],
  },
  settings: {
    email: "hello@example.com",
    location: "Remote",
    responseTime: "24h",
    city: "Rabat",
    timezone: "Africa/Casablanca",
    available: true,
    availableText: "Available for new projects",
    busyText: "Booked until next month",
    socials: [],
    instagram: "",
    videos: { reel: null, stackLeft: null, stackRight: null },
    fanPages: [],
  },
};

// الحالة الطبيعية: الخادم يعمل ويرد بالبيانات أعلاه
export const handlers = [
  http.get(`${API_URL}/api/books`, () =>
    HttpResponse.json({ books: fixtures.books }),
  ),
  http.get(`${API_URL}/api/content`, () => HttpResponse.json(fixtures.content)),
  http.get(`${API_URL}/api/settings`, () =>
    HttpResponse.json({ settings: fixtures.settings }),
  ),
  http.post(`${API_URL}/api/contact`, () =>
    HttpResponse.json({ ok: true }, { status: 201 }),
  ),
];
