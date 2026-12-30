/** @format */
// نصوص صفحة ABOUT (/about) وصورها وروابطها.
// الصور في public/images/about/ (تُقدَّم كما هي، بلا Cloudinary). الروابط إلى الكتب بالـ slug الحالي لكل كتاب:
// إن تغيّر slug كتاب في لوحة التحكم، غيّره هنا أيضًا.

export const ABOUT_HERO = {
  eyebrow: ["About", "Independent editorial designer"],
  title: "I’m Ussain Isawi.",
  text: "I design covers and interiors for nonfiction books, guided journals, planners and workbooks. I’m based in Morocco and work directly with authors and publishers worldwide.",
  workLink: "[ View selected work ↓ ]",
  scrollLink: "[ Scroll down ]",
  photo: {
    src: "/images/about/ussain-portrait.webp",
    alt: "Ussain Isawi in a black sweater and cap",
    width: 1440,
    height: 1801,
  },
};

export const ABOUT_APPROACH = {
  label: "My approach",
  project: ["Rutter Journal", "2026"],
  // كل عنصر سطر في العنوان
  title: ["What belongs on", "the same spread?"],
  paragraphs: [
    "When I’m designing a journal, I like to imagine someone sitting down with a pen. What will they need to see while they’re writing?",
    "For Rutter Journal, I put the week’s three priorities and schedule on the left, with space for daily notes on the right. By Friday, you can still see what you set out to do on Monday without turning a page.",
  ],
  href: "/books/r-u-t-t-e-r-j-o-u-r-n-a-l-cover",
  caption: ["Rutter Journal", "pp. 16–17"],
  linkLabel: "[ View project ↗ ]",
  cover: {
    src: "/images/about/rutter-journal-cover.webp",
    alt: "Rutter Journal navy cover",
    width: 660,
    height: 935,
  },
  spread: {
    src: "/images/about/rutter-journal-spread.jpg",
    alt: "Weekly priorities and appointments on the left, daily notes and mood checks on the right",
    width: 1280,
    height: 816,
  },
};

export const ABOUT_WORK = {
  label: "Selected work",
  allLabel: "[ View all works ↗ ]",
  items: [
    {
      title: "Human in the Room",
      type: "Nonfiction",
      href: "/books/human",
      src: "/images/about/human-in-the-room.webp",
      alt: "Human in the Room cover",
      width: 660,
      height: 990,
      bg: "#eeedeb",
    },
    {
      title: "Our Love, Through Your Eyes",
      type: "Couples journal",
      href: "/books/our-love-volume-b-hardcover-mockup",
      src: "/images/about/our-love-through-your-eyes.webp",
      alt: "Our Love, Through Your Eyes, Volume B cover",
      width: 660,
      height: 880,
      bg: "#eae5df",
    },
    {
      title: "Sex Educated",
      type: "Workbook",
      href: "/books/sex",
      src: "/images/about/sex-educated.webp",
      alt: "Sex Educated Workbook cover",
      width: 660,
      height: 852,
      bg: "#e7e8ea",
    },
  ],
};

export const ABOUT_PROCESS = {
  label: "Working with me",
  title: ["Send me a few", "pages to start."],
  paragraphs: [
    "A chapter, a week of prompts or one complete exercise is enough for me to get a feel for your project. Tell me who it’s for and how you plan to publish it.",
    "I’ll design a few sample spreads first so you can see how your words fit on the page. Once we agree on the direction, I’ll lay out the full book and prepare the files for print or digital release.",
    "I’ve worked with Amazon KDP since 2019. If you’re using a different printer, send me their specs and I’ll work from those.",
  ],
  linkLabel: "[ Tell me about your project ↗ ]",
  href: "/contact",
};
