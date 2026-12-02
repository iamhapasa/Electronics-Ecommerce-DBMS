import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { loadLocalCatalog } from "./localCatalog";

const API = "http://localhost:5000";
const STORE_NAME = "VoltStore";
const PER_PAGE = 9;

const navItems = [
  ["Home", "home"],
  ["Products", "products"],
  ["Categories", "categories"],
  ["Deals", "deals"],
  ["Contact", "contact"],
] as const;

type Product = {
  product_id: number;
  name: string;
  category: string;
  price: string | number;
  stock?: number | null;
  image_url?: string | null;
  brand?: string | null;
  cpu?: string | null;
  ram?: string | null;
  storage?: string | null;
  gpu?: string | null;
  screen?: string | null;
  confidence?: number;
  lift?: number;
};

type CategorySummary = { category: string; count: number };
type CartItem = Product & { qty: number };
type CheckoutForm = { name: string; mobile: string; email: string; country_code: string; address: string; pincode: string };
type Review = {
  review_id: number;
  product_id: number;
  order_id: number;
  reviewer_name?: string | null;
  rating: number;
  review_text: string;
  created_at?: string;
};
type ReviewForm = {
  order_id: string;
  reviewer_name: string;
  rating: number;
  review_text: string;
};
type OrderLookup = {
  order_id: number;
  date?: string;
  created_at?: string;
  status: string;
  coupon_code?: string | null;
  discount_percent?: string | number | null;
  discount_amount?: string | number | null;
  tax_percent?: string | number | null;
  tax_amount?: string | number | null;
  customer_name?: string | null;
  customer_mobile?: string | null;
  customer_email?: string | null;
  customer_address?: string | null;
  customer_pincode?: string | null;
  total_amount: string | number;
  items: Array<{
    item_id: number;
    product_id: number;
    quantity: number;
    name: string;
    category: string;
    price: string | number;
    image_url?: string | null;
    brand?: string | null;
    cpu?: string | null;
    ram?: string | null;
    storage?: string | null;
    gpu?: string | null;
    screen?: string | null;
  }>;
};
type OrderTrackForm = {
  order_id: string;
  name: string;
  mobile: string;
};
type CheckoutSuccess = {
  order_id: number;
  address: string;
  coupon_code?: string;
  discount_percent?: number;
  tax_percent?: number;
  tax_amount?: number;
  country_code?: string;
};
type UserAccount = {
  user_id: number;
  first_name: string;
  last_name: string;
  email?: string | null;
  country_code?: string | null;
  phone_number?: string | null;
  created_at?: string;
};
type AuthForm = {
  first_name: string;
  last_name: string;
  email: string;
  country_code: string;
  phone_number: string;
  password: string;
};
type LoginForm = {
  mode: "email" | "phone";
  email: string;
  country_code: string;
  phone_number: string;
  password: string;
};
type AdminDashboard = {
  orders: Array<{
    order_id: number;
    date?: string;
    created_at?: string;
    total_amount: string | number;
    status: string;
    customer_name?: string | null;
    customer_mobile?: string | null;
    customer_email?: string | null;
    customer_address?: string | null;
    customer_pincode?: string | null;
    item_count: number;
  }>;
  inventory: Array<{
    product_id: number;
    name: string;
    category: string;
    price: string | number;
    stock: number;
    image_url?: string | null;
    created_at?: string;
  }>;
  analytics: {
    period: string;
    period_label?: string;
    sales_summary: {
      total_units_sold: number;
      total_revenue: string | number;
      total_orders: number;
    };
    previous_summary?: {
      total_units_sold: number;
      total_revenue: string | number;
      total_orders: number;
    };
    growth?: {
      units_pct: number | null;
      revenue_pct: number | null;
    };
    category_sales: Array<{
      category: string;
      units_sold: number;
      revenue: string | number;
    }>;
    top_products: Array<{
      product_id: number;
      name: string;
      category: string;
      units_sold: number;
      revenue: string | number;
    }>;
    apriori_rules: Array<{
      product_name: string;
      recommended_name: string;
      confidence: number;
      lift: number;
      support: number;
    }>;
    stock_health: {
      out_of_stock: number;
      low_stock: number;
      healthy_stock: number;
    };
    time_series: Array<{
      label: string;
      sort_key?: string | number;
      units_sold: number;
      revenue: string | number;
    }>;
  };
};
type UserOrdersResponse = {
  user: UserAccount;
  orders: OrderLookup[];
};

const countryCodes = [
  { label: "India (+91)", value: "+91" },
  { label: "United States (+1)", value: "+1" },
  { label: "United Kingdom (+44)", value: "+44" },
  { label: "Canada (+1)", value: "+1" },
  { label: "Australia (+61)", value: "+61" },
];

const fallback: Record<string, string[]> = {
  Laptop: [
    "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1517336714739-489689fd1ca8?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1593642702744-d377ab507dc8?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?auto=format&fit=crop&w=900&q=80",
  ],
  "Keyboard / Mouse": [
    "https://images.unsplash.com/photo-1541140532154-b024d705b90a?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1511467687858-23d96c32e4ae?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=900&q=80",
  ],
  Keyboard: [
    "https://images.unsplash.com/photo-1541140532154-b024d705b90a?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1511467687858-23d96c32e4ae?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=900&q=80",
  ],
  Mouse: [
    "https://images.unsplash.com/photo-1541140532154-b024d705b90a?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1511467687858-23d96c32e4ae?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?auto=format&fit=crop&w=900&q=80",
  ],
  Monitor: [
    "https://images.unsplash.com/photo-1527443224154-c4a573d5f5ec?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1522199710521-72d69614c702?auto=format&fit=crop&w=900&q=80",
  ],
  Headphones: [
    "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1487215078519-e21cc028cb29?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=900&q=80",
  ],
  Speaker: [
    "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1564424224827-cd24b8915874?auto=format&fit=crop&w=900&q=80",
  ],
  Phone: [
    "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1510557880182-3ddaf8d5ac1b?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=900&q=80",
  ],
  Camera: [
    "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1512790182412-b19e6d62bc39?auto=format&fit=crop&w=900&q=80",
  ],
  "Media Player": [
    "https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1516280440614-37939bbacd81?auto=format&fit=crop&w=900&q=80",
  ],
  "Printer Accessory": [
    "https://images.unsplash.com/photo-1587825140708-dfaf72ae4b04?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1612815154858-60aa4c59eaa6?auto=format&fit=crop&w=900&q=80",
  ],
  Electronics: [
    "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=900&q=80",
    "https://images.unsplash.com/photo-1588508065123-287b28e013da?auto=format&fit=crop&w=900&q=80",
  ],
};

const categoryText: Record<string, string> = {
  Laptop: "Powerful machines for creators, coders, and everyday work.",
  "Keyboard / Mouse": "Precision accessories built for work, study, gaming, and smoother control.",
  Keyboard: "Precision accessories built for work, study, gaming, and smoother control.",
  Mouse: "Precision accessories built for work, study, gaming, and smoother control.",
  Monitor: "Crystal-clear displays designed for immersion and productivity.",
  Headphones: "Focused sound built for long listening and deep work.",
  Speaker: "Room-filling audio with clean, modern design.",
  Phone: "Pocket-ready devices for modern communication and speed.",
  Camera: "Capture sharp detail with dependable creative hardware.",
  "Media Player": "Portable music and media devices for on-the-go listening.",
  "Printer Accessory": "Cartridges and essentials that keep your printer ready for the next job.",
  Electronics: "Essential gear curated for performance and style.",
};

const previewLabel = (name: string) => name.split(/\s+/).slice(0, 2).join(" ");

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const hashString = (value: string) =>
  value.split("").reduce((total, char) => total + char.charCodeAt(0), 0);

const normalize = (value?: string | number | null) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const formatPrice = (value: string | number) =>
  `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const formatDate = (value?: string) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "";
const formatDateTime = (value?: string) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

const formatPercentDelta = (value?: number | null) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "No prior data";
  const numeric = Number(value);
  return `${numeric > 0 ? "+" : ""}${numeric.toFixed(1)}%`;
};
const isDeliveredStatus = (status?: string | null) =>
  String(status || "").trim().toUpperCase() === "DELIVERED";

const renderStars = (rating: number) =>
  Array.from({ length: 5 }, (_, index) => (index < rating ? "★" : "☆")).join("");

const buildSpecsLine = (item: {
  brand?: string | null;
  cpu?: string | null;
  ram?: string | null;
  storage?: string | null;
  gpu?: string | null;
  screen?: string | null;
}) =>
  [item.brand, item.cpu, item.ram, item.storage, item.gpu, item.screen]
    .filter((value) => value && String(value).trim())
    .join(" • ");

const getSpecRows = (product?: Product | null) =>
  [
    ["Brand", product?.brand],
    ["Processor", product?.cpu],
    ["RAM", product?.ram],
    ["Storage", product?.storage],
    ["Graphics", product?.gpu],
    ["Display", product?.screen],
    ["Category", product?.category],
  ].filter(([, value]) => value && String(value).trim()) as Array<[string, string | number]>;

function HeaderIconButton({
  label,
  onClick,
  children,
  dark = false,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  dark?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-12 w-12 items-center justify-center rounded-full border shadow-sm transition-transform hover:scale-[1.04] ${
        dark
          ? "border-white/10 bg-white/8 text-white hover:border-emerald-400"
          : "border-slate-200 bg-white/95 text-slate-800 hover:border-emerald-400"
      }`}
    >
      {children}
    </button>
  );
}

const showcaseCategories = new Set([
  "Laptop",
  "Monitor",
  "Headphones",
  "Speaker",
  "Camera",
  "Keyboard / Mouse",
  "Phone",
]);

const isShowcaseProduct = (product?: Product | null, image?: string) => {
  if (!product) return false;
  const resolvedImage = image || getImage(product);
  const text = `${product.name} ${product.brand || ""} ${product.category || ""}`.toLowerCase();
  return (
    showcaseCategories.has(product.category) &&
    resolvedImage.startsWith("/product-images/") &&
    !/stand|mount|case|cover|dock|adapter|cable|remote|ink|paper|disc|media/.test(text)
  );
};

const buildDiverseShowcasePool = (items: Product[], limit: number) => {
  const picks: Product[] = [];
  const usedBrands = new Set<string>();
  const usedCategories = new Set<string>();

  for (const item of items) {
    const brandKey = normalize(item.brand || item.name.split(" ")[0] || "");
    const categoryKey = normalize(item.category || "");
    if (!usedBrands.has(brandKey) && !usedCategories.has(categoryKey)) {
      picks.push(item);
      usedBrands.add(brandKey);
      usedCategories.add(categoryKey);
      if (picks.length >= limit) return picks;
    }
  }

  for (const item of items) {
    const brandKey = normalize(item.brand || item.name.split(" ")[0] || "");
    if (!usedBrands.has(brandKey)) {
      picks.push(item);
      usedBrands.add(brandKey);
      if (picks.length >= limit) return picks;
    }
  }

  for (const item of items) {
    if (!picks.some((picked) => picked.product_id === item.product_id)) {
      picks.push(item);
      if (picks.length >= limit) return picks;
    }
  }

  return picks;
};

const cleanScreenText = (screen?: string | null) => {
  if (!screen) return "";
  const match = screen.match(/(\d{1,2}(?:\.\d{1,2})?)\s*(?:inch|")/i);
  return match ? `${match[1]} inch display` : screen;
};

const pickHeroLine = (seed: string, lines: string[]) => lines[hashString(seed) % lines.length];

const getHeroCopy = (product?: Product | null) => {
  const brand = String(product?.name || "")
    .trim()
    .split(/\s+/)
    .find(Boolean) || product?.brand || "Featured";
  const name = previewLabel(product?.name || `${brand} Device`);
  const text = `${product?.name || ""} ${product?.cpu || ""} ${product?.gpu || ""} ${product?.storage || ""}`.toLowerCase();
  const screen = cleanScreenText(product?.screen);
  const seed = `${product?.name || ""} ${product?.cpu || ""} ${product?.gpu || ""} ${product?.screen || ""}`.trim();

  if ((product?.category || "").toLowerCase().includes("monitor")) {
    return {
      eyebrow: "Sharper Visual Workspace",
      title: `${brand} Screens For Focused Setups`,
      subtitle: pickHeroLine(seed, [
        `${screen || "High-clarity panels"} built for desk productivity, streaming, cleaner visuals, and longer comfortable viewing sessions.`,
        `${screen || "Clean display hardware"} that suits work desks, casual content, and a more polished viewing setup.`,
        `${screen || "A crisp panel"} designed for focused workflows, day-long comfort, and sharper everyday visuals.`,
        `${screen || "Modern screen hardware"} ready for office work, study use, and relaxed entertainment after hours.`,
      ]),
    };
  }

  if (/(headphone|speaker|audio)/.test((product?.category || "").toLowerCase())) {
    return {
      eyebrow: "Immersive Everyday Audio",
      title: `${brand} Sound For Better Listening`,
      subtitle: pickHeroLine(seed, [
        `Clean design, richer output, and dependable everyday performance for music, calls, streaming, and relaxed entertainment.`,
        `Built for better listening with balanced sound, easy daily use, and a cleaner entertainment setup.`,
        `A practical audio pick for music sessions, video calls, streaming playlists, and casual home listening.`,
        `Dependable sound hardware that fits focused listening, background music, and day-to-day media use.`,
      ]),
    };
  }

  if (/(rtx|gtx|radeon rx|gaming)/.test(text)) {
    return {
      eyebrow: "Gaming Grade Power",
      title: `${name} For Fast-Paced Performance`,
      subtitle: pickHeroLine(seed, [
        `${screen || "Modern display hardware"} paired with stronger graphics for gaming, editing, rendering, and smoother heavy multitasking.`,
        `${screen || "A performance-first display"} backed by capable graphics for gaming nights, creator workloads, and faster project handling.`,
        `${screen || "High-performance hardware"} tuned for esports, rendering, creative apps, and demanding day-to-day usage.`,
        `${screen || "A sharper performance setup"} that feels at home with gaming, intensive multitasking, and GPU-heavy work.`,
      ]),
    };
  }

  if (/(i9|i7|ryzen 9|ryzen 7|ultra 7|ultra 9|creator|oled|m2|m3|m4)/.test(text)) {
    return {
      eyebrow: "Premium Work Ready",
      title: `${name} For Modern Creative Work`,
      subtitle: pickHeroLine(seed, [
        `${screen || "Premium hardware"} shaped for multitasking, design workflows, sharper visuals, and demanding professional use.`,
        `${screen || "A refined premium setup"} built for creative work, serious multitasking, and polished everyday performance.`,
        `${screen || "Creator-grade hardware"} aimed at professional workflows, design tasks, and smoother all-day responsiveness.`,
        `${screen || "High-end components"} that suit editing, analysis, modern productivity, and visually rich work.`,
      ]),
    };
  }

  if (/(i5|ryzen 5|16 gb|512 gb|ssd)/.test(text)) {
    return {
      eyebrow: "Everyday Productivity Upgrade",
      title: `${name} For Daily Momentum`,
      subtitle: pickHeroLine(seed, [
        `${screen || "Balanced display hardware"} with practical performance for office work, classes, browsing, streaming, and routine productivity.`,
        `${screen || "A well-rounded setup"} that handles meetings, study sessions, streaming, and dependable everyday work.`,
        `${screen || "Modern balanced hardware"} designed for students, professionals, and smooth everyday multitasking.`,
        `${screen || "A practical daily-use machine"} suited to browsing, office tools, classes, and regular content consumption.`,
      ]),
    };
  }

  return {
    eyebrow: "Smart Everyday Computing",
    title: `${name} Built For The Day Ahead`,
    subtitle: pickHeroLine(seed, [
      `${screen || "Dependable hardware"} for browsing, documents, meetings, study sessions, and lightweight day-to-day work.`,
      `${screen || "A straightforward daily setup"} built for web use, notes, office basics, and simple personal tasks.`,
      `${screen || "Simple reliable hardware"} that fits routine productivity, light entertainment, and regular home use.`,
      `${screen || "An easy everyday configuration"} for documents, classes, browsing, and smooth essential computing.`,
    ]),
  };
};

const getStockLabel = (
  product?: Product | CartItem | null,
  mode: "card" | "detail" = "detail",
) => {
  const stock = Number(product?.stock ?? 0);
  if (stock <= 0) {
    return { text: "Out of Stock", className: "font-bold text-red-600" };
  }
  if (stock <= 3) {
    return {
      text: mode === "card" ? "Limited stock" : `Only ${stock} left`,
      className: "font-semibold text-amber-600",
    };
  }
  return null;
};

const mixProductsForDisplay = (items: Product[]) => {
  const available: Product[] = [];
  const limited: Product[] = [];
  const out: Product[] = [];

  items.forEach((product) => {
    const stock = Number(product.stock ?? 0);
    if (stock <= 0) {
      out.push(product);
    } else if (stock <= 3) {
      limited.push(product);
    } else {
      available.push(product);
    }
  });

  const mixed: Product[] = [];
  let availableIndex = 0;
  let limitedIndex = 0;
  let outIndex = 0;

  while (availableIndex < available.length || limitedIndex < limited.length || outIndex < out.length) {
    if (availableIndex < available.length) mixed.push(available[availableIndex++]);
    if (availableIndex < available.length) mixed.push(available[availableIndex++]);
    if (limitedIndex < limited.length) mixed.push(limited[limitedIndex++]);
    if (availableIndex < available.length) mixed.push(available[availableIndex++]);
    if (outIndex < out.length) mixed.push(out[outIndex++]);
  }

  return mixed;
};

const commentTemplates = {
  gaming: [
    "{brand} hardware tuned for gaming sessions, high-refresh visuals, and heavier GPU-driven workloads.",
    "Built around stronger graphics, this {brand} setup is a solid fit for gaming, editing, and demanding multitasking.",
    "{brand} performance model designed for esports play, creative rendering, and fast-paced everyday power use.",
    "With dedicated graphics in the mix, this {brand} machine suits gaming, 3D work, and more intense projects.",
  ],
  premium: [
    "Premium {brand} device shaped for multitasking, creative work, and polished day-to-day performance.",
    "{brand} brings a more high-end feel here, with enough headroom for design tasks and heavier professional use.",
    "This {brand} model leans premium, making it a smart pick for creators, analysts, and serious multitaskers.",
    "A more refined {brand} configuration built for demanding workflows, smoother multitasking, and long work sessions.",
  ],
  balanced: [
    "Balanced {brand} system made for office work, study, streaming, and smooth everyday productivity.",
    "This {brand} option lands nicely in the middle, ideal for classes, meetings, browsing, and routine work.",
    "{brand} delivers an all-rounder here, suited to productivity apps, media use, and reliable daily computing.",
    "A practical {brand} machine for home, college, and work tasks without feeling too basic or too specialized.",
  ],
  entry: [
    "Reliable {brand} option for daily tasks, browsing, documents, classes, and lightweight work.",
    "This {brand} model is best suited to simple daily computing like notes, web use, and office basics.",
    "A straightforward {brand} choice for everyday usage, online classes, email, and routine document work.",
    "{brand} keeps things simple here with a setup that fits casual browsing, study use, and daily essentials.",
  ],
  monitor: [
    "{brand} display built for clear visuals, desk productivity, and comfortable long-screen sessions.",
    "This {brand} monitor suits work desks, content viewing, and a cleaner everyday viewing experience.",
    "A dependable {brand} screen for office setups, media watching, and focused day-to-day use.",
  ],
  keyboard: [
    "{brand} keyboard designed for steady typing comfort, cleaner layouts, and everyday desk work.",
    "This {brand} keyboard fits workstations, study setups, and long typing sessions with ease.",
    "A practical {brand} input device for office desks, home setups, and reliable daily use.",
  ],
  audio: [
    "{brand} audio gear aimed at clearer listening, casual entertainment, and comfortable everyday use.",
    "This {brand} sound product works well for music, calls, streaming, and general media time.",
    "A dependable {brand} audio pick for daily listening, desk setups, and relaxed entertainment.",
  ],
  generic: [
    "{brand} electronics pick suited to modern everyday use, practical performance, and dependable value.",
    "This {brand} product is positioned as a useful everyday option with a clean, simple hardware focus.",
    "A solid {brand} choice for regular use, dependable operation, and an easy fit into most setups.",
  ],
} as const;

const getProductComment = (product?: Product | null) => {
  const text = `${product?.name || ""} ${product?.gpu || ""} ${product?.cpu || ""} ${product?.storage || ""}`.toLowerCase();
  const firstWord = String(product?.name || "")
    .trim()
    .split(/\s+/)
    .find(Boolean);
  const brand = firstWord || product?.brand || product?.category || "device";
  const category = (product?.category || "").toLowerCase();

  let pool = commentTemplates.generic;
  if (category.includes("monitor")) {
    pool = commentTemplates.monitor;
  } else if (category.includes("keyboard")) {
    pool = commentTemplates.keyboard;
  } else if (/(headphone|speaker|audio)/.test(category)) {
    pool = commentTemplates.audio;
  } else if (/(rtx|gtx|radeon rx|gaming)/.test(text)) {
    pool = commentTemplates.gaming;
  } else if (/(i9|i7|ryzen 9|ryzen 7|oled|creator|workstation|ultra 7|ultra 9|m2|m3|m4)/.test(text)) {
    pool = commentTemplates.premium;
  } else if (/(i5|ryzen 5|16 gb|512 gb|ssd)/.test(text)) {
    pool = commentTemplates.balanced;
  } else {
    pool = commentTemplates.entry;
  }

  const seed = hashString(`${product?.name || ""} ${product?.cpu || ""} ${product?.gpu || ""} ${product?.category || ""}`);
  return pool[seed % pool.length].replaceAll("{brand}", brand);
};

const getDealCopy = (product?: Product | null) => {
  const name = product?.name || "Featured Device";
  const category = product?.category || "Electronics";
  const brand = String(product?.name || "")
    .trim()
    .split(/\s+/)
    .find(Boolean) || product?.brand || category;
  const text = `${product?.name || ""} ${product?.gpu || ""} ${product?.cpu || ""} ${product?.storage || ""} ${product?.screen || ""}`.toLowerCase();
  const seed = hashString(`${name} ${category} ${product?.cpu || ""} ${product?.gpu || ""}`);

  let titlePool = [
    `Smarter picks from ${brand}`,
    `${brand} value worth grabbing`,
    `Fresh offers on ${brand} gear`,
  ];
  let bodyPool = [
    `${brand} blends practical performance, cleaner design, and everyday dependability in this featured pick.`,
    `This ${brand} ${category.toLowerCase()} brings a stronger mix of useful hardware, comfort, and real daily value.`,
    `A featured ${brand} choice built to feel more capable, polished, and worthwhile for regular use.`,
  ];
  let points = [
    "Strong price-to-performance value",
    "Dependable daily workflow support",
    "Clean modern hardware styling",
    "Fast delivery across India",
  ];

  if (/(rtx|gtx|gaming|radeon rx)/.test(text)) {
    titlePool = [
      `Gaming-ready ${brand} offer`,
      `${brand} power for heavier play`,
      `High-performance ${brand} deal`,
    ];
    bodyPool = [
      `This featured ${brand} machine is better suited to gaming, editing, rendering, and heavier multitasking than an everyday setup.`,
      `${brand} pushes more performance here, making this offer a strong fit for gaming sessions and GPU-driven workloads.`,
      `A more capable ${brand} configuration that leans into speed, graphics power, and serious workload handling.`,
    ];
    points = [
      "Dedicated graphics for gaming",
      "Better thermals for long sessions",
      "Stronger multitasking headroom",
      "Fast delivery across India",
    ];
  } else if (category.toLowerCase().includes("monitor")) {
    titlePool = [
      `Sharper viewing with ${brand}`,
      `${brand} display deal`,
      `Desk-ready ${brand} screen`,
    ];
    bodyPool = [
      `This featured ${brand} monitor is aimed at clearer visuals, cleaner desks, and more comfortable day-long screen use.`,
      `${brand} focuses on practical visual comfort here, making it a strong display upgrade for work and entertainment.`,
      `A featured ${brand} screen designed to improve desk productivity, media time, and everyday viewing comfort.`,
    ];
    points = [
      "Clearer desk-viewing experience",
      "Comfortable for long sessions",
      "Clean fit for work setups",
      "Fast delivery across India",
    ];
  } else if (/(headphone|speaker|audio)/.test(category.toLowerCase())) {
    titlePool = [
      `${brand} sound worth hearing`,
      `Featured audio from ${brand}`,
      `${brand} listening upgrade`,
    ];
    bodyPool = [
      `This featured ${brand} audio pick is built for clearer listening, smoother calls, and stronger everyday entertainment.`,
      `${brand} keeps the focus on practical sound quality, comfort, and a more enjoyable media setup here.`,
      `A featured ${brand} audio deal that fits casual music, streaming, and everyday listening with ease.`,
    ];
    points = [
      "Cleaner daily listening",
      "Good for calls and streaming",
      "Easy fit for desk or home use",
      "Fast delivery across India",
    ];
  } else if (/(i7|i9|ryzen 7|ryzen 9|oled|m2|m3|m4|creator|workstation)/.test(text)) {
    titlePool = [
      `Premium ${brand} now featured`,
      `${brand} for bigger workflows`,
      `Creator-ready ${brand} offer`,
    ];
    bodyPool = [
      `This featured ${brand} system feels more premium, with better room for professional multitasking, creative work, and long sessions.`,
      `${brand} moves into a more refined tier here, making this offer a stronger option for creators and heavy users.`,
      `A featured ${brand} configuration with more polish, more headroom, and a better fit for demanding work.`,
    ];
    points = [
      "Better for serious multitasking",
      "Premium build and finish",
      "More headroom for creative work",
      "Fast delivery across India",
    ];
  }

  return {
    title: titlePool[seed % titlePool.length],
    body: bodyPool[seed % bodyPool.length],
    points,
  };
};

const dealCoupons = [
  { code: "DP12B", discount: 12 },
  { code: "RRP11", discount: 11 },
  { code: "ASH9", discount: 9 },
] as const;

const getImage = (product?: Product | null) =>
  product?.image_url && (product.image_url.startsWith("http") || product.image_url.startsWith("/product-images/"))
    ? product.image_url
    : (() => {
        const pool = fallback[product?.category || "Electronics"] || fallback.Electronics;
        const key = `${product?.brand || ""} ${product?.name || ""}`.trim() || product?.category || "Electronics";
        return pool[hashString(key) % pool.length];
      })();

const buildSafePlaceholder = (product?: Product | CartItem | null) => {
  const brand = (product?.brand || product?.name?.split(" ")[0] || "VoltStore").slice(0, 24);
  const category = product?.category || "Electronics";
  const title = previewLabel(product?.name || brand || "Product");
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900">
      <defs>
        <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stop-color="#ecfdf5"/>
          <stop offset="50%" stop-color="#d1fae5"/>
          <stop offset="100%" stop-color="#a7f3d0"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="900" fill="url(#bg)"/>
      <circle cx="980" cy="130" r="190" fill="#86efac" fill-opacity="0.5"/>
      <circle cx="220" cy="720" r="220" fill="#bbf7d0" fill-opacity="0.55"/>
      <rect x="150" y="170" width="900" height="560" rx="42" fill="#ffffff" fill-opacity="0.9" stroke="#86efac" stroke-width="4"/>
      <text x="600" y="330" text-anchor="middle" font-family="Manrope, sans-serif" font-size="54" fill="#15803d" font-weight="700">${brand}</text>
      <text x="600" y="420" text-anchor="middle" font-family="Cormorant Garamond, serif" font-size="92" fill="#1f2937" font-weight="700">${title}</text>
      <text x="600" y="520" text-anchor="middle" font-family="Manrope, sans-serif" font-size="34" fill="#64748b">${category}</text>
      <text x="600" y="610" text-anchor="middle" font-family="Manrope, sans-serif" font-size="26" fill="#16a34a">Image unavailable • using store fallback</text>
    </svg>
  `;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
};

function ProductImage({
  product,
  alt,
  className,
}: {
  product?: Product | CartItem | null;
  alt: string;
  className: string;
}) {
  const preferred = getImage(product as Product | null);
  const fallbackSrc = (() => {
    const pool = fallback[(product as Product | null)?.category || "Electronics"] || fallback.Electronics;
    const key = `${product?.brand || ""} ${product?.name || ""}`.trim() || product?.category || "Electronics";
    return pool[hashString(key) % pool.length];
  })();
  const safePlaceholder = buildSafePlaceholder(product);
  const [src, setSrc] = useState(preferred);

  useEffect(() => {
    setSrc(preferred);
  }, [preferred]);

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => {
        if (src !== fallbackSrc) {
          setSrc(fallbackSrc);
          return;
        }
        if (src !== safePlaceholder) {
          setSrc(safePlaceholder);
        }
      }}
    />
  );
}

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [imageManifest, setImageManifest] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Product | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartPageOpen, setCartPageOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [cartRecommendations, setCartRecommendations] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [page, setPage] = useState(1);
  const [activeSection, setActiveSection] = useState("home");
  const [heroIndex, setHeroIndex] = useState(0);
  const [dealIndex, setDealIndex] = useState(0);
  const [heroTick, setHeroTick] = useState(0);
  const [toast, setToast] = useState("");
  const [placing, setPlacing] = useState(false);
  const [catalogSource, setCatalogSource] = useState<"api" | "local">("api");
  const [form, setForm] = useState<CheckoutForm>({ name: "", mobile: "", email: "", country_code: "+91", address: "", pincode: "" });
  const [checkoutSuccess, setCheckoutSuccess] = useState<CheckoutSuccess | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewFromUserPanel, setReviewFromUserPanel] = useState(false);
  const [reviewForm, setReviewForm] = useState<ReviewForm>({
    order_id: "",
    reviewer_name: "",
    rating: 5,
    review_text: "",
  });
  const [orderLookupOpen, setOrderLookupOpen] = useState(false);
  const [orderTrackForm, setOrderTrackForm] = useState<OrderTrackForm>({ order_id: "", name: "", mobile: "" });
  const [orderLookupLoading, setOrderLookupLoading] = useState(false);
  const [orderLookupResult, setOrderLookupResult] = useState<OrderLookup | null>(null);
  const [orderLookupError, setOrderLookupError] = useState("");
  const [receiptOrder, setReceiptOrder] = useState<OrderLookup | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptError, setReceiptError] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [userPanelOpen, setUserPanelOpen] = useState(false);
  const [userOrdersLoading, setUserOrdersLoading] = useState(false);
  const [userOrdersError, setUserOrdersError] = useState("");
  const [userOrders, setUserOrders] = useState<OrderLookup[]>([]);
  const [authForm, setAuthForm] = useState<AuthForm>({
    first_name: "",
    last_name: "",
    email: "",
    country_code: "+91",
    phone_number: "",
    password: "",
  });
  const [loginForm, setLoginForm] = useState<LoginForm>({
    mode: "email",
    email: "",
    country_code: "+91",
    phone_number: "",
    password: "",
  });
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState("");
  const [adminDashboard, setAdminDashboard] = useState<AdminDashboard | null>(null);
  const [adminCredentials, setAdminCredentials] = useState({ username: "", password: "" });
  const [adminPeriod, setAdminPeriod] = useState<"today" | "week" | "month" | "year" | "all" | "date" | "month_custom" | "year_custom">("today");
  const [adminSelectedDate, setAdminSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [adminSelectedMonth, setAdminSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [adminSelectedYear, setAdminSelectedYear] = useState(() => String(new Date().getFullYear()));
  const searchRef = useRef<HTMLInputElement | null>(null);
  const headerSearchRef = useRef<HTMLInputElement | null>(null);
  const shellRef = useRef<HTMLElement | null>(null);
  const getProductImage = (product?: Product | null) =>
    (product?.product_id && imageManifest[String(product.product_id)]) || getImage(product);
  const clearSearch = () => {
    handleHeaderSearch("");
    setPage(1);
  };

  useEffect(() => {
    const loadCatalog = async () => {
      try {
        const [productResponse, categoryResponse] = await Promise.all([
          fetch(`${API}/products?page=1&limit=3000&sort=price_desc`),
          fetch(`${API}/categories`),
        ]);

        if (!productResponse.ok) throw new Error("Product API unavailable");

        const productData = await productResponse.json();
        const categoryData = categoryResponse.ok ? await categoryResponse.json() : [];

        if (productData?.products?.length) {
          setProducts(productData.products);
          setSelected(null);
          setCatalogSource("api");
          if (Array.isArray(categoryData) && categoryData.length) {
            setCategories(categoryData);
          } else {
            const grouped = Object.values(
              productData.products.reduce((acc: Record<string, CategorySummary>, product: Product) => {
                acc[product.category] = {
                  category: product.category,
                  count: (acc[product.category]?.count || 0) + 1,
                };
                return acc;
              }, {}),
            );
            setCategories(grouped);
          }
          return;
        }

        throw new Error("Empty product API");
      } catch {
        const local = await loadLocalCatalog();
        setProducts(local);
        setSelected(null);
        setCatalogSource("local");
        const grouped = Object.values(
          local.reduce((acc: Record<string, CategorySummary>, product: Product) => {
            acc[product.category] = {
              category: product.category,
              count: (acc[product.category]?.count || 0) + 1,
            };
            return acc;
          }, {}),
        ).sort((a, b) => b.count - a.count);
        setCategories(grouped);
      }
    };

    loadCatalog().catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/data/image-manifest.json")
      .then((response) => (response.ok ? response.json() : {}))
      .then((data) => {
        if (data && typeof data === "object") {
          setImageManifest(data as Record<string, string>);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!userPanelOpen || !currentUser?.user_id) return;

    setUserOrdersLoading(true);
    setUserOrdersError("");
    fetch(`${API}/users/${currentUser.user_id}/orders`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data?.error || "Unable to load orders");
        }
        return data as UserOrdersResponse;
      })
      .then((data) => setUserOrders(Array.isArray(data.orders) ? data.orders : []))
      .catch((error) => {
        setUserOrders([]);
        setUserOrdersError(error instanceof Error ? error.message : "Unable to load orders");
      })
      .finally(() => setUserOrdersLoading(false));
  }, [userPanelOpen, currentUser?.user_id]);

  useEffect(() => {
    if (!adminAuthenticated) return;
    setAdminLoading(true);
    setAdminError("");
    loadAdminDashboard(adminPeriod)
      .catch((error) => setAdminError(error instanceof Error ? error.message : "Unable to load admin dashboard"))
      .finally(() => setAdminLoading(false));
  }, [adminPeriod]);

  useEffect(() => {
    if (!selected) {
      setReviews([]);
      return;
    }

    setReviewsLoading(true);
    fetch(`${API}/products/${selected.product_id}/reviews`)
      .then((response) => (response.ok ? response.json() : []))
      .then((data) => setReviews(Array.isArray(data) ? data : []))
      .catch(() => setReviews([]))
      .finally(() => setReviewsLoading(false));
  }, [selected?.product_id]);

  useEffect(() => {
    if (!cart.length) {
      setCartRecommendations([]);
      return;
    }

    const ids = cart.map((item) => item.product_id).join(",");
    fetch(`${API}/recommendations/cart?ids=${ids}&limit=6`)
      .then((response) => (response.ok ? response.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          const sorted = [...data].sort((a, b) => Number(a.price) - Number(b.price));
          setCartRecommendations(sorted);
        }
      })
      .catch(() => setCartRecommendations([]));
  }, [cart]);

  useEffect(() => setPage(1), [search, activeCategory]);

  const filtered = useMemo(() => products.filter((p) => {
    const q = normalize(search);
    const haystack = [
      p.name,
      p.brand,
      p.category,
      p.name.split(" ")[0],
    ]
      .map((value) => normalize(value))
      .join(" ");
    const hit = !q || haystack.includes(q);
    return (activeCategory === "All" || p.category === activeCategory) && hit;
  }), [products, search, activeCategory]);

  useEffect(() => {
    setPage((current) => Math.min(current, Math.max(1, Math.ceil(filtered.length / PER_PAGE))));
  }, [filtered.length]);

  useEffect(() => {
    setSelected((current) =>
      current && filtered.some((item) => item.product_id === current.product_id) ? current : null,
    );
  }, [filtered]);

  const displayProducts = useMemo(() => mixProductsForDisplay(filtered), [filtered]);
  const totalPages = Math.max(1, Math.ceil(displayProducts.length / PER_PAGE));
  const paged = displayProducts.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const eligibleReviewOrders = useMemo(() => {
    if (!selected || !currentUser) return [];
    return userOrders.filter(
      (order) =>
        isDeliveredStatus(order.status) &&
        Array.isArray(order.items) &&
        order.items.some((item) => Number(item.product_id) === Number(selected.product_id)),
    );
  }, [selected?.product_id, currentUser?.user_id, userOrders]);
  const printerAccessoryProducts = useMemo(
    () => products.filter((product) => product.category === "Printer Accessory").slice(0, 4),
    [products],
  );
  const quickResults = filtered.slice(0, 5);
  const featured = displayProducts.slice(0, 3);
  const heroPool = useMemo(
    () => {
      const showcase = products.filter((product) => {
        const image = getProductImage(product);
        return isShowcaseProduct(product, image);
      });
      return buildDiverseShowcasePool(showcase, 8);
    },
    [products, imageManifest],
  );
  const dealPool = useMemo(() => {
    const source = [...displayProducts, ...products];
    const unique = source.filter(
      (product, index, array) =>
        array.findIndex((candidate) => candidate.product_id === product.product_id) === index,
    );

    const showcase = unique.filter((product) => {
        const image = getProductImage(product);
        return isShowcaseProduct(product, image);
      });
    return buildDiverseShowcasePool(showcase, 6);
  }, [displayProducts, products, imageManifest]);
  const hero = heroPool[clamp(heroIndex, 0, Math.max(0, heroPool.length - 1))] || filtered[0] || products[0] || null;
  const dealProduct =
    dealPool[clamp(dealIndex, 0, Math.max(0, dealPool.length - 1))] || featured[1] || hero || null;
  const heroCopy = getHeroCopy(hero);
  const dealCopy = getDealCopy(dealProduct);
  const activeDealCoupon = dealCoupons[dealIndex % dealCoupons.length];
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const cartTotal = cart.reduce((s, i) => s + Number(i.price) * i.qty, 0);
  const reviewWordCount = reviewForm.review_text.trim() ? reviewForm.review_text.trim().split(/\s+/).length : 0;
  const deliveryMapQuery = orderLookupResult
    ? encodeURIComponent(
        `${orderLookupResult.customer_address || ""} ${orderLookupResult.customer_pincode || ""} India`.trim(),
      )
    : "";

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "auto", block: "start" });
  const focusSearch = () => {
    scrollTo("products");
    window.setTimeout(() => searchRef.current?.focus(), 250);
  };
  const submitSearch = () => {
    scrollTo("products");
    window.setTimeout(() => searchRef.current?.focus(), 200);
  };
  const rotateHero = (direction: number) => {
    if (!heroPool.length) return;
    setHeroIndex((current) => (current + direction + heroPool.length) % heroPool.length);
    setHeroTick((current) => current + 1);
  };
  const rotateDeal = (direction: number) => {
    if (!dealPool.length) return;
    setDealIndex((current) => (current + direction + dealPool.length) % dealPool.length);
  };
  const chooseCategory = (name: string) => {
    setActiveCategory(name);
    scrollTo("products");
  };
  const openProduct = (product: Product) => {
    setSelected(product);
    setReviewFromUserPanel(false);
    setReviewForm((current) => ({ ...current, rating: current.rating || 5, review_text: "", order_id: "", reviewer_name: "" }));
    setCartPageOpen(false);
  };
  useEffect(() => {
    if (!selected) {
      setReviewFromUserPanel(false);
      return;
    }
    if (!currentUser || !reviewFromUserPanel || !eligibleReviewOrders.length) return;
    setReviewForm((current) => ({
      ...current,
      order_id: current.order_id || String(eligibleReviewOrders[0].order_id),
      reviewer_name: current.reviewer_name || `${currentUser.first_name || ""} ${currentUser.last_name || ""}`.trim(),
    }));
  }, [selected?.product_id, currentUser?.user_id, reviewFromUserPanel, eligibleReviewOrders]);
  const handleHeaderSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };
  const addToCart = (product?: Product | null) => {
    if (!product) return;
    if (Number(product.stock ?? 0) <= 0) {
      setToast(`${product.name} is out of stock`);
      return;
    }
    setCart((items) => {
      const existing = items.find((item) => item.product_id === product.product_id);
      return existing
        ? items.map((item) => item.product_id === product.product_id ? { ...item, qty: item.qty + 1 } : item)
        : [...items, { ...product, qty: 1 }];
    });
    setToast(`${product.name} added to cart`);
    setCartOpen(true);
  };
  const changeQty = (id: number, delta: number) => setCart((items) =>
    items.map((item) => item.product_id === id ? { ...item, qty: Math.max(0, item.qty + delta) } : item).filter((item) => item.qty > 0),
  );
  const removeItem = (id: number) => setCart((items) => items.filter((item) => item.product_id !== id));
  const submitOrder = async () => {
    if (!effectiveCheckoutName || !/^\d{10}$/.test(effectiveCheckoutMobile) || !form.address.trim() || !/^\d{6}$/.test(form.pincode)) {
      setToast("Please fill valid customer details, address, and pincode");
      return;
    }
    setPlacing(true);
    try {
      const res = await fetch(`${API}/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((item) => ({ product_id: item.product_id, quantity: item.qty })),
          user_id: currentUser?.user_id ?? null,
          customer: {
            ...form,
            name: effectiveCheckoutName,
            email: effectiveCheckoutEmail,
            mobile: effectiveCheckoutMobile,
            country_code: effectiveCheckoutCountryCode,
          },
          coupon_code: couponCode.trim().toUpperCase(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) throw new Error(data?.error || "Order failed");
      setToast(`Order #${data.order_id} placed successfully${data?.discount_percent ? ` with ${data.discount_percent}% off` : ""}`);
      setCart([]);
      setCheckoutSuccess({
        order_id: Number(data.order_id),
        address: `${form.address.trim()}, ${form.pincode.trim()}`,
        coupon_code: data?.coupon_code || "",
        discount_percent: data?.discount_percent || 0,
        tax_percent: data?.tax_percent || 0,
        tax_amount: Number(data?.tax_amount || 0),
        country_code: data?.country_code || effectiveCheckoutCountryCode,
      });
      setForm({ name: "", mobile: "", email: "", country_code: "+91", address: "", pincode: "" });
      setCouponCode("");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Order failed");
    } finally {
      setPlacing(false);
    }
  };
  const submitReview = async () => {
    if (!selected) return;
    if (!currentUser) {
      setToast("Sign in first to submit a review");
      return;
    }
    if (!reviewFromUserPanel) {
      setToast("Open review from User Panel delivered orders only");
      return;
    }
    if (!eligibleReviewOrders.length) {
      setToast("Review allowed only for delivered orders containing this product");
      return;
    }
    if (!reviewForm.order_id.trim()) {
      setToast("Enter your order ID to review this product");
      return;
    }
    if (!eligibleReviewOrders.some((order) => Number(order.order_id) === Number(reviewForm.order_id))) {
      setToast("Select a valid delivered order from your account");
      return;
    }
    if (reviewWordCount === 0 || reviewWordCount > 50) {
      setToast("Review must be between 1 and 50 words");
      return;
    }

    setReviewSubmitting(true);
    try {
      const response = await fetch(`${API}/products/${selected.product_id}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: Number(reviewForm.order_id),
          user_id: currentUser.user_id,
          reviewer_name: reviewForm.reviewer_name.trim(),
          rating: reviewForm.rating,
          review_text: reviewForm.review_text.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "Unable to submit review");
      }
      setReviews((current) => [data.review as Review, ...current]);
      setReviewForm({ order_id: "", reviewer_name: "", rating: 5, review_text: "" });
      setToast("Review added successfully");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Unable to submit review");
    } finally {
      setReviewSubmitting(false);
    }
  };
  const lookupOrder = async () => {
    if (!orderTrackForm.order_id.trim() || !orderTrackForm.name.trim() || !/^\d{10}$/.test(orderTrackForm.mobile)) {
      setOrderLookupError("Enter order ID, full name, and valid 10-digit phone number");
      setOrderLookupResult(null);
      return;
    }

    setOrderLookupLoading(true);
    setOrderLookupError("");
    try {
      const response = await fetch(`${API}/orders/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: Number(orderTrackForm.order_id),
          name: orderTrackForm.name.trim(),
          mobile: orderTrackForm.mobile,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || "Order not found");
      }
      setOrderLookupResult(data as OrderLookup);
    } catch (error) {
      setOrderLookupResult(null);
      setOrderLookupError(error instanceof Error ? error.message : "Order lookup failed");
    } finally {
      setOrderLookupLoading(false);
    }
  };
  const closeOrderLookup = () => {
    setOrderLookupOpen(false);
    setOrderLookupResult(null);
    setOrderLookupError("");
  };
  const closeReceipt = () => {
    setReceiptOpen(false);
    setReceiptOrder(null);
    setReceiptError("");
  };
  const openReceipt = async (orderId: number) => {
    setReceiptLoading(true);
    setReceiptError("");
    setReceiptOpen(true);
    try {
      const response = await fetch(`${API}/orders/${orderId}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Unable to load receipt");
      setReceiptOrder(data as OrderLookup);
    } catch (error) {
      setReceiptOrder(null);
      setReceiptError(error instanceof Error ? error.message : "Unable to load receipt");
    } finally {
      setReceiptLoading(false);
    }
  };
  const submitSignup = async () => {
    if (adminAuthenticated) {
      setAuthError("Admin is currently logged in. Please log out from admin first.");
      return;
    }
    if (!authForm.first_name.trim() || !authForm.last_name.trim()) {
      setAuthError("Enter first name and last name");
      return;
    }
    if (!authForm.email.trim() || !authForm.password.trim() || authForm.phone_number.length !== 10) {
      setAuthError("Enter valid email, password, and 10-digit phone number");
      return;
    }

    setAuthLoading(true);
    setAuthError("");
    try {
      const response = await fetch(`${API}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(authForm),
      });
      const data = await response.json();
      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "Signup failed");
      }
      setCurrentUser(data.user as UserAccount);
      setAuthOpen(false);
      setToast(`Welcome, ${data.user.first_name}`);
      setAuthForm({ first_name: "", last_name: "", email: "", country_code: "+91", phone_number: "", password: "" });
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Signup failed");
    } finally {
      setAuthLoading(false);
    }
  };
  const submitSignin = async () => {
    if (adminAuthenticated) {
      setAuthError("Admin is currently logged in. Please log out from admin first.");
      return;
    }
    if (!loginForm.password.trim()) {
      setAuthError("Enter your password");
      return;
    }

    if (loginForm.mode === "email" && !loginForm.email.trim()) {
      setAuthError("Enter your email");
      return;
    }
    if (loginForm.mode === "phone" && loginForm.phone_number.length !== 10) {
      setAuthError("Enter your 10-digit phone number");
      return;
    }

    setAuthLoading(true);
    setAuthError("");
    try {
      const payload =
        loginForm.mode === "email"
          ? { mode: "email", email: loginForm.email.trim(), password: loginForm.password }
          : {
              mode: "phone",
              country_code: loginForm.country_code,
              phone_number: loginForm.phone_number,
              password: loginForm.password,
            };
      const response = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "Signin failed");
      }
      setCurrentUser(data.user as UserAccount);
      setAuthOpen(false);
      setToast(`Signed in as ${data.user.first_name}`);
      setLoginForm({ mode: "email", email: "", country_code: "+91", phone_number: "", password: "" });
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Signin failed");
    } finally {
      setAuthLoading(false);
    }
  };
  const loadAdminDashboard = async (period = adminPeriod) => {
    const params = new URLSearchParams({
      username: adminCredentials.username,
      password: adminCredentials.password,
      period,
    });
    if (period === "date" && adminSelectedDate) params.set("selected_date", adminSelectedDate);
    if (period === "month_custom" && adminSelectedMonth) params.set("selected_month", adminSelectedMonth);
    if (period === "year_custom" && adminSelectedYear) params.set("selected_year", adminSelectedYear);
    const dashboardResponse = await fetch(
      `${API}/admin/dashboard?${params.toString()}`,
    );
    const dashboardData = await dashboardResponse.json();
    if (!dashboardResponse.ok) {
      throw new Error(dashboardData?.error || "Unable to load admin dashboard");
    }
    setAdminDashboard(dashboardData as AdminDashboard);
  };
  const submitAdminLogin = async () => {
    if (currentUser) {
      setAdminError("A user is currently logged in. Please log out from the user account first.");
      return;
    }
    if (!adminCredentials.username.trim() || !adminCredentials.password.trim()) {
      setAdminError("Enter admin username and password");
      return;
    }

    setAdminLoading(true);
    setAdminError("");
    try {
      const loginResponse = await fetch(`${API}/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(adminCredentials),
      });
      const loginData = await loginResponse.json();
      if (!loginResponse.ok || !loginData?.success) {
        throw new Error(loginData?.error || "Admin login failed");
      }

      await loadAdminDashboard(adminPeriod);
      setAdminAuthenticated(true);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : "Admin login failed");
    } finally {
      setAdminLoading(false);
    }
  };

  const applyAdminDateFilter = async (period: "date" | "month_custom" | "year_custom") => {
    if (!adminAuthenticated) return;
    setAdminLoading(true);
    setAdminError("");
    try {
      setAdminPeriod(period);
      await loadAdminDashboard(period);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : "Unable to load admin dashboard");
    } finally {
      setAdminLoading(false);
    }
  };
  const markOrderDelivered = async (orderId: number) => {
    if (!adminAuthenticated) return;
    setAdminLoading(true);
    setAdminError("");
    try {
      const response = await fetch(`${API}/admin/orders/${orderId}/deliver`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: adminCredentials.username,
          password: adminCredentials.password,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "Unable to mark order as delivered");
      }
      await loadAdminDashboard(adminPeriod);
      setToast(`Order #${orderId} marked as DELIVERED`);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : "Unable to update order status");
    } finally {
      setAdminLoading(false);
    }
  };
  const cancelOrder = async (orderId: number) => {
    if (!adminAuthenticated) return;
    setAdminLoading(true);
    setAdminError("");
    try {
      const response = await fetch(`${API}/admin/orders/${orderId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: adminCredentials.username,
          password: adminCredentials.password,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "Unable to cancel order");
      }
      await loadAdminDashboard(adminPeriod);
      setToast(`Order #${orderId} marked as CANCELLED`);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : "Unable to cancel order");
    } finally {
      setAdminLoading(false);
    }
  };
  const increaseStockByOne = async (productId: number) => {
    if (!adminAuthenticated) return;
    setAdminLoading(true);
    setAdminError("");
    try {
      const response = await fetch(`${API}/admin/products/${productId}/stock/increment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: adminCredentials.username,
          password: adminCredentials.password,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data?.success) {
        throw new Error(data?.error || "Unable to increase stock");
      }
      await loadAdminDashboard(adminPeriod);
      setToast(`Stock increased by 1 for Product #${productId}`);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : "Unable to increase stock");
    } finally {
      setAdminLoading(false);
    }
  };

  const categoryCards = (() => {
    const source = categories.length
      ? categories
      : [
          { category: "Laptop", count: 0 },
          { category: "Keyboard / Mouse", count: 0 },
          { category: "Monitor", count: 0 },
        ];
    const pinned = ["Laptop", "Keyboard / Mouse", "Monitor", "Headphones", "Speaker", "Camera"];
    const ordered = [
      ...pinned.map((name) => source.find((item) => item.category === name)).filter(Boolean),
      ...source.filter((item) => !pinned.includes(item.category)),
    ];
    return ordered as CategorySummary[];
  })();
  const categoryCardsWithPlaceholders = categoryCards
    .filter((item) => Boolean(fallback[item.category]?.length))
    .filter((item) => item.category !== "Monitor")
    .slice(0, 6);

  const adminSeries = adminDashboard?.analytics.time_series ?? [];
  const adminMaxUnits = Math.max(...adminSeries.map((point) => Number(point.units_sold) || 0), 1);
  const adminMaxRevenue = Math.max(...adminSeries.map((point) => Number(point.revenue) || 0), 1);
  const headerDark = activeSection === "categories" || activeSection === "products";
  const savedCheckoutName = currentUser ? `${currentUser.first_name || ""} ${currentUser.last_name || ""}`.trim() : "";
  const savedCheckoutEmail = (currentUser?.email || "").trim();
  const savedCheckoutMobile = (currentUser?.phone_number || "").trim();
  const savedCheckoutCountryCode = (currentUser?.country_code || "").trim();
  const effectiveCheckoutName = savedCheckoutName || form.name.trim();
  const effectiveCheckoutEmail = savedCheckoutEmail || form.email.trim();
  const effectiveCheckoutMobile = savedCheckoutMobile || form.mobile.trim();
  const effectiveCheckoutCountryCode = savedCheckoutCountryCode || form.country_code.trim() || "+91";
  const couponMap: Record<string, number> = { DP12B: 12, RRP11: 11, ASH9: 9 };
  const activeCoupon = couponMap[couponCode.trim().toUpperCase()] || 0;
  const discountAmount = Math.round(cartTotal * (activeCoupon / 100));
  const taxableCheckoutTotal = Math.max(0, cartTotal - discountAmount);
  const gstPercent = 18;
  const gstAmount = Math.round(taxableCheckoutTotal * (gstPercent / 100));
  const finalCheckoutTotal = taxableCheckoutTotal + gstAmount;
  const receiptSubtotal = receiptOrder ? receiptOrder.items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0) : 0;
  const receiptDiscountAmount = Number(receiptOrder?.discount_amount || 0);
  const receiptTaxAmount = Number(receiptOrder?.tax_amount || 0);
  const receiptDiscountPercent = Number(receiptOrder?.discount_percent || 0);
  const receiptTaxPercent = Number(receiptOrder?.tax_percent || 0);

  useEffect(() => {
    if (heroPool.length <= 1) return;
    const interval = window.setInterval(() => {
      setHeroIndex((current) => (current + 1) % heroPool.length);
      setHeroTick((current) => current + 1);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [heroPool.length]);

  useEffect(() => {
    if (dealPool.length <= 1) return;
    const interval = window.setInterval(() => {
      setDealIndex((current) => (current + 1) % dealPool.length);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [dealPool.length]);

  useEffect(() => {
    const root = shellRef.current;
    if (!root) return;

    const sections = Array.from(root.querySelectorAll<HTMLElement>("[data-section]"));
    if (!sections.length) return;

    const detectActiveSection = () => {
      const rootRect = root.getBoundingClientRect();
      const focusY = rootRect.top + root.clientHeight * 0.38;

      let bestId = sections[0].id;
      let bestDistance = Number.POSITIVE_INFINITY;

      for (const section of sections) {
        const rect = section.getBoundingClientRect();
        const sectionCenter = rect.top + rect.height / 2;
        const distance = Math.abs(sectionCenter - focusY);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestId = section.id;
        }
      }

      setActiveSection((current) => (current === bestId ? current : bestId));
    };

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        detectActiveSection();
        ticking = false;
      });
    };

    detectActiveSection();
    root.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      root.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <main ref={shellRef} className="snap-shell relative h-screen overflow-y-auto overflow-x-hidden bg-background text-foreground">
      <div className="hero-blob hero-blob-left" />
      <div className="hero-blob hero-blob-right" />
      <div className="relative z-10 flex min-h-screen flex-col">
        <header className={`sticky top-0 z-40 border-b px-6 py-4 backdrop-blur-xl md:px-10 ${
          headerDark
            ? "border-white/8 bg-[#04050a]/88 shadow-[0_14px_36px_rgba(0,0,0,0.34)]"
            : "border-white/35 bg-white/88 shadow-[0_10px_30px_rgba(15,23,42,0.08)]"
        }`}>
          <nav className="mx-auto flex w-full max-w-7xl items-center justify-between gap-6">
            <a href="#home" className={`text-3xl tracking-tight ${headerDark ? "text-white" : "text-slate-900"}`} style={{ fontFamily: "var(--font-display)" }}>{STORE_NAME}<sup className="text-xs">®</sup></a>
            <div className="hidden items-center gap-8 md:flex">
              {navItems.map(([label, href]) => (
                <a
                  key={label}
                  href={`#${href}`}
                  onClick={(e) => { e.preventDefault(); scrollTo(href); }}
                  className={`text-sm transition-colors ${headerDark ? "text-slate-300 hover:text-white" : "text-slate-500 hover:text-slate-900"}`}
                >
                  {label}
                </a>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <HeaderIconButton
                label="Admin Login"
                dark={headerDark}
                onClick={() => {
                  if (currentUser) {
                    setToast("User account is active. Please log out from the user panel first.");
                    return;
                  }
                  setAdminOpen(true);
                  setAdminError("");
                }}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3l7 4v5c0 5-3.5 7.5-7 9-3.5-1.5-7-4-7-9V7l7-4z" />
                  <path d="M9.5 11.5a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0z" />
                  <path d="M8 17c1.1-1.3 2.4-2 4-2s2.9.7 4 2" />
                </svg>
              </HeaderIconButton>
              <HeaderIconButton
                label={currentUser ? `${currentUser.first_name} Account` : "User Login"}
                dark={headerDark}
                onClick={() => {
                  if (adminAuthenticated) {
                    setToast("Admin is active. Please log out from the admin panel first.");
                    return;
                  }
                  if (currentUser) {
                    setUserPanelOpen(true);
                  } else {
                    setAuthOpen(true);
                    setAuthError("");
                  }
                }}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4z" />
                  <path d="M4 20c1.8-3.1 4.4-4.5 8-4.5S18.2 16.9 20 20" />
                </svg>
              </HeaderIconButton>
              <HeaderIconButton
                label="Track Order"
                dark={headerDark}
                onClick={() => {
                  if (currentUser) {
                    setUserPanelOpen(true);
                    return;
                  }
                  setOrderLookupOpen(true);
                }}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 7h13v10H3z" />
                  <path d="M16 10h2.8l2.2 2.4V17h-5" />
                  <path d="M7 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
                  <path d="M17 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
                </svg>
              </HeaderIconButton>
              <div className="relative hidden w-[320px] lg:block">
                <input
                  ref={headerSearchRef}
                  value={search}
                  onChange={(e) => handleHeaderSearch(e.target.value)}
                  onFocus={() => search.trim() && scrollTo("products")}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") submitSearch();
                  }}
                  placeholder="Search brand or product..."
                  className={`w-full rounded-full border py-3 pl-5 pr-12 text-sm outline-none transition-colors ${
                    headerDark
                      ? "border-white/10 bg-white/6 text-white placeholder:text-slate-400 focus:border-emerald-400"
                      : "border-slate-200 bg-white text-slate-900 focus:border-emerald-500"
                  }`}
                />
                {!!search.trim() && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={clearSearch}
                    className={`absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full transition-colors ${
                      headerDark
                        ? "text-slate-300 hover:bg-white/10 hover:text-white"
                        : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M6 6l12 12" />
                      <path d="M18 6L6 18" />
                    </svg>
                  </button>
                )}
                {!!search.trim() && quickResults.length > 0 && (
                  <div className={`absolute left-0 right-0 top-[calc(100%+0.75rem)] z-50 space-y-2 border p-3 ${
                    headerDark
                      ? "border-white/10 bg-[#080b12] text-white shadow-[0_20px_44px_rgba(0,0,0,0.35)]"
                      : "border-slate-200 bg-white shadow-[0_18px_40px_rgba(15,23,42,0.08)]"
                  }`}>
                    {quickResults.map((product) => (
                      <button
                        key={`header-${product.product_id}`}
                        type="button"
                        className={`flex w-full items-center gap-3 px-2 py-2 text-left transition-colors ${
                          headerDark ? "hover:bg-white/5" : "hover:bg-slate-50"
                        }`}
                        onClick={() => openProduct(product)}
                        >
                        <ProductImage product={{ ...product, image_url: getProductImage(product) }} alt={product.name} className="h-12 w-12 object-cover" />
                        <div className="min-w-0 flex-1">
                          <p className={`truncate text-sm font-semibold ${headerDark ? "text-white" : "text-slate-900"}`}>{previewLabel(product.name)}</p>
                          <p className={`text-xs uppercase tracking-wide ${headerDark ? "text-slate-400" : "text-slate-400"}`}>{product.brand || product.category}</p>
                        </div>
                      </button>
                    ))}
                    <button
                      type="button"
                      className={`w-full border-t pt-3 text-sm font-semibold ${headerDark ? "border-white/10 text-emerald-300" : "border-slate-100 text-emerald-700"}`}
                      onClick={() => scrollTo("products")}
                    >
                      View all matching products
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                aria-label={cartCount > 0 ? `Cart with ${cartCount} items` : "Cart"}
                title="Cart"
                onClick={() => (cartCount ? setCartOpen(true) : focusSearch())}
                className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[linear-gradient(90deg,#34d399_0%,#10b981_48%,#047857_100%)] text-white shadow-[0_18px_40px_rgba(16,185,129,0.22)] transition-transform hover:scale-[1.04]"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="19" r="1.5" />
                  <circle cx="18" cy="19" r="1.5" />
                  <path d="M3 4h2l2.2 10.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H7" />
                </svg>
                {cartCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-emerald-400 px-1 text-[10px] font-bold text-slate-950">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          </nav>
        </header>

        <section id="home" data-section className={`snap-section section-frame ${activeSection === "home" ? "section-active" : "section-inactive"} mx-auto flex min-h-[88vh] w-full max-w-7xl items-center px-6 py-16 md:px-10`}>
          <div className="grid w-full items-center gap-12 md:grid-cols-[1.05fr_0.95fr]">
            <div className="animate-fade-rise max-w-2xl text-left">
              <div key={`hero-copy-${hero?.product_id || heroIndex}`} className="animate-fade-rise">
                <p className="mb-4 text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">{heroCopy.eyebrow}</p>
                <h1 className="max-w-3xl text-5xl font-semibold uppercase leading-[0.95] tracking-[-1.8px] text-transparent sm:text-6xl md:text-7xl" style={{ backgroundImage: "linear-gradient(90deg,#34d399 0%,#10b981 45%,#047857 100%)", WebkitBackgroundClip: "text", backgroundClip: "text" }}>
                  {heroCopy.title}
                </h1>
                <p className="animate-fade-rise-delay mt-8 max-w-xl text-2xl leading-[1.35] text-slate-500 sm:text-3xl">
                  {heroCopy.subtitle}
                </p>
              </div>
              <div className="animate-fade-rise-delay-2 mt-12 flex flex-wrap gap-4">
                <Button variant="outline" className="min-w-[230px] rounded-none border-[3px] border-emerald-500 px-10 py-6 text-xl font-semibold uppercase tracking-tight text-slate-900 hover:scale-[1.02]" onClick={focusSearch}>Shop Now</Button>
                <Button variant="solid" className="min-w-[230px] rounded-none px-10 py-6 text-xl font-semibold uppercase tracking-tight text-white hover:scale-[1.02]" onClick={() => addToCart(hero)}>Add To Cart</Button>
              </div>
            </div>
            <div className="animate-fade-rise-delay-2 relative flex items-end justify-center">
              {heroPool.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous hero product"
                    className="absolute left-0 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center border border-emerald-300 bg-white/90 text-2xl text-emerald-700 shadow-sm transition-transform hover:scale-105"
                    onClick={() => rotateHero(-1)}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label="Next hero product"
                    className="absolute right-0 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center border border-emerald-300 bg-white/90 text-2xl text-emerald-700 shadow-sm transition-transform hover:scale-105"
                    onClick={() => rotateHero(1)}
                  >
                    ›
                  </button>
                </>
              )}
              <ProductImage product={{ ...(hero || {}), image_url: getProductImage(hero) } as Product} alt={hero?.name || "Laptop product"} className="hero-laptop relative z-10 w-full max-w-3xl object-contain" />
              {heroPool.length > 1 && (
                <div className="absolute -bottom-8 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3">
                  {heroPool.map((item, index) => (
                    <button
                      key={`hero-dot-${item.product_id}`}
                      type="button"
                      aria-label={`Show hero product ${index + 1}`}
                      className="relative h-3 w-10 overflow-hidden rounded-full border border-emerald-300 bg-white/80"
                      onClick={() => {
                        setHeroIndex(index);
                        setHeroTick((current) => current + 1);
                      }}
                    >
                      <span
                      key={`hero-dot-fill-${item.product_id}-${heroTick}-${heroIndex === index ? "active" : "idle"}`}
                        className={`absolute inset-y-0 left-0 rounded-full bg-emerald-600 ${heroIndex === index ? "animate-[hero-fill_5s_linear_forwards]" : "w-0"}`}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <section id="categories" data-section className={`snap-section section-frame ${activeSection === "categories" ? "section-active" : "section-inactive"} section-categories mx-auto w-full max-w-none px-6 py-20 md:px-10`}>
          <div className="mx-auto w-full max-w-7xl">
          <div className="mb-10 max-w-2xl">
            <p className="mb-3 text-sm font-medium uppercase tracking-[0.35em] text-emerald-400">Categories</p>
            <h2 className="text-4xl text-white md:text-5xl" style={{ fontFamily: "var(--font-display)" }}>
              Browse every category in the same premium style.
            </h2>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {categoryCardsWithPlaceholders.map((item) => (
              <article key={item.category} className="template-card category-card overflow-hidden">
                <button
                  type="button"
                  className="block aspect-[4/3] w-full overflow-hidden bg-white/5 text-left"
                  onClick={() => chooseCategory(item.category)}
                  aria-label={`Open ${item.category} catalog`}
                >
                  <img src={(fallback[item.category] || fallback.Electronics)[0]} alt={item.category} className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" />
                </button>
                <div className="p-6">
                  <h3 className="text-3xl text-white" style={{ fontFamily: "var(--font-display)" }}>{item.category}</h3>
                  <p className="mt-3 text-base leading-relaxed text-slate-300">{categoryText[item.category] || categoryText.Electronics}</p>
                  <Button variant="outline" className="mt-6 rounded-none border-2 border-emerald-400 bg-transparent px-6 py-3 text-sm font-semibold uppercase !text-white hover:bg-emerald-500/10 hover:!text-white" onClick={() => chooseCategory(item.category)}>Explore</Button>
                </div>
              </article>
            ))}
          </div>
          </div>
        </section>

        <section id="products" data-section className={`snap-section section-frame ${activeSection === "products" ? "section-active" : "section-inactive"} section-products mx-auto w-full max-w-none px-6 py-20 md:px-10`}>
          <div className="mx-auto w-full max-w-7xl">
          <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="mb-3 text-sm font-medium uppercase tracking-[0.35em] text-emerald-300">Product Catalog</p>
              <h2 className="text-4xl text-white md:text-5xl" style={{ fontFamily: "var(--font-display)" }}>
                Search by brand, explore by category, and browse the full store.
              </h2>
            </div>
            <Button variant="solid" className="w-fit rounded-none px-8 py-4 text-sm uppercase tracking-wide text-white" onClick={() => { setSearch(""); setActiveCategory("All"); }}>
              Reset Filters
            </Button>
          </div>

          <div className="mb-8 grid gap-4 rounded-[1.5rem] border border-white/10 bg-white/6 p-6 backdrop-blur-sm md:grid-cols-[1.3fr_0.7fr] md:items-center">
            <div>
              <label htmlFor="product-search" className="mb-3 block text-sm font-medium uppercase tracking-[0.35em] text-emerald-300">Search Products By Brand Or Name</label>
              <div className="relative">
                <input id="product-search" ref={searchRef} value={search} onChange={(e) => handleHeaderSearch(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") submitSearch(); }} placeholder="Search Asus, HP, Lenovo, MSI..." className="w-full border border-white/12 bg-black/20 py-4 pl-5 pr-12 text-base text-white outline-none transition-colors placeholder:text-slate-500 focus:border-emerald-400" />
                {!!search.trim() && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={clearSearch}
                    className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M6 6l12 12" />
                      <path d="M18 6L6 18" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
            <div>
              <p className="mb-3 text-sm font-medium uppercase tracking-[0.35em] text-emerald-300">Browse Categories</p>
              <div className="flex flex-wrap gap-3">
                <Button variant={activeCategory === "All" ? "solid" : "outline"} className={`rounded-none px-5 py-3 text-xs font-semibold uppercase tracking-wide ${activeCategory === "All" ? "text-white" : "border border-emerald-400 bg-transparent !text-white hover:bg-emerald-400/10 hover:!text-white"}`} onClick={() => chooseCategory("All")}>All</Button>
                {categoryCardsWithPlaceholders.map((item) => (
                  <Button key={item.category} variant={activeCategory === item.category ? "solid" : "outline"} className={`rounded-none px-5 py-3 text-xs font-semibold uppercase tracking-wide ${activeCategory === item.category ? "text-white" : "border border-emerald-400 bg-transparent !text-white hover:bg-emerald-400/10 hover:!text-white"}`} onClick={() => chooseCategory(item.category)}>
                    {item.category}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <div className="mb-6 flex items-center justify-end text-sm uppercase tracking-[0.3em] text-slate-400">
            <span>Page {page} of {totalPages}</span>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {paged.map((product) => (
              <article key={product.product_id} className="template-card product-card flex h-full flex-col">
                <div className="aspect-[5/4] overflow-hidden bg-white/6"><ProductImage product={{ ...product, image_url: getProductImage(product) }} alt={product.name} className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" /></div>
                <div className="flex flex-1 flex-col p-6">
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="max-w-[14ch] text-3xl leading-tight text-white" style={{ fontFamily: "var(--font-display)" }}>{product.name}</h3>
                    <span className="text-lg font-semibold text-emerald-300">{formatPrice(product.price)}</span>
                  </div>
                  {getStockLabel(product, "card") && (
                    <p className={`mt-3 text-sm uppercase tracking-wide ${getStockLabel(product, "card")?.className}`}>
                      {getStockLabel(product, "card")?.text}
                    </p>
                  )}
                  <p className="mt-4 flex-1 text-base leading-relaxed text-slate-300">{getProductComment(product)}</p>
                  <div className="mt-8 flex gap-3">
                    <Button variant="outline" className="flex-1 rounded-none border-2 border-emerald-400 bg-transparent px-4 py-3 text-sm font-semibold uppercase !text-white hover:bg-emerald-400/10 hover:!text-white" onClick={() => openProduct(product)}>Details</Button>
                    <Button variant="solid" className="flex-1 rounded-none px-4 py-3 text-sm font-semibold uppercase text-white" onClick={() => addToCart(product)} disabled={Number(product.stock ?? 0) <= 0}>
                      {Number(product.stock ?? 0) <= 0 ? "Unavailable" : "Add To Cart"}
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {activeCategory === "Printer" && !!printerAccessoryProducts.length && (
            <div className="mt-10 rounded-[1.5rem] border border-emerald-400/20 bg-white/6 p-6 backdrop-blur-sm">
              <div className="mb-6 flex items-end justify-between gap-4">
                <div>
                  <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-300">Printer Essentials</p>
                  <h3 className="mt-2 text-3xl text-white" style={{ fontFamily: "var(--font-display)" }}>
                    Recommended printer accessories
                  </h3>
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
                    Ink and print accessories that pair naturally with the printer catalog you are browsing.
                  </p>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {printerAccessoryProducts.map((product) => (
                  <article key={`printer-accessory-${product.product_id}`} className="template-card product-card flex h-full flex-col">
                    <div className="aspect-[5/4] overflow-hidden bg-white/6">
                      <ProductImage product={{ ...product, image_url: getProductImage(product) }} alt={product.name} className="h-full w-full object-cover" />
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <h4 className="text-2xl leading-tight text-white" style={{ fontFamily: "var(--font-display)" }}>{product.name}</h4>
                      <p className="mt-3 flex-1 text-sm leading-relaxed text-slate-300">{getProductComment(product)}</p>
                      <div className="mt-5 flex items-center justify-between gap-3">
                        <span className="text-base font-semibold text-emerald-300">{formatPrice(product.price)}</span>
                        <Button variant="outline" className="rounded-none border-2 border-emerald-400 bg-transparent px-4 py-2 text-xs font-semibold uppercase !text-white hover:bg-emerald-400/10 hover:!text-white" onClick={() => openProduct(product)}>
                          View
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {!paged.length && <div className="template-card mt-6 border border-white/10 bg-white/6 px-8 py-10 text-center text-slate-300">No products matched your search. Try another brand name or category.</div>}

          <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
            <Button variant="outline" className="rounded-none border border-emerald-400 bg-transparent px-5 py-3 text-xs font-semibold uppercase tracking-wide !text-white hover:bg-emerald-400/10 hover:!text-white" onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
            {Array.from({ length: Math.min(totalPages, 6) }, (_, i) => i + 1).map((n) => (
              <Button key={n} variant={page === n ? "solid" : "outline"} className={`rounded-none px-5 py-3 text-xs font-semibold uppercase tracking-wide ${page === n ? "text-white" : "border border-emerald-400 bg-transparent !text-white hover:bg-emerald-400/10 hover:!text-white"}`} onClick={() => setPage(n)}>{n}</Button>
            ))}
            {totalPages > 6 && <Button variant={page === totalPages ? "solid" : "outline"} className={`rounded-none px-5 py-3 text-xs font-semibold uppercase tracking-wide ${page === totalPages ? "text-white" : "border border-emerald-400 bg-transparent !text-white hover:bg-emerald-400/10 hover:!text-white"}`} onClick={() => setPage(totalPages)}>{totalPages}</Button>}
            <Button variant="outline" className="rounded-none border border-emerald-400 bg-transparent px-5 py-3 text-xs font-semibold uppercase tracking-wide !text-white hover:bg-emerald-400/10 hover:!text-white" onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Next</Button>
          </div>

          </div>
        </section>

        <section id="deals" data-section className={`snap-section section-frame ${activeSection === "deals" ? "section-active" : "section-inactive"} mx-auto w-full max-w-7xl px-6 py-16 md:px-10`}>
          <div className="grid gap-10 overflow-hidden rounded-[2rem] bg-slate-100 px-8 py-10 md:grid-cols-[1.1fr_0.9fr] md:px-12 md:py-14">
            <div className="max-w-2xl">
              <p className="mb-3 text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Special Offer</p>
              <h2 className="text-4xl leading-tight text-slate-900 md:text-5xl" style={{ fontFamily: "var(--font-display)" }}>{dealCopy.title}</h2>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-500">
                {dealCopy.body} Use <span className="font-semibold text-emerald-700">{activeDealCoupon.code}</span> for <span className="font-semibold text-emerald-600">{activeDealCoupon.discount}% off</span> at checkout.
              </p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {dealCopy.points.map((item) => <div key={item} className="border border-slate-200 bg-white px-4 py-4 text-sm font-medium uppercase tracking-wide text-slate-700">{item}</div>)}
              </div>
            </div>
            <div className="flex items-center justify-center">
              <div className="relative w-full max-w-md">
                <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-200/70" />
                {dealPool.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous offer product"
                      className="absolute -left-4 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-emerald-300 bg-white/90 text-2xl text-emerald-700 shadow-sm transition-transform hover:scale-105"
                      onClick={() => rotateDeal(-1)}
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      aria-label="Next offer product"
                      className="absolute -right-4 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-emerald-300 bg-white/90 text-2xl text-emerald-700 shadow-sm transition-transform hover:scale-105"
                      onClick={() => rotateDeal(1)}
                    >
                      ›
                    </button>
                  </>
                )}
                <div
                  key={`deal-product-${dealProduct?.product_id}-${dealIndex}`}
                  className="deal-fade relative z-10"
                >
                  <ProductImage
                    product={{ ...(dealProduct || {}), image_url: getProductImage(dealProduct) } as Product}
                    alt={dealProduct?.name || "Premium product offer"}
                    className="w-full object-contain drop-shadow-[0_24px_35px_rgba(15,23,42,0.18)]"
                  />
                </div>
                {dealPool.length > 1 && (
                  <div className="mt-6 flex items-center justify-center gap-2">
                    {dealPool.map((item, index) => (
                      <button
                        key={`deal-dot-${item.product_id}`}
                        type="button"
                        aria-label={`Show offer product ${index + 1}`}
                        className={`h-2.5 w-2.5 rounded-full transition-all ${
                          index === dealIndex ? "bg-emerald-600 scale-110" : "bg-emerald-200"
                        }`}
                        onClick={() => setDealIndex(index)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section id="contact" data-section className={`snap-section section-frame ${activeSection === "contact" ? "section-active" : "section-inactive"} mx-auto w-full max-w-7xl px-6 py-16 md:px-10`}>
          <div className="grid gap-8 border-t border-slate-200 py-12 md:grid-cols-[1fr_auto] md:items-end">
            <div className="max-w-2xl">
              <p className="mb-3 text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Reach Us</p>
              <h2 className="text-4xl text-slate-900 md:text-5xl" style={{ fontFamily: "var(--font-display)" }}>Let&apos;s build your ideal electronics setup.</h2>
              <p className="mt-4 text-lg leading-relaxed text-slate-500">Premium devices, cleaner interface, and a storefront aesthetic inspired directly by your template. Mail us for demos, custom orders, and partnerships.</p>
            </div>
            <div className="flex flex-col gap-3 text-left md:text-right">
              <a href="mailto:hello@voltstore.com" className="text-lg font-medium text-slate-900 transition-colors hover:text-emerald-700">hello@voltstore.com</a>
              <span className="text-base text-slate-500">Dhanbad, Jharkhand, India</span>
              <Button variant="solid" className="mt-3 rounded-none px-8 py-4 text-sm uppercase tracking-wide text-white" onClick={() => setToast("Sales team contact request ready")}>Contact Sales</Button>
            </div>
          </div>
        </section>

        {authOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-8">
            <div className="template-card w-full max-w-2xl bg-white p-6 md:p-8">
              <div className="mb-6 flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">User Account</p>
                  <h3 className="mt-2 text-4xl text-slate-900" style={{ fontFamily: "var(--font-display)" }}>
                    {authMode === "signup" ? "Create your account" : "Sign in to your account"}
                  </h3>
                </div>
                <button type="button" className="text-sm text-slate-500" onClick={() => setAuthOpen(false)}>Close</button>
              </div>

              <div className="mb-6 flex gap-3">
                <Button variant={authMode === "signin" ? "solid" : "outline"} className="rounded-none px-6 py-3 text-sm uppercase tracking-wide" onClick={() => { setAuthMode("signin"); setAuthError(""); }}>Sign In</Button>
                <Button variant={authMode === "signup" ? "solid" : "outline"} className="rounded-none px-6 py-3 text-sm uppercase tracking-wide" onClick={() => { setAuthMode("signup"); setAuthError(""); }}>Sign Up</Button>
              </div>

              {authMode === "signup" ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <input value={authForm.first_name} onChange={(e) => setAuthForm((current) => ({ ...current, first_name: e.target.value }))} placeholder="First name" className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500" />
                  <input value={authForm.last_name} onChange={(e) => setAuthForm((current) => ({ ...current, last_name: e.target.value }))} placeholder="Last name" className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500" />
                  <input value={authForm.email} onChange={(e) => setAuthForm((current) => ({ ...current, email: e.target.value }))} placeholder="Email" className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500 md:col-span-2" />
                  <select value={authForm.country_code} onChange={(e) => setAuthForm((current) => ({ ...current, country_code: e.target.value }))} className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500">
                    {countryCodes.map((option) => <option key={`signup-${option.label}`} value={option.value}>{option.label}</option>)}
                  </select>
                  <input value={authForm.phone_number} onChange={(e) => setAuthForm((current) => ({ ...current, phone_number: e.target.value.replace(/\D/g, "").slice(0, 10) }))} placeholder="10-digit phone number" className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500" />
                  <input type="password" value={authForm.password} onChange={(e) => setAuthForm((current) => ({ ...current, password: e.target.value }))} placeholder="Password" className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500 md:col-span-2" />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex gap-3">
                    <Button variant={loginForm.mode === "email" ? "solid" : "outline"} className="rounded-none px-6 py-3 text-sm uppercase tracking-wide" onClick={() => setLoginForm((current) => ({ ...current, mode: "email" }))}>Email</Button>
                    <Button variant={loginForm.mode === "phone" ? "solid" : "outline"} className="rounded-none px-6 py-3 text-sm uppercase tracking-wide" onClick={() => setLoginForm((current) => ({ ...current, mode: "phone" }))}>Phone</Button>
                  </div>
                  {loginForm.mode === "email" ? (
                    <input value={loginForm.email} onChange={(e) => setLoginForm((current) => ({ ...current, email: e.target.value }))} placeholder="Email" className="w-full border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500" />
                  ) : (
                    <div className="grid gap-4 md:grid-cols-[0.45fr_0.55fr]">
                      <select value={loginForm.country_code} onChange={(e) => setLoginForm((current) => ({ ...current, country_code: e.target.value }))} className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500">
                        {countryCodes.map((option) => <option key={`signin-${option.label}`} value={option.value}>{option.label}</option>)}
                      </select>
                      <input value={loginForm.phone_number} onChange={(e) => setLoginForm((current) => ({ ...current, phone_number: e.target.value.replace(/\D/g, "").slice(0, 10) }))} placeholder="10-digit phone number" className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500" />
                    </div>
                  )}
                  <input type="password" value={loginForm.password} onChange={(e) => setLoginForm((current) => ({ ...current, password: e.target.value }))} placeholder="Password" className="w-full border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500" />
                </div>
              )}

              {authError && <p className="mt-4 text-sm font-medium text-red-600">{authError}</p>}
              <div className="mt-6 flex flex-wrap gap-3">
                <Button variant="solid" className="rounded-none px-8 py-4 text-sm uppercase tracking-wide text-white" onClick={authMode === "signup" ? submitSignup : submitSignin} disabled={authLoading}>
                  {authLoading ? "Please wait..." : authMode === "signup" ? "Create Account" : "Sign In"}
                </Button>
                {currentUser && (
                  <Button variant="outline" className="rounded-none px-8 py-4 text-sm uppercase tracking-wide" onClick={() => setCurrentUser(null)}>
                    Sign Out
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {userPanelOpen && currentUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 py-8">
            <div className="template-card max-h-[90vh] w-full max-w-5xl overflow-auto bg-white p-6 md:p-8">
              <div className="mb-6 flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">User Account</p>
                  <h3 className="mt-2 text-4xl text-slate-900" style={{ fontFamily: "var(--font-display)" }}>
                    {currentUser.first_name} {currentUser.last_name}
                  </h3>
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    className="rounded-none px-5 py-3 text-xs uppercase tracking-wide"
                    onClick={() => {
                      setCurrentUser(null);
                      setUserPanelOpen(false);
                    }}
                  >
                    Logout
                  </Button>
                  <button type="button" className="text-sm text-slate-500" onClick={() => setUserPanelOpen(false)}>Close</button>
                </div>
              </div>

              <div className="mb-8 grid gap-4 rounded-[1.25rem] bg-slate-50 p-5 md:grid-cols-2">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Email</p>
                  <p className="mt-2 text-base font-semibold text-slate-900">{currentUser.email}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Phone</p>
                  <p className="mt-2 text-base font-semibold text-slate-900">{currentUser.country_code} {currentUser.phone_number}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">User ID</p>
                  <p className="mt-2 text-base font-semibold text-slate-900">#{currentUser.user_id}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Joined</p>
                  <p className="mt-2 text-base font-semibold text-slate-900">{formatDate(currentUser.created_at)}</p>
                </div>
              </div>

              <div className="mb-4 flex items-center justify-between">
                <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Past Transactions</p>
                <Button variant="outline" className="rounded-none px-5 py-3 text-xs uppercase tracking-wide" onClick={() => setCurrentUser(null)}>
                  Sign Out
                </Button>
              </div>

              {userOrdersLoading ? (
                <p className="text-sm text-slate-500">Loading your orders...</p>
              ) : userOrdersError ? (
                <p className="text-sm font-medium text-red-600">{userOrdersError}</p>
              ) : userOrders.length ? (
                <div className="space-y-6">
                  {userOrders.map((order) => (
                    <div key={`user-order-${order.order_id}`} className="template-card bg-white p-5">
                      <div className="mb-4 grid gap-4 border-b border-slate-200 pb-4 md:grid-cols-4">
                        <div>
                          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Transaction ID</p>
                          <p className="mt-2 text-base font-semibold text-slate-900">#{order.order_id}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Order Date</p>
                          <p className="mt-2 text-base font-semibold text-slate-900">{formatDate(order.created_at || order.date)}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Status</p>
                          <p className="mt-2 text-base font-semibold text-emerald-700">{order.status}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Total</p>
                          <p className="mt-2 text-base font-semibold text-emerald-700">{formatPrice(order.total_amount)}</p>
                        </div>
                      </div>
                      <div className="mb-4 flex justify-end">
                        <Button variant="outline" className="rounded-none px-5 py-3 text-xs uppercase tracking-wide" onClick={() => openReceipt(order.order_id)}>
                          Show Receipt
                        </Button>
                      </div>

                      <div className="space-y-4">
                        {order.items?.map((item) => (
                          <div key={`user-order-item-${order.order_id}-${item.item_id}`} className="grid gap-4 rounded-[1rem] border border-slate-200 p-4 md:grid-cols-[96px_1fr_auto] md:items-center">
                            <ProductImage product={{ ...item, image_url: getProductImage(item as unknown as Product) } as Product} alt={item.name} className="h-24 w-24 object-cover" />
                            <div className="min-w-0">
                              <p className="text-lg font-semibold text-slate-900">{item.name}</p>
                              {buildSpecsLine(item) && (
                                <p className="mt-2 text-sm leading-relaxed text-slate-500">{buildSpecsLine(item)}</p>
                              )}
                              <p className="mt-2 text-xs uppercase tracking-wide text-slate-400">Qty {item.quantity}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Price</p>
                              <p className="mt-2 text-base font-semibold text-emerald-700">{formatPrice(item.price)}</p>
                              <div className="mt-3">
                                {isDeliveredStatus(order.status) ? (
                                  <Button
                                    variant="outline"
                                    className="rounded-none px-3 py-2 text-[11px] uppercase tracking-wide"
                                    onClick={() => {
                                      setReviewFromUserPanel(true);
                                      setReviewForm({
                                        order_id: String(order.order_id),
                                        reviewer_name: `${currentUser.first_name || ""} ${currentUser.last_name || ""}`.trim(),
                                        rating: 5,
                                        review_text: "",
                                      });
                                      setSelected(item as unknown as Product);
                                      setUserPanelOpen(false);
                                    }}
                                  >
                                    Add Review
                                  </Button>
                                ) : (
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-600">Review after delivery</p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No past transactions found for this account yet.</p>
              )}
            </div>
          </div>
        )}

        {adminOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 py-8">
            <div className="template-card max-h-[90vh] w-full max-w-6xl overflow-auto bg-white p-6 md:p-8">
              <div className="mb-6 flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Admin Panel</p>
                  <h3 className="mt-2 text-4xl text-slate-900" style={{ fontFamily: "var(--font-display)" }}>
                    Orders and stock overview
                  </h3>
                </div>
                <div className="flex items-center gap-3">
                  {adminAuthenticated && (
                    <Button
                      variant="outline"
                      className="rounded-none px-5 py-3 text-xs uppercase tracking-wide"
                      onClick={() => {
                        setAdminAuthenticated(false);
                        setAdminDashboard(null);
                        setAdminCredentials({ username: "", password: "" });
                        setAdminOpen(false);
                      }}
                    >
                      Logout
                    </Button>
                  )}
                  <button type="button" className="text-sm text-slate-500" onClick={() => setAdminOpen(false)}>Close</button>
                </div>
              </div>

              {!adminAuthenticated ? (
                <div className="max-w-xl space-y-4">
                  <input value={adminCredentials.username} onChange={(e) => setAdminCredentials((current) => ({ ...current, username: e.target.value }))} placeholder="Admin username" className="w-full border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500" />
                  <input type="password" value={adminCredentials.password} onChange={(e) => setAdminCredentials((current) => ({ ...current, password: e.target.value }))} placeholder="Admin password" className="w-full border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500" />
                  {adminError && <p className="text-sm font-medium text-red-600">{adminError}</p>}
                  <Button variant="solid" className="rounded-none px-8 py-4 text-sm uppercase tracking-wide text-white" onClick={submitAdminLogin} disabled={adminLoading}>
                    {adminLoading ? "Checking..." : "Open Admin Panel"}
                  </Button>
                </div>
              ) : (
                <div className="space-y-8">
                  <div>
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Analytics</p>
                      <div className="flex flex-wrap gap-2">
                        {([
                          ["today", "Today"],
                          ["week", "Week"],
                          ["month", "Month"],
                          ["year", "Year"],
                          ["all", "All"],
                        ] as const).map(([value, label]) => (
                          <Button
                            key={`admin-period-${value}`}
                            variant={adminPeriod === value ? "solid" : "outline"}
                            className="rounded-none px-4 py-2 text-xs uppercase tracking-wide"
                            onClick={() => setAdminPeriod(value)}
                          >
                            {label}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <div className="mb-4 grid gap-4 rounded-[1rem] bg-slate-50 p-5 lg:grid-cols-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Jump To Any Date</p>
                        <div className="mt-3 flex gap-2">
                          <input
                            type="date"
                            value={adminSelectedDate}
                            onChange={(e) => setAdminSelectedDate(e.target.value)}
                            className="w-full border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
                          />
                          <Button variant="outline" className="rounded-none px-4 py-2 text-xs uppercase tracking-wide" onClick={() => applyAdminDateFilter("date")}>
                            View Day
                          </Button>
                        </div>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Check Whole Month</p>
                        <div className="mt-3 flex gap-2">
                          <input
                            type="month"
                            value={adminSelectedMonth}
                            onChange={(e) => setAdminSelectedMonth(e.target.value)}
                            className="w-full border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
                          />
                          <Button variant="outline" className="rounded-none px-4 py-2 text-xs uppercase tracking-wide" onClick={() => applyAdminDateFilter("month_custom")}>
                            View Month
                          </Button>
                        </div>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Check Full Year</p>
                        <div className="mt-3 flex gap-2">
                          <input
                            type="number"
                            min="2020"
                            max="2100"
                            value={adminSelectedYear}
                            onChange={(e) => setAdminSelectedYear(e.target.value)}
                            className="w-full border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500"
                          />
                          <Button variant="outline" className="rounded-none px-4 py-2 text-xs uppercase tracking-wide" onClick={() => applyAdminDateFilter("year_custom")}>
                            View Year
                          </Button>
                        </div>
                      </div>
                    </div>
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="rounded-[1rem] bg-slate-50 p-5">
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Units Sold</p>
                        <p className="mt-4 text-3xl font-semibold text-slate-900">{adminDashboard?.analytics.sales_summary.total_units_sold ?? 0}</p>
                        <p className="mt-2 text-xs uppercase tracking-wide text-slate-400">{adminDashboard?.analytics.period_label || adminDashboard?.analytics.period || adminPeriod}</p>
                        <p className={`mt-2 text-sm font-semibold ${Number(adminDashboard?.analytics.growth?.units_pct ?? 0) >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                          {formatPercentDelta(adminDashboard?.analytics.growth?.units_pct)} vs previous period
                        </p>
                      </div>
                      <div className="rounded-[1rem] bg-slate-50 p-5">
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Stock Health</p>
                        <div className="mt-4 space-y-3 text-sm">
                          <div className="flex items-center justify-between"><span className="text-slate-500">Out of stock</span><span className="font-semibold text-red-600">{adminDashboard?.analytics.stock_health.out_of_stock ?? 0}</span></div>
                          <div className="flex items-center justify-between"><span className="text-slate-500">Low stock</span><span className="font-semibold text-amber-600">{adminDashboard?.analytics.stock_health.low_stock ?? 0}</span></div>
                          <div className="flex items-center justify-between"><span className="text-slate-500">Healthy stock</span><span className="font-semibold text-emerald-600">{adminDashboard?.analytics.stock_health.healthy_stock ?? 0}</span></div>
                        </div>
                      </div>
                      <div className="rounded-[1rem] bg-slate-50 p-5">
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Sales Snapshot</p>
                        <div className="mt-4 space-y-3 text-sm">
                          <div className="flex items-center justify-between"><span className="text-slate-500">Orders</span><span className="font-semibold text-slate-900">{adminDashboard?.analytics.sales_summary.total_orders ?? 0}</span></div>
                          <div className="flex items-center justify-between"><span className="text-slate-500">Revenue</span><span className="font-semibold text-emerald-700">{formatPrice(adminDashboard?.analytics.sales_summary.total_revenue ?? 0)}</span></div>
                        </div>
                        <p className={`mt-4 text-sm font-semibold ${Number(adminDashboard?.analytics.growth?.revenue_pct ?? 0) >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                          {formatPercentDelta(adminDashboard?.analytics.growth?.revenue_pct)} revenue vs previous period
                        </p>
                      </div>
                      <div className="rounded-[1rem] bg-slate-50 p-5 md:col-span-3">
                        <div className="mb-4 flex items-center justify-between">
                          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Sales Trend</p>
                          <p className="text-xs uppercase tracking-wide text-slate-400">
                            {adminDashboard?.analytics.period === "date" || adminDashboard?.analytics.period === "today"
                              ? "Hour by hour"
                              : adminDashboard?.analytics.period === "month" || adminDashboard?.analytics.period === "month_custom" || adminDashboard?.analytics.period === "week"
                                ? "Day by day"
                                : adminDashboard?.analytics.period === "year" || adminDashboard?.analytics.period === "year_custom"
                                  ? "Month by month"
                                  : "Year by year"}
                          </p>
                        </div>
                        <div className="grid gap-5 lg:grid-cols-2">
                          <div>
                            <p className="mb-3 text-xs uppercase tracking-[0.3em] text-slate-400">Units Sold</p>
                            <div className="flex h-48 items-end gap-2 rounded-[1rem] bg-white px-4 py-5">
                              {adminSeries.length ? adminSeries.map((point) => (
                                <div key={`units-${point.label}`} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2">
                                  <div
                                    className="w-full rounded-t-md bg-emerald-500/85 transition-all"
                                    style={{ height: `${Math.max(8, (Number(point.units_sold) / adminMaxUnits) * 140)}px` }}
                                    title={`${point.label}: ${point.units_sold} units`}
                                  />
                                  <span className="text-[10px] uppercase tracking-wide text-slate-400">{point.label}</span>
                                </div>
                              )) : <p className="text-sm text-slate-500">No sales data for this selection.</p>}
                            </div>
                          </div>
                          <div>
                            <p className="mb-3 text-xs uppercase tracking-[0.3em] text-slate-400">Revenue (Rs)</p>
                            <div className="flex h-48 items-end gap-2 rounded-[1rem] bg-white px-4 py-5">
                              {adminSeries.length ? adminSeries.map((point) => (
                                <div key={`revenue-${point.label}`} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2">
                                  <div
                                    className="w-full rounded-t-md bg-slate-900/85 transition-all"
                                    style={{ height: `${Math.max(8, (Number(point.revenue) / adminMaxRevenue) * 140)}px` }}
                                    title={`${point.label}: ${formatPrice(point.revenue)}`}
                                  />
                                  <span className="text-[10px] uppercase tracking-wide text-slate-400">{point.label}</span>
                                </div>
                              )) : <p className="text-sm text-slate-500">No revenue data for this selection.</p>}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="rounded-[1rem] bg-slate-50 p-5 md:col-span-3">
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Top Selling Categories</p>
                        <div className="mt-4 grid gap-3 md:grid-cols-2">
                          {adminDashboard?.analytics.category_sales.map((item) => (
                            <div key={`cat-analytics-${item.category}`} className="border border-slate-200 bg-white px-4 py-3">
                              <p className="font-semibold text-slate-900">{item.category}</p>
                              <p className="mt-1 text-xs uppercase tracking-wide text-slate-400">{item.units_sold} units sold</p>
                              <p className="mt-2 text-sm font-semibold text-emerald-700">{formatPrice(item.revenue)}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr]">
                      <div className="rounded-[1rem] bg-slate-50 p-5">
                        <p className="mb-4 text-xs uppercase tracking-[0.3em] text-slate-400">Products Sold In Selected Range</p>
                        <div className="space-y-3">
                          {adminDashboard?.analytics.top_products.map((item) => (
                            <div key={`top-product-${item.product_id}`} className="border border-slate-200 bg-white px-4 py-3">
                              <p className="font-semibold text-slate-900">{item.name}</p>
                              <p className="mt-1 text-xs uppercase tracking-wide text-slate-400">{item.category} • {item.units_sold} units</p>
                              <p className="mt-2 text-sm font-semibold text-emerald-700">{formatPrice(item.revenue)}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="rounded-[1rem] bg-slate-50 p-5">
                        <p className="mb-4 text-xs uppercase tracking-[0.3em] text-slate-400">Apriori Recommendation Rules</p>
                        <div className="space-y-3">
                          {adminDashboard?.analytics.apriori_rules.map((rule, index) => (
                            <div key={`rule-${index}`} className="border border-slate-200 bg-white px-4 py-3">
                              <p className="font-semibold text-slate-900">{rule.product_name}</p>
                              <p className="mt-1 text-sm text-slate-500">Frequently bought with {rule.recommended_name}</p>
                              <div className="mt-2 flex flex-wrap gap-3 text-xs uppercase tracking-wide text-slate-400">
                                <span>Confidence {(Number(rule.confidence) * 100).toFixed(0)}%</span>
                                <span>Lift {Number(rule.lift).toFixed(2)}</span>
                                <span>Support {(Number(rule.support) * 100).toFixed(1)}%</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Transaction Records</p>
                      <Button variant="outline" className="rounded-none px-5 py-3 text-xs uppercase tracking-wide" onClick={() => { setAdminAuthenticated(false); setAdminDashboard(null); setAdminCredentials({ username: "", password: "" }); }}>
                        Log Out
                      </Button>
                    </div>
                    <div className="max-h-[60vh] overflow-auto border border-slate-200">
                      <table className="min-w-full border-collapse text-sm">
                        <thead className="bg-slate-50">
                          <tr className="text-left text-slate-500">
                            <th className="px-4 py-3">Order</th>
                            <th className="px-4 py-3">Customer</th>
                            <th className="px-4 py-3">Date</th>
                            <th className="px-4 py-3">Items</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Action</th>
                            <th className="px-4 py-3">Total</th>
                            <th className="px-4 py-3">Receipt</th>
                          </tr>
                        </thead>
                        <tbody>
                          {adminDashboard?.orders.map((order) => (
                            <tr key={`admin-order-${order.order_id}`} className="border-t border-slate-200 text-slate-700">
                              <td className="px-4 py-3 font-semibold">#{order.order_id}</td>
                              <td className="px-4 py-3">
                                <div>{order.customer_name || "Guest checkout"}</div>
                                <div className="text-xs text-slate-400">
                                  {order.customer_mobile || order.customer_email || "No direct contact saved"}
                                </div>
                              </td>
                              <td className="px-4 py-3">{formatDate(order.created_at || order.date)}</td>
                              <td className="px-4 py-3">{order.item_count}</td>
                              <td className="px-4 py-3">{order.status}</td>
                              <td className="px-4 py-3">
                                {isDeliveredStatus(order.status) ? (
                                  <span className="text-xs font-semibold uppercase tracking-wide text-emerald-600">Delivered</span>
                                ) : String(order.status || "").trim().toUpperCase() === "CANCELLED" ? (
                                  <span className="text-xs font-semibold uppercase tracking-wide text-red-600">Cancelled</span>
                                ) : (
                                  <div className="flex flex-wrap gap-2">
                                    <Button
                                      variant="outline"
                                      className="rounded-none px-3 py-2 text-[11px] uppercase tracking-wide"
                                      onClick={() => markOrderDelivered(order.order_id)}
                                      disabled={adminLoading}
                                    >
                                      Mark Delivered
                                    </Button>
                                    <Button
                                      variant="outline"
                                      className="rounded-none border-red-300 px-3 py-2 text-[11px] uppercase tracking-wide text-red-700 hover:bg-red-50"
                                      onClick={() => cancelOrder(order.order_id)}
                                      disabled={adminLoading}
                                    >
                                      Cancel
                                    </Button>
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 font-semibold text-emerald-700">{formatPrice(order.total_amount)}</td>
                              <td className="px-4 py-3">
                                <Button variant="outline" className="rounded-none px-3 py-2 text-[11px] uppercase tracking-wide" onClick={() => openReceipt(order.order_id)}>
                                  Show Receipt
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <p className="mb-4 text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Stock Table</p>
                    <div className="max-h-[60vh] overflow-auto border border-slate-200">
                      <table className="min-w-full border-collapse text-sm">
                        <thead className="bg-slate-50">
                          <tr className="text-left text-slate-500">
                            <th className="px-4 py-3">ID</th>
                            <th className="px-4 py-3">Product</th>
                            <th className="px-4 py-3">Category</th>
                            <th className="px-4 py-3">Stock</th>
                            <th className="px-4 py-3">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {adminDashboard?.inventory.map((item) => (
                            <tr key={`admin-stock-${item.product_id}`} className="border-t border-slate-200 text-slate-700">
                              <td className="px-4 py-3">{item.product_id}</td>
                              <td className="px-4 py-3">{item.name}</td>
                              <td className="px-4 py-3">{item.category}</td>
                              <td className={`px-4 py-3 font-semibold ${Number(item.stock) <= 0 ? "text-red-600" : Number(item.stock) <= 3 ? "text-amber-600" : "text-emerald-600"}`}>
                                {item.stock}
                              </td>
                              <td className="px-4 py-3">
                                <Button
                                  variant="outline"
                                  className="rounded-none px-3 py-2 text-[11px] uppercase tracking-wide"
                                  onClick={() => increaseStockByOne(item.product_id)}
                                  disabled={adminLoading}
                                >
                                  +1 Stock
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
                </div>
              )}
            </div>
          </div>
        )}

        {selected && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 py-8">
            <button
              type="button"
              aria-label="Close product details"
              className="absolute inset-0"
              onClick={() => setSelected(null)}
            />
            <div className="template-card relative z-10 max-h-[90vh] w-full max-w-5xl overflow-auto bg-white p-6 md:p-8">
              <div className="mb-6 flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Product Details</p>
                  <h3 className="mt-2 text-4xl leading-tight text-slate-900 md:text-5xl" style={{ fontFamily: "var(--font-display)" }}>
                    {selected.name}
                  </h3>
                </div>
                <button type="button" className="text-sm text-slate-500" onClick={() => setSelected(null)}>Close</button>
              </div>

              <div className="grid gap-8 md:grid-cols-[0.9fr_1.1fr]">
                <div className="overflow-hidden bg-slate-100">
                  <ProductImage product={{ ...selected, image_url: getProductImage(selected) }} alt={selected.name} className="h-full w-full object-cover" />
                </div>
                <div className="flex flex-col">
                  <p className="text-lg leading-relaxed text-slate-500">{getProductComment(selected)}</p>
                  <div className="mt-5 flex flex-wrap items-center gap-4">
                    <span className="text-2xl font-semibold text-emerald-700">{formatPrice(selected.price)}</span>
                    <span className="border border-slate-200 px-4 py-2 text-sm uppercase tracking-wide text-slate-600">{selected.category}</span>
                  </div>
                  {getStockLabel(selected) && (
                    <p className={`mt-4 text-sm uppercase tracking-wide ${getStockLabel(selected)?.className}`}>
                      {getStockLabel(selected)?.text}
                    </p>
                  )}

                  <div className="mt-6 rounded-[1.25rem] bg-slate-50 p-5">
                    <p className="mb-4 text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Specifications</p>
                    <div className="space-y-3">
                      {getSpecRows(selected).map(([label, value]) => (
                        <div key={`${selected.product_id}-${label}`} className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3 text-sm">
                          <span className="uppercase tracking-wide text-slate-400">{label}</span>
                          <span className="max-w-[65%] text-right font-medium text-slate-900">{value}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-3">
                    <Button
                      variant="solid"
                      className="rounded-none px-6 py-3 text-sm font-semibold uppercase tracking-wide text-white"
                      onClick={() => addToCart(selected)}
                      disabled={Number(selected.stock ?? 0) <= 0}
                    >
                      {Number(selected.stock ?? 0) <= 0 ? "Unavailable" : "Add To Cart"}
                    </Button>
                    <Button
                      variant="outline"
                      className="rounded-none border-2 border-emerald-500 bg-transparent px-6 py-3 text-sm font-semibold uppercase tracking-wide text-slate-900 hover:bg-emerald-50"
                      onClick={() => scrollTo("contact")}
                    >
                      Ask About This
                    </Button>
                  </div>
                </div>
              </div>

              <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
                <div className="rounded-[1.25rem] bg-slate-50 p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Customer Reviews</p>
                    <span className="text-sm font-semibold text-slate-500">{reviews.length} review{reviews.length === 1 ? "" : "s"}</span>
                  </div>
                  {reviewsLoading ? (
                    <p className="text-sm text-slate-500">Loading reviews...</p>
                  ) : reviews.length ? (
                    <div className="space-y-4">
                      {reviews.map((review) => (
                        <div key={review.review_id} className="border border-slate-200 bg-white p-4">
                          <div className="flex items-center justify-between gap-4">
                            <div>
                              <p className="font-semibold text-slate-900">{review.reviewer_name || "Verified Buyer"}</p>
                              <p className="text-xs uppercase tracking-wide text-slate-400">Order #{review.order_id}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-base font-semibold text-amber-500">{renderStars(review.rating)}</p>
                              <p className="text-xs text-slate-400">{formatDate(review.created_at)}</p>
                            </div>
                          </div>
                          <p className="mt-3 text-sm leading-relaxed text-slate-600">{review.review_text}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500">No reviews yet for this product.</p>
                  )}
                </div>

                <div className="rounded-[1.25rem] bg-slate-50 p-5">
                  <p className="mb-4 text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Review This Product</p>
                  {!currentUser ? (
                    <p className="text-sm text-slate-600">Sign in, open your User Panel, and review from delivered orders only.</p>
                  ) : !reviewFromUserPanel ? (
                    <p className="text-sm text-slate-600">To add a review, use <span className="font-semibold">User Panel &rarr; Past Transactions &rarr; Add Review</span>.</p>
                  ) : !eligibleReviewOrders.length ? (
                    <p className="text-sm text-slate-600">No delivered order found for this product in your account yet.</p>
                  ) : (
                    <div className="space-y-4">
                      <select
                        value={reviewForm.order_id}
                        onChange={(e) => setReviewForm((current) => ({ ...current, order_id: e.target.value.replace(/\D/g, "") }))}
                        className="w-full border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500"
                      >
                        {eligibleReviewOrders.map((order) => (
                          <option key={`review-order-${order.order_id}`} value={order.order_id}>
                            Order #{order.order_id} ({formatDate(order.created_at || order.date)})
                          </option>
                        ))}
                      </select>
                      <input
                        value={reviewForm.reviewer_name}
                        onChange={(e) => setReviewForm((current) => ({ ...current, reviewer_name: e.target.value }))}
                        placeholder="Your name"
                        className="w-full border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500"
                      />
                      <div>
                        <p className="mb-2 text-xs uppercase tracking-[0.3em] text-slate-400">Rating</p>
                        <div className="flex flex-wrap gap-2">
                          {Array.from({ length: 5 }, (_, index) => index + 1).map((rating) => (
                            <button
                              key={`rating-${rating}`}
                              type="button"
                              className={`rounded-none border px-4 py-2 text-sm font-semibold ${
                                reviewForm.rating === rating
                                  ? "border-emerald-500 bg-emerald-500 text-white"
                                  : "border-slate-200 bg-white text-slate-700"
                              }`}
                              onClick={() => setReviewForm((current) => ({ ...current, rating }))}
                            >
                              {rating} ★
                            </button>
                          ))}
                        </div>
                      </div>
                      <textarea
                        value={reviewForm.review_text}
                        onChange={(e) => setReviewForm((current) => ({ ...current, review_text: e.target.value }))}
                        rows={4}
                        placeholder="Write your review in 50 words or fewer"
                        className="w-full border border-slate-200 px-4 py-3 text-sm text-slate-900 outline-none focus:border-emerald-500"
                      />
                      <p className={`text-xs ${reviewWordCount > 50 ? "text-red-600" : "text-slate-400"}`}>
                        {reviewWordCount}/50 words
                      </p>
                      <Button
                        variant="solid"
                        className="rounded-none px-6 py-3 text-sm font-semibold uppercase tracking-wide text-white"
                        onClick={submitReview}
                        disabled={reviewSubmitting}
                      >
                        {reviewSubmitting ? "Submitting..." : "Submit Review"}
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {orderLookupOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8">
            <div className="template-card max-h-[90vh] w-full max-w-4xl overflow-auto bg-white p-6 md:p-8">
              <div className="mb-6 flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Track Order</p>
                  <h3 className="mt-2 text-4xl text-slate-900" style={{ fontFamily: "var(--font-display)" }}>
                    Find your order details
                  </h3>
                </div>
                <button type="button" className="text-sm text-slate-500" onClick={closeOrderLookup}>Close</button>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <input
                  value={orderTrackForm.order_id}
                  onChange={(e) => setOrderTrackForm((current) => ({ ...current, order_id: e.target.value.replace(/\D/g, "") }))}
                  placeholder="Order ID"
                  className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500"
                />
                <input
                  value={orderTrackForm.name}
                  onChange={(e) => setOrderTrackForm((current) => ({ ...current, name: e.target.value }))}
                  placeholder="Full name"
                  className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500"
                />
                <input
                  value={orderTrackForm.mobile}
                  onChange={(e) => setOrderTrackForm((current) => ({ ...current, mobile: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
                  placeholder="10-digit phone number"
                  className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500"
                />
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <Button variant="solid" className="rounded-none px-8 py-4 text-sm uppercase tracking-wide text-white" onClick={lookupOrder} disabled={orderLookupLoading}>
                  {orderLookupLoading ? "Checking..." : "Track Order"}
                </Button>
                {orderLookupError && <p className="self-center text-sm font-medium text-red-600">{orderLookupError}</p>}
              </div>

              {orderLookupResult && (
                <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
                  <div>
                    <div className="mb-6 grid gap-4 rounded-[1.25rem] bg-slate-50 p-5 md:grid-cols-2">
                      <div>
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Order ID</p>
                        <p className="mt-2 text-lg font-semibold text-slate-900">#{orderLookupResult.order_id}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Order Date</p>
                        <p className="mt-2 text-lg font-semibold text-slate-900">{formatDate(orderLookupResult.created_at || orderLookupResult.date)}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Status</p>
                        <p className="mt-2 text-lg font-semibold text-emerald-700">{orderLookupResult.status}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Total</p>
                        <p className="mt-2 text-lg font-semibold text-emerald-700">{formatPrice(orderLookupResult.total_amount)}</p>
                      </div>
                    </div>
                    <div className="mb-6 flex justify-end">
                      <Button variant="outline" className="rounded-none px-6 py-3 text-xs uppercase tracking-wide" onClick={() => openReceipt(orderLookupResult.order_id)}>
                        Show Receipt
                      </Button>
                    </div>

                    <div className="space-y-4">
                      {orderLookupResult.items.map((item) => (
                        <article key={`tracked-${item.item_id}`} className="template-card flex gap-4 bg-white p-4">
                          <ProductImage product={{ ...item, image_url: getProductImage(item as unknown as Product) } as Product} alt={item.name} className="h-24 w-24 object-cover" />
                          <div className="min-w-0 flex-1">
                            <h4 className="text-2xl leading-tight text-slate-900" style={{ fontFamily: "var(--font-display)" }}>{item.name}</h4>
                            <p className="mt-2 text-sm uppercase tracking-wide text-slate-400">Qty {item.quantity} • {item.category}</p>
                            {buildSpecsLine(item) && (
                              <p className="mt-2 text-sm leading-relaxed text-slate-500">{buildSpecsLine(item)}</p>
                            )}
                            <p className="mt-3 text-sm font-semibold text-emerald-700">{formatPrice(item.price)}</p>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>

                  <div className="template-card h-fit bg-white p-6">
                    <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Delivery Details</p>
                    <div className="mt-5 space-y-4 text-sm text-slate-600">
                      <div>
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Customer</p>
                        <p className="mt-2 text-base font-semibold text-slate-900">{orderLookupResult.customer_name}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Phone</p>
                        <p className="mt-2 text-base font-semibold text-slate-900">{orderLookupResult.customer_mobile}</p>
                      </div>
                      {orderLookupResult.customer_email && (
                        <div>
                          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Email</p>
                          <p className="mt-2 text-base font-semibold text-slate-900">{orderLookupResult.customer_email}</p>
                        </div>
                      )}
                      <div>
                        <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Complete Address</p>
                        <p className="mt-2 text-base leading-relaxed text-slate-900">
                          {orderLookupResult.customer_address}, {orderLookupResult.customer_pincode}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 overflow-hidden rounded-[1.25rem] border border-slate-200">
                      <iframe
                        title="Delivery location"
                        src={`https://maps.google.com/maps?q=${deliveryMapQuery}&t=&z=13&ie=UTF8&iwloc=&output=embed`}
                        className="h-64 w-full border-0"
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </div>

                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${deliveryMapQuery}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 inline-block text-sm font-semibold uppercase tracking-wide text-emerald-700"
                    >
                      Open delivery location in Google Maps
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {cartOpen && (
          <>
            <button type="button" aria-label="Close cart" className="fixed inset-0 z-40 bg-black/10" onClick={() => setCartOpen(false)} />
            <aside className="fixed right-6 top-24 z-50 w-[360px] border border-slate-200 bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.08)]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-2xl text-slate-900" style={{ fontFamily: "var(--font-display)" }}>Cart</h3>
              <button type="button" className="text-sm text-slate-500" onClick={() => setCartOpen(false)}>Close</button>
            </div>
            <div className="max-h-[320px] space-y-3 overflow-auto">
              {cart.length ? cart.map((item) => (
                <div key={item.product_id} className="flex gap-3 border border-slate-100 p-3">
                  <ProductImage product={{ ...item, image_url: getProductImage(item) }} alt={item.name} className="h-16 w-16 object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium text-slate-900">{item.name}</p>
                    <p className="mt-1 text-sm text-emerald-700">{formatPrice(item.price)}</p>
                    <div className="mt-3 flex items-center gap-2">
                      <Button variant="outline" className="rounded-none px-3 py-2 text-xs font-semibold uppercase" onClick={() => changeQty(item.product_id, -1)}>-</Button>
                      <span className="min-w-8 text-center text-sm font-semibold text-slate-700">{item.qty}</span>
                      <Button variant="outline" className="rounded-none px-3 py-2 text-xs font-semibold uppercase" onClick={() => changeQty(item.product_id, 1)}>+</Button>
                      <button type="button" className="ml-auto text-xs uppercase tracking-wide text-slate-400" onClick={() => removeItem(item.product_id)}>Remove</button>
                    </div>
                  </div>
                </div>
              )) : <p className="text-sm text-slate-500">Your cart is empty.</p>}
            </div>
            <div className="mt-5 border-t border-slate-100 pt-4">
              <div className="mb-4 flex items-center justify-between text-sm uppercase tracking-[0.25em] text-slate-400">
                <span>Total</span><span className="text-emerald-700">{formatPrice(cartTotal)}</span>
              </div>
              <Button variant="outline" className="mb-3 w-full rounded-none px-6 py-4 text-sm uppercase tracking-wide" onClick={() => { setCartOpen(false); setCartPageOpen(true); }}>
                Open Cart Page
              </Button>
              <Button variant="solid" className="w-full rounded-none px-6 py-4 text-sm uppercase tracking-wide text-white" onClick={() => { if (!cart.length) { setToast("Add products to cart first"); return; } setCartOpen(false); setCheckoutOpen(true); }}>
                Proceed To Checkout
              </Button>
            </div>
            </aside>
          </>
        )}

        {cartPageOpen && (
          <div className="fixed inset-0 z-50 overflow-auto bg-white px-6 py-8 md:px-10">
            <div className="mx-auto max-w-7xl">
              <div className="mb-8 flex items-center justify-between">
                <div>
                  <p className="mb-2 text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Cart Page</p>
                  <h2 className="text-4xl text-slate-900 md:text-5xl" style={{ fontFamily: "var(--font-display)" }}>
                    Your selected products
                  </h2>
                </div>
                <button type="button" className="text-sm text-slate-500" onClick={() => setCartPageOpen(false)}>Close</button>
              </div>
              <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="space-y-4">
                  {cart.length ? cart.map((item) => (
                    <div key={item.product_id} className="template-card flex gap-4 bg-white p-4">
                      <ProductImage product={{ ...item, image_url: getProductImage(item) }} alt={item.name} className="h-28 w-28 object-cover" />
                      <div className="min-w-0 flex-1">
                        <h3 className="text-2xl text-slate-900" style={{ fontFamily: "var(--font-display)" }}>{item.name}</h3>
                        <p className="mt-2 text-sm text-slate-500">{getProductComment(item)}</p>
                        <div className="mt-4 flex flex-wrap items-center gap-3">
                          <span className="text-lg font-semibold text-emerald-700">{formatPrice(item.price)}</span>
                          <Button variant="outline" className="rounded-none px-3 py-2 text-xs font-semibold uppercase" onClick={() => changeQty(item.product_id, -1)}>-</Button>
                          <span className="min-w-8 text-center text-sm font-semibold text-slate-700">{item.qty}</span>
                          <Button variant="outline" className="rounded-none px-3 py-2 text-xs font-semibold uppercase" onClick={() => changeQty(item.product_id, 1)}>+</Button>
                          <button type="button" className="ml-auto text-xs uppercase tracking-wide text-slate-400" onClick={() => removeItem(item.product_id)}>Remove</button>
                        </div>
                      </div>
                    </div>
                  )) : <div className="template-card bg-white px-8 py-12 text-center text-slate-500">Your cart is empty.</div>}
                </div>
                <div className="template-card h-fit bg-white p-6">
                  <p className="mb-3 text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Summary</p>
                  <div className="mb-6 flex items-center justify-between text-sm uppercase tracking-[0.25em] text-slate-400">
                    <span>Total</span><span className="text-emerald-700">{formatPrice(cartTotal)}</span>
                  </div>
                  <Button variant="solid" className="w-full rounded-none px-6 py-4 text-sm uppercase tracking-wide text-white" onClick={() => { if (!cart.length) { setToast("Add products to cart first"); return; } setCartPageOpen(false); setCheckoutOpen(true); }}>
                    Checkout
                  </Button>
                  {!!cartRecommendations.length && (
                    <div className="mt-8">
                      <p className="mb-2 text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Frequently Bought Together</p>
                      <p className="mb-3 text-xs uppercase tracking-[0.28em] text-slate-400">Suggested from past cart combinations</p>
                      <div className="space-y-3">
                        {cartRecommendations.slice(0, 4).map((item) => (
                          <div key={`cart-page-rec-${item.product_id}`} className="border border-slate-100 px-3 py-3">
                            <div className="flex items-center gap-3">
                              <ProductImage product={{ ...item, image_url: getProductImage(item) }} alt={item.name} className="h-14 w-14 object-cover" />
                              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openProduct(item)}>
                                <p className="truncate text-sm font-semibold text-slate-900">{previewLabel(item.name)}</p>
                                <p className="text-xs uppercase tracking-wide text-slate-400">Recommended add-on</p>
                                <p className="text-xs text-emerald-700">{formatPrice(item.price)}</p>
                              </button>
                            </div>
                            <div className="mt-3 flex items-center gap-2">
                              <Button variant="solid" className="flex-1 rounded-none px-3 py-2 text-xs font-semibold uppercase text-white" onClick={() => addToCart(item)}>
                                Add Similar
                              </Button>
                              <span className="min-w-8 text-center text-sm font-semibold text-slate-700">
                                {cart.find((cartItem) => cartItem.product_id === item.product_id)?.qty || 0}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {checkoutOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-8">
            <div className="template-card max-h-[90vh] w-full max-w-2xl overflow-auto bg-white p-6 md:p-8">
              <div className="mb-6 flex items-start justify-between">
                <div>
                  <p className={`text-sm font-medium uppercase tracking-[0.35em] ${checkoutSuccess ? "text-emerald-600" : "text-emerald-500"}`}>Checkout</p>
                  <h3 className="mt-2 text-4xl text-slate-900" style={{ fontFamily: "var(--font-display)" }}>
                    {checkoutSuccess ? "Thank you for your order" : "Complete your order"}
                  </h3>
                </div>
                <button
                  type="button"
                  className="text-sm text-slate-500"
                  onClick={() => {
                    setCheckoutOpen(false);
                    setCheckoutSuccess(null);
                  }}
                >
                  Close
                </button>
              </div>
              {checkoutSuccess ? (
                <div className="rounded-[1.25rem] border border-emerald-300 bg-[#ecfdf3] p-6">
                  <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-600">Order Confirmed</p>
                  <h4 className="mt-3 text-3xl text-slate-900" style={{ fontFamily: "var(--font-display)" }}>
                    Order #{checkoutSuccess.order_id}
                  </h4>
                  <p className="mt-4 text-base leading-relaxed text-slate-700">
                    Thank you for shopping with {STORE_NAME}. Your product will reach your address shortly.
                  </p>
                  <div className="mt-5 rounded-[1rem] border border-emerald-200 bg-[#f8fff9] p-4">
                    <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Delivery Address</p>
                    <p className="mt-2 text-base font-semibold text-slate-900">{checkoutSuccess.address}</p>
                    {!!checkoutSuccess.discount_percent && (
                      <p className="mt-3 text-sm font-semibold text-emerald-600">
                        Coupon {checkoutSuccess.coupon_code} applied for {checkoutSuccess.discount_percent}% off
                      </p>
                    )}
                    {!!checkoutSuccess.tax_percent && (
                      <p className="mt-3 text-sm font-semibold text-emerald-700">
                        Invoice includes {checkoutSuccess.tax_percent}% GST
                      </p>
                    )}
                  </div>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Button
                      variant="outline"
                      className="rounded-none px-8 py-4 text-sm uppercase tracking-wide"
                      onClick={() => {
                        setCheckoutOpen(false);
                        setCheckoutSuccess(null);
                      }}
                    >
                      Continue Shopping
                    </Button>
                    <Button
                      variant="solid"
                      className="rounded-none px-8 py-4 text-sm uppercase tracking-wide text-white"
                      onClick={() => {
                        setCheckoutSuccess(null);
                        if (currentUser) {
                          setUserPanelOpen(true);
                          setCheckoutOpen(false);
                        }
                      }}
                    >
                      {currentUser ? "View My Orders" : "Done"}
                    </Button>
                  </div>
                </div>
              ) : (
              <>
              <div className="grid gap-4 md:grid-cols-2">
                {currentUser ? (
                  <div className="rounded-[1rem] border border-slate-200 bg-slate-50 p-4 md:col-span-2">
                    <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Saved account details</p>
                    <div className="mt-4 grid gap-4 md:grid-cols-3">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-slate-400">Name</p>
                        <p className="mt-2 text-sm font-semibold text-slate-900">{effectiveCheckoutName || "Not saved"}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wide text-slate-400">Phone</p>
                        <p className="mt-2 text-sm font-semibold text-slate-900">{effectiveCheckoutMobile ? `${effectiveCheckoutCountryCode} ${effectiveCheckoutMobile}` : "Not saved"}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wide text-slate-400">Email</p>
                        <p className="mt-2 text-sm font-semibold text-slate-900">{effectiveCheckoutEmail || "Not saved"}</p>
                      </div>
                    </div>
                  </div>
                ) : null}

                {!savedCheckoutName && (
                  <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Full name" className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500" />
                )}
                {!savedCheckoutMobile && (
                  <div className="grid gap-3 md:grid-cols-[170px_1fr]">
                    <select value={form.country_code} onChange={(e) => setForm((f) => ({ ...f, country_code: e.target.value }))} className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500">
                      {countryCodes.map((option) => <option key={`checkout-${option.label}`} value={option.value}>{option.label}</option>)}
                    </select>
                    <input value={form.mobile} onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value.replace(/\D/g, "").slice(0, 10) }))} placeholder="10-digit mobile" className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500" />
                  </div>
                )}
                {!savedCheckoutEmail && (
                  <input value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="Email address" className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500 md:col-span-2" />
                )}
                <textarea value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} placeholder="Delivery address" rows={4} className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500 md:col-span-2" />
                <input value={form.pincode} onChange={(e) => setForm((f) => ({ ...f, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) }))} placeholder="6-digit pincode" className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500" />
                <div className="md:col-span-2">
                  <p className="mb-3 text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Coupon Code</p>
                  <div className="grid gap-3 md:grid-cols-[1fr_auto]">
                    <input
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase().slice(0, 8))}
                      placeholder="Use DP12B, RRP11, or ASH9"
                      className="border border-slate-200 px-4 py-4 text-base text-slate-900 outline-none focus:border-emerald-500"
                    />
                    <div className="flex items-center border border-dashed border-slate-200 px-4 py-4 text-sm font-semibold text-slate-600">
                      {activeCoupon ? `${activeCoupon}% discount applied` : "One coupon at a time"}
                    </div>
                  </div>
                  {activeCoupon ? (
                    <p className="mt-2 text-sm font-semibold text-emerald-600">
                      You save {formatPrice(discountAmount)} with coupon {couponCode.trim().toUpperCase()}
                    </p>
                  ) : null}
                  <p className="mt-2 text-sm font-semibold text-amber-600">
                    GST added at 18%: {formatPrice(gstAmount)}
                  </p>
                  <p className="mt-2 text-xs uppercase tracking-wide text-slate-400">Available: DP12B for 12%, RRP11 for 11%, ASH9 for 9%</p>
                </div>
              </div>
              <div className="mt-8">
                <p className="mb-3 text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Order Summary</p>
                <div className="space-y-3">
                  {cart.map((item) => (
                    <div key={item.product_id} className="flex items-center justify-between border border-slate-100 px-4 py-3">
                      <div>
                        <p className="text-sm font-medium text-slate-900">{item.name}</p>
                        <p className="text-xs uppercase tracking-wide text-slate-400">Qty {item.qty}</p>
                      </div>
                      <p className="text-sm font-semibold text-emerald-700">{formatPrice(Number(item.price) * item.qty)}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-sm uppercase tracking-[0.25em] text-slate-400">
                  <span>Subtotal</span><span className="text-slate-900">{formatPrice(cartTotal)}</span>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm uppercase tracking-[0.25em] text-slate-400">
                  <span>Discount</span><span className="text-emerald-600">{activeCoupon ? `- ${formatPrice(discountAmount)}` : "₹0"}</span>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm uppercase tracking-[0.25em] text-slate-400">
                  <span>GST (18%)</span><span className="text-amber-600">+ {formatPrice(gstAmount)}</span>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-4 text-sm uppercase tracking-[0.25em] text-slate-400">
                  <span>Total</span><span className="text-emerald-700">{formatPrice(finalCheckoutTotal)}</span>
                </div>
                <p className="mt-2 text-xs uppercase tracking-wide text-amber-600">
                  GST is charged on the discounted amount before final total
                </p>
                {!!cartRecommendations.length && (
                  <div className="mt-8">
                    <p className="mb-2 text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Frequently Bought Together</p>
                    <p className="mb-3 text-xs uppercase tracking-[0.28em] text-slate-400">Suggested from past order history</p>
                    <div className="grid gap-3 md:grid-cols-2">
                      {cartRecommendations.slice(0, 4).map((item) => (
                        <div key={`checkout-rec-${item.product_id}`} className="border border-slate-100 px-3 py-3">
                          <div className="flex items-center gap-3">
                            <button type="button" className="flex items-center gap-3 text-left" onClick={() => { setCheckoutOpen(false); openProduct(item); }}>
                              <ProductImage product={{ ...item, image_url: getProductImage(item) }} alt={item.name} className="h-16 w-16 object-cover" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-slate-900">{previewLabel(item.name)}</p>
                                <p className="text-xs uppercase tracking-wide text-slate-400">Recommended add-on</p>
                                <p className="text-xs text-emerald-700">{formatPrice(item.price)}</p>
                              </div>
                            </button>
                          </div>
                          <div className="mt-3 flex items-center gap-2">
                            <Button variant="solid" className="flex-1 rounded-none px-3 py-2 text-xs font-semibold uppercase text-white" onClick={() => addToCart(item)}>
                              Add Similar
                            </Button>
                            <span className="min-w-8 text-center text-sm font-semibold text-slate-700">
                              {cart.find((cartItem) => cartItem.product_id === item.product_id)?.qty || 0}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button variant="outline" className="rounded-none px-8 py-4 text-sm uppercase tracking-wide" onClick={() => setCheckoutOpen(false)}>Continue Shopping</Button>
                <Button variant="solid" className="rounded-none px-8 py-4 text-sm uppercase tracking-wide text-white" onClick={submitOrder} disabled={placing}>
                  {placing ? "Placing Order..." : "Place Order"}
                </Button>
              </div>
              </>
              )}
            </div>
          </div>
        )}

        {receiptOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 px-4 py-8">
            <div className="template-card max-h-[90vh] w-full max-w-3xl overflow-auto bg-white p-6 md:p-8">
              <div className="mb-6 flex items-start justify-between">
                <div>
                  <p className="text-sm font-medium uppercase tracking-[0.35em] text-emerald-500">Receipt</p>
                  <h3 className="mt-2 text-4xl text-slate-900" style={{ fontFamily: "var(--font-display)" }}>
                    {receiptOrder ? `Order #${receiptOrder.order_id}` : "Order Invoice"}
                  </h3>
                </div>
                <button type="button" className="text-sm text-slate-500" onClick={closeReceipt}>Close</button>
              </div>
              {receiptLoading ? (
                <p className="text-sm text-slate-500">Loading receipt...</p>
              ) : receiptError ? (
                <p className="text-sm font-medium text-red-600">{receiptError}</p>
              ) : receiptOrder ? (
                <>
                  <div className="mb-6 grid gap-4 rounded-[1.25rem] bg-slate-50 p-5 md:grid-cols-2">
                    <div>
                      <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Customer</p>
                      <p className="mt-2 text-base font-semibold text-slate-900">{receiptOrder.customer_name || "Guest checkout"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Order Date & Time</p>
                      <p className="mt-2 text-base font-semibold text-slate-900">{formatDateTime(receiptOrder.created_at || receiptOrder.date)}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Contact</p>
                      <p className="mt-2 text-base font-semibold text-slate-900">{receiptOrder.customer_mobile || receiptOrder.customer_email || "No direct contact saved"}</p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Status</p>
                      <p className="mt-2 text-base font-semibold text-emerald-700">{receiptOrder.status}</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {receiptOrder.items.map((item) => (
                      <div key={`receipt-item-${item.item_id}`} className="flex items-center justify-between border border-slate-100 px-4 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                          <p className="mt-1 text-xs uppercase tracking-wide text-slate-400">Qty {item.quantity}</p>
                        </div>
                        <p className="text-sm font-semibold text-slate-700">{formatPrice(Number(item.price || 0) * Number(item.quantity || 0))}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 rounded-[1.25rem] border border-slate-200 bg-slate-50 p-5">
                    <div className="flex items-center justify-between text-sm uppercase tracking-[0.25em] text-slate-400">
                      <span>Subtotal</span>
                      <span className="text-slate-900">{formatPrice(receiptSubtotal)}</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-sm uppercase tracking-[0.25em] text-slate-400">
                      <span>Discount</span>
                      <span className="text-emerald-600">{receiptDiscountAmount ? `- ${formatPrice(receiptDiscountAmount)}` : "₹0"}</span>
                    </div>
                    {receiptOrder.coupon_code ? (
                      <p className="mt-2 text-xs uppercase tracking-wide text-emerald-600">
                        Coupon {receiptOrder.coupon_code} applied{receiptDiscountPercent ? ` for ${receiptDiscountPercent}% off` : ""}
                      </p>
                    ) : null}
                    <div className="mt-3 flex items-center justify-between text-sm uppercase tracking-[0.25em] text-slate-400">
                      <span>GST</span>
                      <span className={receiptTaxAmount ? "text-amber-600" : "text-slate-500"}>{receiptTaxAmount ? `+ ${formatPrice(receiptTaxAmount)}` : "₹0"}</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-4 text-sm uppercase tracking-[0.25em] text-slate-400">
                      <span>Total</span>
                      <span className="text-emerald-700">{formatPrice(receiptOrder.total_amount)}</span>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        )}

        {toast && <div className="pointer-events-none fixed bottom-6 right-6 z-50 bg-[linear-gradient(90deg,#34d399_0%,#10b981_48%,#047857_100%)] px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_40px_rgba(16,185,129,0.22)]">{toast}</div>}
      </div>
    </main>
  );
}

