// Drawing helpers shared by the demo's screen (screen.js) and the apps that can come to the front (apps.js).
// Taken out of screen.js unchanged, except that windows can now be dark.
import { lerp } from './ease.js';

export const FONT = '-apple-system, "SF Pro Text", "Helvetica Neue", sans-serif';
export const MONO = 'ui-monospace, "SF Mono", Menlo, monospace';
export const INK = '#1d1d1f', INK2 = 'rgba(29,29,31,0.62)', LINE = 'rgba(0,0,0,0.1)', FAINT = 'rgba(0,0,0,0.07)';

export function rr(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export const R = (x, y, w, h) => ({ x, y, w, h });
export const lerpRect = (a, b, k) => R(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.w, b.w, k), lerp(a.h, b.h, k));
export const bar = (g, x, y, w, h, c) => { rr(g, x, y, w, h, h / 2); g.fillStyle = c; g.fill(); };
export const text = (g, s, x, y, size, color = INK, weight = 400, align = 'left', font = FONT) => {
  g.font = `${weight} ${size}px ${font}`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); g.textAlign = 'left';
};

/// A macOS window: shadow, title bar and traffic lights. Draw its contents, then call the function it returns.
/// `fill` is the window's background and `dark` lightens the outline and title for dark apps.
export function windowShell(g, r, title, { alpha = 1, sidebar = 0, titleBar = '#f6f6f7', fill = '#ffffff', dark = false } = {}) {
  g.save();
  g.globalAlpha *= alpha;
  g.shadowColor = 'rgba(0,0,0,0.32)'; g.shadowBlur = 70; g.shadowOffsetY = 24;
  rr(g, r.x, r.y, r.w, r.h, 24); g.fillStyle = fill; g.fill();
  g.shadowColor = 'transparent';
  g.save(); rr(g, r.x, r.y, r.w, r.h, 24); g.clip();
  if (sidebar) { g.fillStyle = dark ? 'rgba(255,255,255,0.04)' : 'rgba(240,240,244,0.96)'; g.fillRect(r.x, r.y, sidebar, r.h); g.fillStyle = dark ? 'rgba(255,255,255,0.08)' : LINE; g.fillRect(r.x + sidebar, r.y, 1.5, r.h); }
  g.fillStyle = titleBar; g.fillRect(r.x + sidebar, r.y, r.w - sidebar, 58);
  g.fillStyle = dark ? 'rgba(255,255,255,0.08)' : LINE; g.fillRect(r.x + sidebar, r.y + 58, r.w - sidebar, 1.5);
  [['#ff5f57'], ['#febc2e'], ['#28c840']].forEach(([c], i) => { g.beginPath(); g.arc(r.x + 30 + i * 30, r.y + 29, 10, 0, Math.PI * 2); g.fillStyle = c; g.fill(); });
  if (title) text(g, title, r.x + sidebar + 26, r.y + 38, 24, dark ? '#f2f2f2' : INK, 700);
  rr(g, r.x, r.y, r.w, r.h, 24); g.lineWidth = 1.5; g.strokeStyle = dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)'; g.stroke();
  return () => { g.restore(); g.restore(); };
}

export function folderIcon(g, x, y, s) {
  rr(g, x, y + s * 0.08, s * 0.42, s * 0.2, s * 0.06); g.fillStyle = '#6fb6f2'; g.fill();
  rr(g, x, y + s * 0.16, s, s * 0.66, s * 0.08); const gr = g.createLinearGradient(0, y, 0, y + s); gr.addColorStop(0, '#9fd2fb'); gr.addColorStop(1, '#73b8f3'); g.fillStyle = gr; g.fill();
}

export function sparkle(g, x, y, s, color) {
  g.save(); g.translate(x, y); g.fillStyle = color; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rad = i % 2 ? s * 0.28 : s; g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
  g.closePath(); g.fill(); g.restore();
}
