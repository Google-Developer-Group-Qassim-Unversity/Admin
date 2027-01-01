// Sample magazine issues for the /magazines UI preview.

const COLOURS = ["#4285f4", "#34a853", "#fbbc04", "#ea4335"];
const page = (n) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 226"><rect width="160" height="226" fill="white"/><rect width="160" height="90" fill="${COLOURS[n % 4]}"/><text x="80" y="165" font-size="44" text-anchor="middle">${n}</text></svg>`,
  )}`;
const PAGES = Array.from({ length: 18 }, (_, i) => page(i + 1));

const file = (id, ready = PAGES.length) => ({
  id,
  file_name: "december-2026.pdf",
  status: ready === PAGES.length ? "ready" : "processing",
  page_count: PAGES.length,
  pages_ready: ready,
  page_width: 1600,
  page_height: 2260,
  direction: "ltr",
  pdf_url: "https://cdn.example.com/magazine.pdf",
  page_images: PAGES.slice(0, ready),
  thumbnails: PAGES.slice(0, ready),
});

const MAGAZINES = [
  {
    id: "0199a100-0000-7000-8000-000000000007",
    slug: "gdg-volume-7-draft",
    title: "مجلة قوقل لشهر ديسمبر 2026",
    description: "مسودة العدد السابع: تغطية هاكاثون الجامعة والذكاء الاصطناعي.",
    pdf_url: "https://cdn.example.com/magazine.pdf",
    cover_image: PAGES[0],
    file: file("0199a200-0000-7000-8000-000000000001"),
    cover_page: 1,
    publish_date: "2026-12-25",
    pages: 18,
    is_hidden: true,
    created_by: 1,
    created_at: "2026-12-20T10:00:00",
    updated_at: "2026-12-22T15:30:00",
  },
  {
    id: "0199a100-0000-7000-8000-000000000006",
    slug: "gdg-volume-6",
    title: "مجلة قوقل لشهر سبتمبر 2026",
    description: "العودة للدراسة وأبرز فعاليات بداية الفصل.",
    pdf_url: "https://cdn.example.com/magazine.pdf",
    cover_image: "/magazine/picV6.jpg",
    file: file("0199a200-0000-7000-8000-000000000002"),
    cover_page: null,
    publish_date: "2026-10-10",
    pages: 18,
    is_hidden: false,
    created_by: 1,
    created_at: "2026-10-10T10:00:00",
    updated_at: "2026-10-10T10:00:00",
  },
  {
    id: "0199a100-0000-7000-8000-000000000003",
    slug: "gdg-volume-3",
    title: "مجلة قوقل لشهر مارس 2026",
    description: "",
    pdf_url: "https://cdn.example.com/magazine.pdf",
    cover_image: "/magazine/picV3.png",
    file: file("0199a200-0000-7000-8000-000000000003"),
    cover_page: null,
    publish_date: "2026-03-24",
    pages: 18,
    is_hidden: false,
    created_by: null,
    created_at: "2026-03-24T10:00:00",
    updated_at: "2026-03-24T10:00:00",
  },
  {
    id: "0199a100-0000-7000-8000-000000000002",
    slug: "gdg-volume-2",
    title: "GDG Qassim Issue 2",
    description: "Community highlights, Flutter workshops, and member projects.",
    pdf_url: "https://cdn.example.com/magazine.pdf",
    cover_image: "/magazine/picV2.jpg",
    file: file("0199a200-0000-7000-8000-000000000004"),
    cover_page: null,
    publish_date: "2025-11-06",
    pages: 18,
    is_hidden: false,
    created_by: null,
    created_at: "2025-11-06T10:00:00",
    updated_at: "2025-11-06T10:00:00",
  },
];

// Each poll finds six more pages done, so a preview shows the pages arriving.
let ready = 0;
export const reset = () => {
  ready = 0;
};

export default [
  { path: /^\/magazines$/, body: MAGAZINES },
  { method: "POST", path: /^\/magazines\/files$/, status: 202, body: () => file("new", 0) },
  { path: /^\/magazines\/files\/new$/, body: () => file("new", (ready = Math.min(PAGES.length, ready + 6))) },
];
