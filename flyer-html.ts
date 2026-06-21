// Renders FlyerData to a standalone HTML string at exact pixel dimensions.
// Puppeteer screenshots this for PNG/JPG/PDF export. Because it uses the same
// engine (THEMES, computeGrid, discountPct), the export matches the preview.
import {
  FlyerData, THEMES, FORMATS, computeGrid, discountPct,
} from "./flyer-engine";

function esc(s: string): string {
  return (s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function renderFlyerHTML(data: FlyerData, opts?: { watermark?: boolean }): string {
  const fmt = FORMATS[data.format];
  const t = THEMES[data.templateId];
  const g = computeGrid(fmt, data.products.length);
  const { width: W, height: H } = fmt;

  const cards = data.products
    .map((p, i) => {
      const col = i % g.cols;
      const row = Math.floor(i / g.cols);
      const x = g.pad + col * (g.cellW + g.gap);
      const y = g.headerH + row * (g.cellH + g.gap);
      const d = discountPct(p.regularPrice, p.promoPrice);
      const nameFs = Math.max(14, Math.min(g.cellW * 0.09, 40));
      const priceFs = Math.max(18, Math.min(g.cellW * 0.16, 70));
      const imgBlock = p.imageUrl
        ? `<img src="${esc(p.imageUrl)}" style="width:100%;height:100%;object-fit:contain;background:#fff;" />`
        : `<div style="width:100%;height:100%;background:${t.bg};"></div>`;
      const badge =
        d > 0
          ? `<div style="position:absolute;top:${g.cellW * 0.04}px;right:${g.cellW * 0.04}px;background:${t.badge};color:#fff;font-weight:700;border-radius:50%;width:${g.cellW * 0.26}px;height:${g.cellW * 0.26}px;display:flex;align-items:center;justify-content:center;font-size:${nameFs}px;">-${d}%</div>`
          : "";
      const wasPrice = p.regularPrice
        ? `<span style="font-size:${nameFs}px;color:#999;text-decoration:line-through;">${p.regularPrice}</span>`
        : "";
      return `
      <div style="position:absolute;left:${x}px;top:${y}px;width:${g.cellW}px;height:${g.cellH}px;background:#fff;border-radius:${W * 0.012}px;overflow:hidden;box-shadow:0 1px 4px rgba(0,0,0,.08);">
        <div style="height:62%;position:relative;">${imgBlock}${badge}</div>
        <div style="padding:${W * 0.008}px ${W * 0.012}px;">
          <div style="font-size:${nameFs}px;color:#222;line-height:1.15;height:${nameFs * 2.4}px;overflow:hidden;">${esc(p.name)}</div>
          <div style="display:flex;align-items:baseline;gap:8px;margin-top:4px;">
            <span style="font-size:${priceFs}px;font-weight:700;color:${t.accent};">${p.promoPrice ?? ""}</span>
            ${wasPrice}
          </div>
        </div>
      </div>`;
    })
    .join("");

  const watermark = opts?.watermark
    ? `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:${W * 0.08}px;color:rgba(0,0,0,.10);font-weight:700;transform:rotate(-30deg);pointer-events:none;">FlyerCraft AI</div>`
    : "";

  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>*{margin:0;padding:0;box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif;}</style>
</head><body>
<div style="position:relative;width:${W}px;height:${H}px;background:${t.bg};overflow:hidden;">
  <div style="position:absolute;top:0;left:0;right:0;height:${g.headerH}px;background:${t.band};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 ${g.pad}px;">
    <div style="font-size:${g.headerH * 0.32}px;font-weight:700;letter-spacing:1px;">${esc(data.campaignTitle)}</div>
    <div style="font-size:${g.headerH * 0.15}px;opacity:.92;margin-top:6px;">${esc(data.store.name)}</div>
  </div>
  ${cards}
  <div style="position:absolute;bottom:0;left:0;right:0;height:${g.footerH}px;background:${t.accent};color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 ${g.pad}px;font-size:${g.footerH * 0.34}px;">
    <span>${esc(data.store.phone ?? "")}</span>
    <span>${data.validUntil ? "Valid until " + esc(data.validUntil) : ""}</span>
  </div>
  ${watermark}
</div>
</body></html>`;
}
