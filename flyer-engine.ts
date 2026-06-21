// The flyer layout engine. Pure functions, no DOM — so the exact same logic
// drives the live React preview AND the server-side Puppeteer export, keeping
// "what you see" identical to "what you download".

export interface FlyerProduct {
  name: string;
  imageUrl?: string | null;
  regularPrice?: number | null;
  promoPrice?: number | null;
}

export interface FlyerStore {
  name: string;
  phone?: string | null;
  logoUrl?: string | null;
}

export interface FlyerData {
  store: FlyerStore;
  campaignTitle: string;
  validUntil?: string;
  products: FlyerProduct[];
  templateId: ThemeId;
  format: FormatId;
}

// ── Themes (template families from the brief) ─────────────────
export type ThemeId = "fresh" | "mega" | "premium" | "ramadan";
export interface Theme {
  bg: string;
  band: string;
  accent: string;
  badge: string;
  text: string;
}
export const THEMES: Record<ThemeId, Theme> = {
  fresh: { bg: "#EAF3DE", band: "#3B6D11", accent: "#639922", badge: "#E24B4A", text: "#173404" },
  mega: { bg: "#FCEBEB", band: "#A32D2D", accent: "#E24B4A", badge: "#BA7517", text: "#501313" },
  premium: { bg: "#E6F1FB", band: "#042C53", accent: "#185FA5", badge: "#D85A30", text: "#042C53" },
  ramadan: { bg: "#E1F5EE", band: "#0F6E56", accent: "#1D9E75", badge: "#D85A30", text: "#04342C" },
};

// ── Output formats (print + digital) ──────────────────────────
export type FormatId =
  | "a4" | "a5" | "a3" | "letter"
  | "instagram_post" | "instagram_story" | "facebook_post"
  | "whatsapp_status" | "linkedin_post" | "landscape_banner";

export interface Format {
  id: FormatId;
  label: string;
  // pixel dimensions at export resolution
  width: number;
  height: number;
  dpi?: number;
  print?: boolean;
}

// Print sizes use 300 DPI. mm → px = mm / 25.4 * 300.
const mm = (v: number) => Math.round((v / 25.4) * 300);

export const FORMATS: Record<FormatId, Format> = {
  a5: { id: "a5", label: "A5 print", width: mm(148), height: mm(210), dpi: 300, print: true },
  a4: { id: "a4", label: "A4 print", width: mm(210), height: mm(297), dpi: 300, print: true },
  a3: { id: "a3", label: "A3 print", width: mm(297), height: mm(420), dpi: 300, print: true },
  letter: { id: "letter", label: "Letter", width: 2550, height: 3300, dpi: 300, print: true },
  instagram_post: { id: "instagram_post", label: "Instagram post", width: 1080, height: 1080 },
  facebook_post: { id: "facebook_post", label: "Facebook post", width: 1080, height: 1080 },
  instagram_story: { id: "instagram_story", label: "Instagram story", width: 1080, height: 1920 },
  whatsapp_status: { id: "whatsapp_status", label: "WhatsApp status", width: 1080, height: 1920 },
  linkedin_post: { id: "linkedin_post", label: "LinkedIn post", width: 1200, height: 1200 },
  landscape_banner: { id: "landscape_banner", label: "Landscape banner", width: 1200, height: 628 },
};

export function discountPct(reg?: number | null, promo?: number | null): number {
  if (!reg || !promo || reg <= 0 || promo >= reg) return 0;
  return Math.round((1 - promo / reg) * 100);
}

// ── The auto-layout brain ─────────────────────────────────────
// Picks a column count from product count and aspect ratio, then computes
// the grid geometry. This is the "AI determines placement & sizing" step,
// expressed as deterministic rules (swap in a model later if desired).
export interface GridLayout {
  cols: number;
  rows: number;
  headerH: number;
  footerH: number;
  pad: number;
  gap: number;
  cellW: number;
  cellH: number;
}

export function computeGrid(format: Format, productCount: number): GridLayout {
  const { width: W, height: H } = format;
  const aspect = W / H;
  const n = Math.max(productCount, 1);

  let cols: number;
  if (aspect > 1.4) cols = Math.min(n, 4); // wide banner
  else if (n <= 2) cols = n;
  else if (n <= 6) cols = 2;
  else if (n <= 12) cols = 3;
  else cols = 4;

  const rows = Math.ceil(n / cols);
  const headerH = Math.round(H * 0.18);
  const footerH = Math.round(H * 0.08);
  const pad = Math.round(W * 0.03);
  const gap = Math.round(W * 0.02);
  const gridH = H - headerH - footerH;
  const cellW = Math.round((W - pad * 2 - gap * (cols - 1)) / cols);
  const cellH = Math.round((gridH - gap * (rows - 1) - pad) / rows);

  return { cols, rows, headerH, footerH, pad, gap, cellW, cellH };
}
