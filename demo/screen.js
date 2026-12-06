// The demo's MacBook screen: the teaser's light macOS desktop (marketing/teaser/src/screen.js), drawn on a canvas
// each frame. The drawing is unchanged; only makeScreen differs: it runs on live state (what happened, and when)
// instead of the film's timeline. The wallpaper is original; the Dock shows real app icons.
import { clamp, smooth, easeOutCubic, easeOutBack, easeInOutCubic } from './ease.js';
import { FONT, INK, INK2, LINE, FAINT, R, rr, bar, text, lerpRect, windowShell, folderIcon, sparkle } from './draw.js?v=20261202b';
import { APPS, drawApp, overlays, tick, palette, toast } from './apps.js?v=20261206a';

const PACK = { browser: { accent: '#7FB2EE' }, claude: { accent: '#D97757' } };

export const SW = 2048, SH = Math.round(2048 / 1.532);
const MENU = 48;
const DOCK_H = 104;
const ICONS = ['finder', 'safari', 'chrome', 'dia', 'claude', 'zed', 'cursor', 'ghostty', 'xcode', 'obs', 'obsidian', 'notion', 'spotify', 'simulator', 'notes', 'calendar', 'settings'];
// Made from the apps' own icons on a Mac (128 px); the newer ones are PNG.
const ICON_FILE = (n) => `assets/icons/${n}.${['obs', 'obsidian', 'notion', 'spotify'].includes(n) ? 'png' : 'webp'}`;

/// An original wallpaper with an iridescent, silky feel: soft pastel light and flowing bands. Deterministic.
function wallpaper() {
  const c = document.createElement('canvas'); c.width = SW; c.height = SH;
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, SW, SH);
  base.addColorStop(0, '#f4f1ff'); base.addColorStop(0.5, '#eef6ff'); base.addColorStop(1, '#fff4f0');
  g.fillStyle = base; g.fillRect(0, 0, SW, SH);
  const blobs = [
    [0.18, 0.25, 0.55, 'rgba(156,199,245,0.85)'], [0.72, 0.18, 0.5, 'rgba(255,182,214,0.75)'], [0.55, 0.72, 0.6, 'rgba(201,182,255,0.8)'],
    [0.9, 0.78, 0.45, 'rgba(255,222,160,0.75)'], [0.12, 0.85, 0.42, 'rgba(168,236,214,0.7)'], [0.42, 0.38, 0.35, 'rgba(255,255,255,0.8)'],
  ];
  g.filter = 'blur(60px)';
  for (const [x, y, r, col] of blobs) {
    const gr = g.createRadialGradient(x * SW, y * SH, 0, x * SW, y * SH, r * SW);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, SW, SH);
  }
  // Silky bands sweeping across.
  g.filter = 'blur(28px)';
  g.globalCompositeOperation = 'soft-light';
  for (let i = 0; i < 7; i++) {
    const y0 = SH * (0.1 + i * 0.13);
    const gr = g.createLinearGradient(0, y0, SW, y0 + 300);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, i % 2 ? 'rgba(255,255,255,0.95)' : 'rgba(120,110,200,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.strokeStyle = gr; g.lineWidth = 70 + (i % 3) * 40;
    g.beginPath(); g.moveTo(-200, y0);
    g.bezierCurveTo(SW * 0.3, y0 - 260 + i * 30, SW * 0.6, y0 + 300 - i * 40, SW + 200, y0 - 120);
    g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
  g.filter = 'none';
  return c;
}

const FOLDERS = {
  tapdeck: ['Sources', 'Resources', 'docs', 'scripts', 'marketing', 'packaging', 'Tests', 'README.md'],
  Sources: ['Config', 'Engine', 'Licensing', 'Recognizer', 'TapDeck'],
};

/// `view`: { folder, extra (files added by gestures), tabs, tabsAt }.
function finder(g, r, alpha, view = { folder: 'tapdeck', extra: [], tabs: 1 }, t = 0) {
  const done = windowShell(g, r, view.folder, { alpha, sidebar: Math.min(250, r.w * 0.24) });
  const sb = Math.min(250, r.w * 0.24);
  text(g, 'Favourites', r.x + 26, r.y + 100, 18, 'rgba(29,29,31,0.45)', 600);
  ['Recents', 'Applications', 'Desktop', 'Documents', 'Downloads'].forEach((n, i) => {
    if (i === 3) { rr(g, r.x + 12, r.y + 116 + i * 44, sb - 24, 38, 9); g.fillStyle = 'rgba(0,0,0,0.07)'; g.fill(); }
    rr(g, r.x + 26, r.y + 126 + i * 44, 18, 18, 4); g.fillStyle = '#3d8af7'; g.fill();
    text(g, n, r.x + 56, r.y + 142 + i * 44, 21, INK);
  });
  // Tabs: a strip under the title bar once there are two.
  let top = r.y;
  if (view.tabs > 1) {
    const k = easeOutCubic(clamp((t - view.tabsAt) / 0.3));
    g.fillStyle = '#ececee'; g.fillRect(r.x + sb, r.y + 59, r.w - sb, 44 * k);
    const tw = (r.w - sb) / view.tabs;
    for (let i = 0; i < view.tabs; i++) {
      if (i === view.tabs - 1) { g.fillStyle = '#ffffff'; g.fillRect(r.x + sb + i * tw, r.y + 59, tw, 44 * k); }
      if (k > 0.6) text(g, view.folder, r.x + sb + i * tw + tw / 2, r.y + 89, 19, INK, 500, 'center');
    }
    top += 44 * k;
  }
  const names = [...FOLDERS[view.folder], ...(view.folder === 'tapdeck' ? view.extra.map(([n]) => n) : [])];
  const cell = 176, cols = Math.max(2, Math.floor((r.w - sb - 40) / cell));
  names.forEach((n, i) => {
    const cx = r.x + sb + 40 + (i % cols) * cell, cy = top + 100 + Math.floor(i / cols) * 170;
    if (cy + 140 > r.y + r.h) return;
    const born = view.folder === 'tapdeck' && i >= FOLDERS.tapdeck.length ? easeOutBack(clamp((t - view.extra[i - FOLDERS.tapdeck.length][1]) / 0.35)) : 1;
    g.save(); g.translate(cx + 60, cy + 60); g.scale(born, born); g.translate(-cx - 60, -cy - 60);
    if (n.includes('.md')) { rr(g, cx + 18, cy, 84, 104, 8); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = LINE; g.lineWidth = 2; g.stroke(); for (let k = 0; k < 5; k++) bar(g, cx + 32, cy + 22 + k * 15, 56, 5, FAINT); }
    else folderIcon(g, cx + 6, cy, 108);
    text(g, n, cx + 60, cy + 136, 19, INK, 400, 'center');
    g.restore();
  });
  done();
}

/// Finder's Get Info window for the folder in front.
function info(g, r, folder, k) {
  if (k <= 0) return;
  const done = windowShell(g, r, `${folder} Info`, { alpha: k });
  folderIcon(g, r.x + 30, r.y + 90, 90);
  text(g, folder, r.x + 140, r.y + 130, 26, INK, 700);
  text(g, folder === 'tapdeck' ? '214 MB' : '1.8 MB', r.x + 140, r.y + 166, 21, INK2);
  [['Kind:', 'Folder'], ['Where:', 'Documents'], ['Created:', '17 Nov 2026'], ['Modified:', 'Today, 09:41']].forEach(([a, b], i) => {
    text(g, a, r.x + 150, r.y + 240 + i * 38, 20, INK2, 600, 'right'); text(g, b, r.x + 166, r.y + 240 + i * 38, 20, INK);
  });
  done();
}

function editor(g, r, alpha) {
  const done = windowShell(g, r, 'Water.swift', { alpha, sidebar: 200 });
  ['Sources', '  TapDeck', '    Design', '      Water.swift', '      Theme.swift', '    PacksView.swift', 'Tests'].forEach((n, i) => {
    if (i === 3) { rr(g, r.x + 10, r.y + 76 + i * 36, 180, 32, 7); g.fillStyle = 'rgba(0,0,0,0.07)'; g.fill(); }
    text(g, n, r.x + 22, r.y + 98 + i * 36, 17, i === 3 ? INK : INK2);
  });
  const code = [
    [['struct ', '#a626a4'], ['WaterLayer', '#c18401'], [': NSViewRepresentable {', INK]],
    [['    var ', '#a626a4'], ['touches', INK], [': [Touch]', '#c18401']],
    [['    var ', '#a626a4'], ['blobs', INK], [': [FloorBlob]', '#c18401']],
    [['', INK]],
    [['    func ', '#a626a4'], ['update', '#4078f2'], ['(_ view: WaterView) {', INK]],
    [['        view.', INK], ['update', '#4078f2'], ['(touches: touches,', INK]],
    [['                    blobs: blobs)', INK]],
    [['    }', INK]],
    [['}', INK]],
    [['', INK]],
    [['// Fingers press dents into the surface.', '#a0a1a7']],
    [['let ', '#a626a4'], ['lens', INK], [' = smoothstep(', INK], ['0.08', '#986801'], [', ', INK], ['0.2', '#986801'], [', h)', INK]],
  ];
  g.font = `400 21px ui-monospace, "SF Mono", Menlo, monospace`;
  code.forEach((line, i) => {
    const y = r.y + 100 + i * 34;
    if (y > r.y + r.h - 20) return;
    g.fillStyle = 'rgba(29,29,31,0.3)'; g.textAlign = 'right'; g.fillText(String(i + 1), r.x + 250, y); g.textAlign = 'left';
    let x = r.x + 270;
    for (const [s, c] of line) { g.fillStyle = c; g.fillText(s, x, y); x += g.measureText(s).width; }
  });
  done();
}

const TABS = ['TapDeck', 'Release notes', 'Packs', 'Docs'];

/// `tabs`: { n, change, k, sel }: n tabs open now; tab `sel` is in front (the last one unless Next tab moved it).
/// A tab that was just reopened (change +1) grows in as k runs 0 to 1; one that was just closed (change -1) shrinks
/// away. `fx`: address bar focus, reload progress and find bar, each 0 to 1.
function browser(g, r, alpha, tabs = { n: 3, change: 0, k: 1 }, fx = { addr: 0, reload: 1, find: 0 }) {
  const done = windowShell(g, r, '', { alpha, titleBar: '#dee1e6' });
  const tw = Math.min(250, (r.w - 220) / 4.2);
  const moving = tabs.k < 1 && tabs.change !== 0;
  const shown = moving && tabs.change < 0 ? tabs.n + 1 : tabs.n;
  const anim = moving ? (tabs.change > 0 ? tabs.n - 1 : tabs.n) : -1;
  TABS.slice(0, shown).forEach((n, i) => {
    const isAnim = i === anim;
    const k = !isAnim ? 1 : tabs.change > 0 ? easeOutBack(tabs.k) : 1 - easeInOutCubic(tabs.k);
    const x = r.x + 120 + i * (tw + 6);
    g.save(); g.globalAlpha *= isAnim ? clamp(tabs.change > 0 ? tabs.k * 2 : k * 1.5) : 1;
    const active = (moving ? i === tabs.n - 1 : i === (tabs.sel ?? tabs.n - 1)) || (isAnim && tabs.change < 0);
    rr(g, x, r.y + 12, tw * k, 46, 12); g.fillStyle = active ? '#ffffff' : 'rgba(255,255,255,0.45)'; g.fill();
    if (k > 0.3 && active && fx.reload < 1) {   // reloading: the favicon turns into a spinner
      g.lineWidth = 3; g.strokeStyle = '#1a73e8'; g.beginPath(); g.arc(x + 24, r.y + 35, 9, fx.reload * 14, fx.reload * 14 + 4.2); g.stroke();
    } else if (k > 0.3) { g.beginPath(); g.arc(x + 24, r.y + 35, 9, 0, Math.PI * 2); g.fillStyle = isAnim ? PACK.browser.accent : '#9aa0a6'; g.fill(); }
    g.save(); g.beginPath(); g.rect(x, r.y, Math.max(0, tw * k - 10), 60); g.clip(); text(g, n, x + 44, r.y + 42, 19, INK); g.restore();
    g.restore();
  });
  g.fillStyle = '#ffffff'; g.fillRect(r.x, r.y + 58, r.w, 62);
  bar(g, r.x + 130, r.y + 70, r.w - 260, 40, fx.addr > 0 ? '#ffffff' : '#f1f3f4');
  if (fx.addr > 0) {   // address bar: focused, its text selected
    g.save(); g.globalAlpha *= fx.addr;
    rr(g, r.x + 130, r.y + 70, r.w - 260, 40, 20); g.lineWidth = 3; g.strokeStyle = '#1a73e8'; g.stroke();
    g.font = `400 20px ${FONT}`; g.fillStyle = 'rgba(26,115,232,0.22)'; g.fillRect(r.x + 156, r.y + 78, g.measureText('github.com/Saba-Burduli/tapdeck').width + 8, 26);
    g.restore();
  }
  text(g, 'github.com/Saba-Burduli/tapdeck', r.x + 160, r.y + 97, 20, fx.addr > 0.5 ? INK : INK2);
  const page = r.y + 140;
  // The page shows the tab in front; a reopened one takes over once it has mostly grown in.
  const front = moving && tabs.change > 0 && tabs.k < 0.6 ? tabs.n - 2 : moving ? tabs.n - 1 : (tabs.sel ?? tabs.n - 1);
  g.save(); g.globalAlpha *= 0.15 + 0.85 * fx.reload;
  text(g, TABS[front], r.x + 80, page + 70, 46, INK, 700);
  bar(g, r.x + 80, page + 100, Math.min(560, r.w - 200), 14, FAINT);
  rr(g, r.x + 80, page + 140, r.w - 160, Math.min(300, r.h * 0.35), 20); g.fillStyle = '#f5f5f7'; g.fill();
  for (let i = 0; i < 6; i++) { const y = page + 480 + i * 38; if (y > r.y + r.h - 40) break; bar(g, r.x + 80, y, (r.w - 200) * [0.9, 0.7, 0.8, 0.5, 0.75, 0.6][i], 12, FAINT); }
  g.restore();
  if (fx.find > 0) {   // find bar under the toolbar, on the right
    g.save(); g.globalAlpha *= fx.find;
    const fx0 = r.x + r.w - 520, fy = r.y + 128;
    g.shadowColor = 'rgba(0,0,0,0.2)'; g.shadowBlur = 24; rr(g, fx0, fy, 480, 60, 12); g.fillStyle = '#ffffff'; g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1.5; g.stroke();
    text(g, 'gesture', fx0 + 24, fy + 39, 22, INK); text(g, '1/6', fx0 + 330, fy + 39, 20, INK2);
    text(g, '⌃  ⌄  ✕', fx0 + 456, fy + 39, 20, INK2, 400, 'right');
    g.restore();
  }
  done();
}

function claude(g, r, alpha) {
  const done = windowShell(g, r, '', { alpha, titleBar: '#faf9f5' });
  g.fillStyle = '#faf9f5'; g.fillRect(r.x, r.y + 59, r.w, r.h - 59);
  sparkle(g, r.x + r.w / 2, r.y + r.h * 0.3, 36, PACK.claude.accent);
  text(g, 'What should we build?', r.x + r.w / 2, r.y + r.h * 0.3 + 90, 42, INK, 500, 'center');
  rr(g, r.x + 60, r.y + r.h * 0.3 + 140, r.w - 120, 130, 26); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,0.1)'; g.stroke();
  text(g, 'Help me plan the TapDeck launch…', r.x + 92, r.y + r.h * 0.3 + 192, 24, 'rgba(29,29,31,0.45)');
  rr(g, r.x + r.w - 128, r.y + r.h * 0.3 + 206, 48, 48, 12); g.fillStyle = PACK.claude.accent; g.fill();
  done();
}

/// macOS menu bar: transparent over the wallpaper, either side of the Dynamic Island.
function menuBar(g, app, items) {
  g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(0, 0, SW, MENU);
  text(g, app, 36, 32, 23, INK, 700);
  g.font = `400 23px ${FONT}`;
  let x = 36 + g.measureText(app).width + 36;
  for (const item of items) { text(g, item, x, 32, 23, INK); x += g.measureText(item).width + 32; }
  text(g, 'Tue 17 Nov  9:41', SW - 36, 32, 23, INK, 500, 'right');
  // Control Centre, Wi-Fi, battery, search, drawn as simple glyphs.
  let sx = SW - 300;
  g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 2.5;
  rr(g, sx - 40, 15, 40, 19, 5); g.stroke(); g.fillRect(sx - 37, 18, 28, 13); g.fillRect(sx + 1, 21, 3, 7);
  sx -= 70;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(sx, 34, 6 + i * 6, -Math.PI * 0.75, -Math.PI * 0.25); g.stroke(); }
  sx -= 56;
  g.beginPath(); g.arc(sx, 22, 8, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.moveTo(sx + 6, 28); g.lineTo(sx + 12, 34); g.stroke();
  sx -= 52;
  rr(g, sx - 12, 14, 24, 9, 4.5); g.stroke(); rr(g, sx - 12, 27, 24, 9, 4.5); g.stroke();
  // Dynamic Island: a small black pill with the camera.
  rr(g, SW / 2 - 120, 6, 240, 38, 19); g.fillStyle = '#000'; g.fill();
  g.beginPath(); g.arc(SW / 2 + 92, 25, 7, 0, Math.PI * 2); g.fillStyle = '#121a2a'; g.fill();
}

function dock(g, icons, running) {
  const n = icons.length, size = 80, gap = 14;
  const w = n * size + (n - 1) * gap + 34, x0 = (SW - w) / 2, y0 = SH - DOCK_H - 12;
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.18)'; g.shadowBlur = 40; g.shadowOffsetY = 10;
  rr(g, x0, y0, w, DOCK_H, 30); g.fillStyle = 'rgba(255,255,255,0.42)'; g.fill();
  g.shadowColor = 'transparent';
  g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.75)'; g.stroke();
  icons.forEach(([name, img], i) => {
    const x = x0 + 17 + i * (size + gap), y = y0 + 10;
    if (img.complete && img.naturalWidth) g.drawImage(img, x, y, size, size);
    if (running.includes(name)) { g.beginPath(); g.arc(x + size / 2, y0 + DOCK_H - 7, 3.5, 0, Math.PI * 2); g.fillStyle = 'rgba(29,29,31,0.7)'; g.fill(); }
  });
  g.restore();
}

// What the menu bar lists for Finder and Chrome; the other apps bring their own (apps.js).
const MENUS = { finder: ['File', 'Edit', 'View', 'Go', 'Window', 'Help'], chrome: ['File', 'Edit', 'View', 'History', 'Bookmarks', 'Window', 'Help'] };
const NAMES = { finder: 'Finder', chrome: 'Chrome' };

export function makeScreen(canvas) {
  canvas.width = SW; canvas.height = SH;
  const g = canvas.getContext('2d');
  const wall = wallpaper();
  const icons = ICONS.map((n) => { const img = new Image(); img.src = ICON_FILE(n); return [n, img]; });
  const dockIcons = icons.filter(([n]) => n !== 'simulator');
  const iconOf = (n) => icons.find(([k]) => k === n)[1];
  const ready = Promise.all(icons.map(([, img]) => new Promise((r) => { if (img.complete) r(); else { img.onload = r; img.onerror = r; } })));

  const work = SH - MENU - DOCK_H - 30;
  const free = R(480, 200, 1080, 700), left = R(12, MENU + 10, SW / 2 - 18, work), right = R(SW / 2 + 6, MENU + 10, SW / 2 - 18, work);
  const full = R(0, MENU, SW, SH - MENU);
  const editorRest = R(110, 120, 1000, 660), browserRest = R(1100, 300, 860, 640), claudeRest = R(640, 200, 760, 880);
  const browserFront = R(280, 110, 1480, 980), appFront = R(250, 96, 1548, 1020);
  // Window moves act on the window in front; each window keeps its own frame when another app comes forward.
  const FRAMES = { finder: { free, left, right, full }, chrome: { free: browserFront, left, right, full } };
  for (const id of Object.keys(APPS)) FRAMES[id] = { free: id === 'calendar' ? R(330, 130, 1390, 960) : appFront, left, right, full };

  // Live state: when each thing last happened (seconds on the demo's clock). Far past means "never".
  const NEVER = -1e9;
  const s = {
    tabs: { n: 3, change: 0, at: NEVER, sel: 2 },
    missionIn: NEVER, missionOut: NEVER, exposeIn: NEVER, exposeOut: NEVER, claudeOpen: NEVER, claudeClose: NEVER, playPause: NEVER,
    spotlight: NEVER, spotlightOut: NEVER, spotlightText: 'Simulator', screenshot: NEVER, front: 'calendar',
  };
  for (const id of Object.keys(FRAMES)) s[id] = { from: FRAMES[id].free, to: FRAMES[id].free, at: NEVER };
  // Each app's own state (apps.js), plus Finder's and Chrome's.
  const ui = Object.fromEntries(Object.entries(APPS).map(([id, a]) => [id, a.state()]));
  ui.finder = { hist: ['Sources', 'tapdeck'], pos: 1, extra: [], tabs: 1, tabsAt: NEVER, info: false, infoAt: NEVER, second: NEVER };
  ui.chrome = { addrAt: NEVER, reloadAt: NEVER, findAt: NEVER };

  /// A window's frame now: it eases from where it was to where the last gesture sent it.
  const rectOf = (w, t) => lerpRect(s[w].from, s[w].to, easeInOutCubic(clamp((t - s[w].at) / 0.34)));
  const missionOpen = (t) => t >= s.missionIn && t < s.missionOut;
  const exposeOpen = (t) => t >= s.exposeIn && t < s.exposeOut;
  const pop = (t, at, dur) => clamp((t - at) / 0.14) * (1 - smooth(at + dur - 0.2, at + dur, t));

  // Finder's and Chrome's pack gestures, in the same shape as the apps' ops: (state, now) → what happened, if not the usual.
  const finderOps = {
    newFolder(f, t) {
      if (f.hist[f.pos] !== 'tapdeck') { f.hist = [...f.hist.slice(0, f.pos + 1), 'tapdeck']; f.pos = f.hist.length - 1; }
      if (f.extra.length >= 3) return 'New folder: enough folders for now';
      f.extra.push([f.extra.length ? `untitled folder ${f.extra.length + 1}` : 'untitled folder', t]);
    },
    // The Go to Folder sheet, with a path typed in; then that folder opens.
    goToFolder(f, t) {
      const to = f.hist[f.pos] === 'Sources' ? 'tapdeck' : 'Sources';
      palette(f, t, 'Go to Folder', to === 'Sources' ? '~/Documents/tapdeck/Sources' : '~/Documents/tapdeck', [to === 'Sources' ? '~/Documents/tapdeck/Sources' : '~/Documents/tapdeck']);
      f.hist = [...f.hist.slice(0, f.pos + 1), to]; f.pos = f.hist.length - 1;
    },
    getInfo(f, t) { f.info = !f.info; f.infoAt = t; return f.info ? 'Get Info' : 'Close Info'; },
    back(f) { if (f.pos === 0) return 'Back: nothing earlier'; f.pos--; },
    forward(f) { if (f.pos >= f.hist.length - 1) return 'Forward: nothing later'; f.pos++; },
    copyPath(f, t) {
      const path = f.hist[f.pos] === 'Sources' ? '~/Documents/tapdeck/Sources' : '~/Documents/tapdeck';
      toast(f, `Copied ${path}`, t);
    },
    // Finder has no Cut: copy a file, then this moves it here.
    moveHere(f, t) {
      if (f.hist[f.pos] !== 'tapdeck') return 'Move item here: open the tapdeck folder first';
      if (f.extra.some(([n]) => n === 'notes.md')) return 'Move item here: notes.md is already here';
      f.extra.push(['notes.md', t]);
      toast(f, 'Moved notes.md here', t);
    },
  };
  const chromeOps = {
    addressBar(c, t) { c.addrAt = t; },
    reload(c, t) { c.reloadAt = t; },
    find(c, t) { c.findAt = t; },
    nextTab() { s.tabs = { ...s.tabs, change: 0, sel: ((s.tabs.sel ?? s.tabs.n - 1) + 1) % s.tabs.n }; },
  };

  /// What the gestures do to the screen. Each records "now" so draw() animates it the way the film does.
  const act = {
    move(name, t) { const w = s.front; s[w] = { from: rectOf(w, t), to: FRAMES[w][name], at: t }; },
    frontFrame: () => Object.keys(FRAMES[s.front]).find((k) => FRAMES[s.front][k] === s[s.front].to),
    missionControl(t) {
      // Stays open until it's closed: another hold, any other gesture, or a long while untouched. Returns true if it opened.
      if (missionOpen(t)) { s.missionOut = t; return false; }
      s.missionIn = t; s.missionOut = t + 8;
      return true;
    },
    closeMissionControl(t) { if (missionOpen(t)) s.missionOut = t; if (exposeOpen(t)) s.exposeOut = t; },
    appExpose(t) {
      if (exposeOpen(t)) { s.exposeOut = t; return false; }
      s.exposeIn = t; s.exposeOut = t + 8;
      return true;
    },
    toggleClaude(t) {
      const open = t >= s.claudeOpen && t < s.claudeClose;
      if (open) s.claudeClose = t; else { s.claudeOpen = t; s.claudeClose = Infinity; }
      return !open;
    },
    playPause(t) { s.playPause = t; },
    spotlight(t) { s.spotlight = t; s.spotlightOut = t + 1.9; },
    screenshot(t) { s.screenshot = t; },
    // Chrome starts with three tabs: closing takes the front one away (one always stays), reopening brings back up to four.
    closeTab(t) { if (s.tabs.n <= 1) return false; s.tabs = { n: s.tabs.n - 1, change: -1, at: t, sel: s.tabs.n - 2 }; return true; },
    reopenTab(t) { if (s.tabs.n >= TABS.length) return false; s.tabs = { n: s.tabs.n + 1, change: 1, at: t, sel: s.tabs.n }; return true; },
    /// One of the front app's own pack gestures, by name (apps.js, or Finder's and Chrome's above).
    op(name, t) {
      const f = s.front, ops = f === 'finder' ? finderOps : f === 'chrome' ? chromeOps : APPS[f].ops;
      return ops[name](ui[f], t);
    },
    front(app) { s.front = app; },
  };

  function draw(t) {
    g.globalAlpha = 1;
    g.drawImage(wall, 0, 0);
    const front = s.front, generic = !!APPS[front];
    if (generic) tick(ui[front], t);

    const mc = easeInOutCubic(clamp((t - s.missionIn) / 0.35)) * (1 - easeInOutCubic(clamp((t - s.missionOut) / 0.35)));
    const ex = easeInOutCubic(clamp((t - s.exposeIn) / 0.35)) * (1 - easeInOutCubic(clamp((t - s.exposeOut) / 0.35)));
    const grid = [R(220, 250, 740, 440), R(1090, 250, 740, 440), R(220, 760, 740, 440), R(1090, 760, 740, 440)];
    const fit = (r, cell) => { const k = Math.min(cell.w / r.w, cell.h / r.h); return R(cell.x + (cell.w - r.w * k) / 2, cell.y + (cell.h - r.h * k) / 2, r.w * k, r.h * k); };
    const fr = front === 'finder' ? rectOf('finder', t) : free, cr = rectOf('chrome', t);
    const tabs = { ...s.tabs, k: clamp((t - s.tabs.at) / 0.3) };
    const chromeFront = front === 'chrome';
    const claudeK = t >= s.claudeOpen && t < s.claudeClose ? clamp((t - s.claudeOpen) / 0.4) : 0;
    const scaleIn = (r, k) => R(r.x + r.w * (1 - k) / 2, r.y + r.h * (1 - k) / 2, r.w * k, r.h * k);
    const fv = ui.finder, folder = fv.hist[fv.pos];
    const finderView = { folder, extra: fv.extra, tabs: fv.tabs, tabsAt: fv.tabsAt };
    const cv = ui.chrome;
    const chromeFx = { addr: pop(t, cv.addrAt, 1.6), reload: cv.reloadAt > NEVER ? clamp((t - cv.reloadAt) / 0.7) : 1, find: pop(t, cv.findAt, 2.2) };
    const drawFront = (r) => {
      if (generic) drawApp(g, front, r, ui[front], t, { wall });
      else if (chromeFront) { browser(g, r, 1, tabs, chromeFx); overlays(g, r, cv, t); }
      else {
        finder(g, r, 1, finderView, t); overlays(g, r, fv, t);
      }
    };

    // Behind the front app, the others rest in their own spots unless a gesture snapped or filled one while it was in front.
    let ed = editorRest, br = s.chrome.to === browserFront ? browserRest : cr, cl = claudeRest;
    if (mc > 0) {
      g.filter = `blur(${18 * mc}px)`; g.drawImage(wall, 0, 0); g.filter = 'none';
      g.fillStyle = `rgba(0,0,0,${0.12 * mc})`; g.fillRect(0, 0, SW, SH);
      ed = lerpRect(ed, fit(ed, grid[0]), mc); br = lerpRect(br, fit(br, grid[1]), mc); cl = lerpRect(cl, fit(cl, grid[3]), mc);
    }
    editor(g, ed, 1);
    if (!chromeFront) browser(g, br, 1, tabs);
    if (mc > 0 && !generic) claude(g, cl, mc);
    if (front !== 'finder') finder(g, mc > 0 ? lerpRect(fr, fit(fr, grid[2]), mc) : fr, 1, finderView, t);
    // App Exposé: everything else blurs away and the front app's windows come forward.
    if (ex > 0) {
      g.save(); g.globalAlpha = ex; g.filter = 'blur(18px)'; g.drawImage(wall, 0, 0); g.filter = 'none';
      g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(0, 0, SW, SH); g.restore();
    }
    const exCell = (r, i, n) => fit(r, R(200 + i * (1650 / n), 230, 1650 / n - 40, 840));
    const second = front === 'finder' && t - fv.second < 30;
    let fRect = generic ? rectOf(front, t) : chromeFront ? cr : rectOf('finder', t);
    if (mc > 0) fRect = lerpRect(fRect, fit(fRect, grid[front === 'finder' ? 2 : generic ? 3 : 1]), mc);
    if (ex > 0) fRect = lerpRect(fRect, exCell(fRect, 0, second ? 2 : 1), ex);
    drawFront(fRect);
    if (second) {   // Finder's New window: a second window, cascaded
      const k = easeOutBack(clamp((t - fv.second) / 0.35));
      let r2 = R(fRect.x + 70, fRect.y + 70, fRect.w * 0.9, fRect.h * 0.9);
      if (ex > 0) r2 = lerpRect(r2, exCell(r2, 1, 2), ex);
      finder(g, scaleIn(r2, 0.9 + 0.1 * k), clamp(k * 2), { folder: 'tapdeck', extra: [], tabs: 1 }, t);
    }
    if (front === 'finder') {
      const ik = fv.info ? easeOutCubic(clamp((t - fv.infoAt) / 0.25)) : 1 - easeOutCubic(clamp((t - fv.infoAt) / 0.2));
      info(g, R(fRect.x + fRect.w - 200, fRect.y + 80, 460, 420), folder, ik * (1 - mc) * (1 - ex));
    }
    if (mc > 0) {
      g.globalAlpha = mc;
      ['Zed', 'Chrome', 'Finder', generic ? APPS[front].label || APPS[front].name : 'Claude'].forEach((n, i) => text(g, n, grid[i].x + grid[i].w / 2, grid[i].y + grid[i].h + 44, 26, '#ffffff', 600, 'center'));
      for (let i = 0; i < 3; i++) { rr(g, SW / 2 - 330 + i * 230, MENU + 26, 200, 120, 14); g.save(); g.clip(); g.drawImage(wall, SW / 2 - 330 + i * 230, MENU + 26, 200, 120); g.restore(); g.strokeStyle = i === 0 ? '#ffffff' : 'rgba(255,255,255,0.5)'; g.lineWidth = i === 0 ? 4 : 2; g.stroke(); }
      g.globalAlpha = 1;
    }
    if (ex > 0) { g.globalAlpha = ex; text(g, generic ? APPS[front].name : NAMES[front], SW / 2, 1150, 30, '#ffffff', 600, 'center'); g.globalAlpha = 1; }
    if (claudeK > 0) claude(g, scaleIn(R(560, 120, 920, 1000), 0.88 + 0.12 * easeOutBack(claudeK, 1.2)), clamp(claudeK * 2));
    // Play / Pause HUD: a light glass square.
    const pp = clamp((t - s.playPause) / 0.2) * (1 - smooth(s.playPause + 0.85, s.playPause + 1.15, t));
    if (pp > 0) {
      g.save(); g.globalAlpha = pp;
      const k = 0.85 + 0.15 * easeOutBack(clamp((t - s.playPause) / 0.3));
      const cx = SW / 2, cy = SH / 2, sz = 300 * k;
      g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 50;
      rr(g, cx - sz / 2, cy - sz / 2, sz, sz, 46 * k); g.fillStyle = 'rgba(246,246,248,0.92)'; g.fill(); g.shadowColor = 'transparent';
      g.fillStyle = INK;
      g.beginPath(); g.moveTo(cx - 80 * k, cy - 55 * k); g.lineTo(cx - 10 * k, cy); g.lineTo(cx - 80 * k, cy + 55 * k); g.closePath(); g.fill();
      g.fillRect(cx + 15 * k, cy - 55 * k, 24 * k, 110 * k); g.fillRect(cx + 56 * k, cy - 55 * k, 24 * k, 110 * k);
      g.restore();
    }

    // Spotlight typing "Simulator".
    const sp = clamp((t - s.spotlight) / 0.18) * (1 - smooth(s.spotlightOut - 0.1, s.spotlightOut + 0.1, t));
    if (sp > 0) {
      g.save(); g.globalAlpha = sp;
      const bx = SW / 2 - 640, by = 300;
      const n = Math.max(0, Math.min(s.spotlightText.length, Math.floor((t - s.spotlight - 0.12) / 0.055)));
      const shown = s.spotlightText.slice(0, n), results = n === s.spotlightText.length;
      g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 70; g.shadowOffsetY = 20;
      rr(g, bx, by, 1280, results ? 250 : 120, 34); g.fillStyle = 'rgba(248,248,250,0.96)'; g.fill(); g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1.5; g.stroke();
      g.strokeStyle = INK2; g.lineWidth = 5; g.beginPath(); g.arc(bx + 66, by + 56, 20, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(bx + 81, by + 71); g.lineTo(bx + 96, by + 86); g.stroke();
      text(g, shown, bx + 126, by + 78, 54, INK);
      if (Math.floor(t * 4) % 2 === 0 || n < s.spotlightText.length) { g.font = `400 54px ${FONT}`; const w = g.measureText(shown).width; g.fillStyle = '#3d8af7'; g.fillRect(bx + 130 + w, by + 32, 3, 56); }
      if (results) {
        g.fillStyle = LINE; g.fillRect(bx, by + 120, 1280, 1.5);
        rr(g, bx + 24, by + 142, 1232, 86, 18); g.fillStyle = '#3d8af7'; g.fill();
        const img = iconOf('simulator'); if (img.complete && img.naturalWidth) g.drawImage(img, bx + 40, by + 147, 76, 76);
        text(g, 'Simulator', bx + 132, by + 197, 34, '#ffffff', 600);
        text(g, 'Application', bx + 1230, by + 196, 28, 'rgba(255,255,255,0.8)', 400, 'right');
      }
      g.restore();
    }

    dock(g, dockIcons, ['finder', 'chrome', 'zed', generic ? APPS[front].dock : front]);

    // Screenshot: a flash, then a thumbnail in the corner.
    const shot = t - s.screenshot;
    if (shot > 0 && shot < 1.9) {
      const thumbIn = easeOutCubic(clamp((shot - 0.15) / 0.35)) * (1 - smooth(1.55, 1.85, shot));
      if (thumbIn > 0) {
        const w = 380, h = w / 1.532, x = SW - w - 40 + (1 - thumbIn) * 460, y = SH - h - DOCK_H - 40;
        g.save(); g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 40;
        rr(g, x, y, w, h, 16); g.fillStyle = '#fff'; g.fill(); g.shadowColor = 'transparent';
        g.save(); rr(g, x, y, w, h, 16); g.clip(); g.drawImage(canvas, 0, 0, SW, SH, x, y, w, h); g.restore();
        rr(g, x, y, w, h, 16); g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke();
        g.restore();
      }
      const flash = 1 - smooth(0, 0.3, shot);
      if (flash > 0) { g.fillStyle = `rgba(255,255,255,${0.9 * flash})`; g.fillRect(0, 0, SW, SH); }
    }

    if (claudeK > 0.3) menuBar(g, 'Claude', APPS.claude.menu);
    else menuBar(g, generic ? APPS[front].name : NAMES[front], generic ? APPS[front].menu : MENUS[front]);
    g.fillStyle = '#000';
    for (const [x, sx] of [[0, 1], [SW, -1]]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + sx * 40, 0); g.arcTo(x, 0, x, 40, 40); g.closePath(); g.fill(); }
  }

  return { draw, act, ready, size: [SW, SH] };
}
