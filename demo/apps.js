// The apps that can come to the front of the demo's Mac, besides Finder and Chrome (screen.js). Each one is a window
// drawn on the canvas, the live state that window shows, and ops: what each of its pack's gestures does to it
// (Sources/Config/Packs.swift). An op changes the state, records when, and may return what happened this time;
// draw() animates from those times, the way screen.js does. Names, people and text on screen are made up.
import { clamp, smooth, easeOutBack, easeInOutCubic } from './ease.js';
import { FONT, MONO, INK, INK2, LINE, FAINT, R, rr, bar, text, windowShell, sparkle } from './draw.js?v=20261202b';

const NEVER = -1e9;
const ease = (t, at, d = 0.3) => easeInOutCubic(clamp((t - at) / d));
/// 0 → 1 as something switches on, 1 → 0 as it switches off.
const shown = (on, at, t, d = 0.28) => (on ? ease(t, at, d) : 1 - ease(t, at, d));
/// Something that pops up for `dur` seconds: fades in, stays, fades out.
const pulse = (t, at, dur) => clamp((t - at) / 0.14) * (1 - smooth(at + dur - 0.2, at + dur, t));
/// Text typed out from `at`, a character every `rate` seconds.
const typed = (s, at, t, rate = 0.045) => s.slice(0, Math.max(0, Math.floor((t - at) / rate)));
const flip = (st, key, t) => { st[key] = !st[key]; st[key + 'At'] = t; return st[key]; };
const toast = (st, msg, t) => { st.toast = { text: msg, at: t }; };
/// A search box or command palette over the window, with the query typed in.
const palette = (st, t, placeholder, query, items) => { st.palette = { placeholder, query, items, at: t, dur: 2.2 }; };
/// Back and forward through st.pages: `hist` is the pages visited, `pos` where we are in it.
function go(st, t, step) {
  const pos = st.pos + step;
  if (pos < 0 || pos >= st.hist.length) return false;
  st.pos = pos; st.cur = st.hist[pos]; st.pageAt = t;
  return true;
}
function open(st, t, page) {
  st.hist = [...st.hist.slice(0, st.pos + 1), page]; st.pos = st.hist.length - 1; st.cur = page; st.pageAt = t;
}

// ---- Overlays every app shares: a palette near the top of the window, a toast near the bottom.

function drawPalette(g, r, p, t, dark, accent) {
  if (!p) return;
  const k = pulse(t, p.at, p.dur);
  if (k <= 0) return;
  const w = Math.min(860, r.w * 0.64), x = r.x + (r.w - w) / 2, y = r.y + 120 - (1 - k) * 14;
  const h = 92 + p.items.length * 58 + (p.items.length ? 18 : 0);
  const q = typed(p.query, p.at + 0.2, t);
  g.save(); g.globalAlpha *= k;
  g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 60; g.shadowOffsetY = 18;
  rr(g, x, y, w, h, 22); g.fillStyle = dark ? '#2a2a2e' : '#ffffff'; g.fill(); g.shadowColor = 'transparent';
  g.lineWidth = 1.5; g.strokeStyle = dark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.14)'; g.stroke();
  const ink = dark ? '#f2f2f2' : INK, ink2 = dark ? 'rgba(242,242,242,0.5)' : 'rgba(29,29,31,0.42)';
  g.strokeStyle = ink2; g.lineWidth = 4; g.beginPath(); g.arc(x + 44, y + 44, 13, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(x + 54, y + 54); g.lineTo(x + 64, y + 64); g.stroke();
  text(g, q || p.placeholder, x + 86, y + 56, 30, q ? ink : ink2);
  if (Math.floor(t * 3) % 2 === 0) { g.font = `400 30px ${FONT}`; g.fillStyle = accent; g.fillRect(x + 88 + (q ? g.measureText(q).width : 0), y + 28, 3, 36); }
  if (p.items.length) {
    g.fillStyle = dark ? 'rgba(255,255,255,0.1)' : LINE; g.fillRect(x, y + 88, w, 1.5);
    const n = Math.min(p.items.length, Math.floor(clamp((t - p.at - 0.2 - p.query.length * 0.045) / 0.25) * p.items.length + 0.999));
    p.items.slice(0, n).forEach((it, i) => {
      const iy = y + 104 + i * 58;
      if (i === 0) { rr(g, x + 14, iy, w - 28, 50, 12); g.fillStyle = accent; g.fill(); }
      text(g, it, x + 40, iy + 34, 25, i === 0 ? '#ffffff' : ink);
    });
  }
  g.restore();
}

function drawToast(g, r, tt, t, dark) {
  if (!tt) return;
  const k = pulse(t, tt.at, 1.9);
  if (k <= 0) return;
  g.font = `500 26px ${FONT}`;
  const w = g.measureText(tt.text).width + 70, x = r.x + (r.w - w) / 2, y = r.y + r.h - 110 + (1 - k) * 16;
  g.save(); g.globalAlpha *= k;
  g.shadowColor = 'rgba(0,0,0,0.28)'; g.shadowBlur = 40; g.shadowOffsetY = 10;
  rr(g, x, y, w, 62, 31); g.fillStyle = dark ? 'rgba(60,60,66,0.96)' : 'rgba(30,30,32,0.9)'; g.fill(); g.shadowColor = 'transparent';
  text(g, tt.text, x + w / 2, y + 41, 26, '#ffffff', 500, 'center');
  g.restore();
}

/// The palette and toast over a window at `r`; Finder and Chrome (screen.js) use them too.
export function overlays(g, r, st, t, dark = false, accent = '#3d8af7') {
  g.save(); rr(g, r.x, r.y, r.w, r.h, 24); g.clip();
  drawPalette(g, r, st.palette, t, dark, accent);
  drawToast(g, r, st.toast, t, dark);
  g.restore();
}
export { palette, toast };

/// Draws one app's window at `r` with everything on top of it.
export function drawApp(g, id, r, st, t, env) {
  const app = APPS[id];
  app.draw(g, r, st, t, env);
  overlays(g, r, st, t, app.dark, app.accent);
}

// ---- Calendar: the app in front for Everyday Mac. It has no pack, so only the Everyday Mac gestures act.

function calendar(g, r, st, t) {
  const sb = 250;
  const done = windowShell(g, r, '', { sidebar: sb });
  [['Home', '#3d8af7'], ['Work', '#ff9f0a'], ['Launch', '#bf5af2'], ['Birthdays', '#30d158']].forEach(([n, c], i) => {
    g.beginPath(); g.arc(r.x + 40, r.y + 112 + i * 44, 9, 0, Math.PI * 2); g.fillStyle = c; g.fill();
    text(g, n, r.x + 62, r.y + 120 + i * 44, 21, INK);
  });
  const x0 = r.x + sb + 30, w = r.w - sb - 60;
  text(g, 'November', x0, r.y + 120, 44, INK, 700); g.font = `700 44px ${FONT}`;
  text(g, '2026', x0 + g.measureText('November ').width, r.y + 120, 44, 'rgba(29,29,31,0.4)', 400);
  const cw = w / 7, top = r.y + 160, ch = Math.min(150, (r.y + r.h - top - 30) / 5.4);
  ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((d, i) => text(g, d, x0 + i * cw + cw - 14, top + 26, 19, INK2, 400, 'right'));
  const events = { 10: ['Teaser cut', '#bf5af2'], 17: ['Ship 1.1', '#bf5af2'], 19: ['Dentist', '#3d8af7'], 24: ['Team sync', '#ff9f0a'], 27: ['Gym', '#30d158'] };
  for (let i = 0; i < 35; i++) {
    const day = i - 5, x = x0 + (i % 7) * cw, y = top + 40 + Math.floor(i / 7) * ch;
    g.fillStyle = LINE; g.fillRect(x, y, cw, 1.5);
    if (day < 1 || day > 30) continue;
    if (day === 17) { g.beginPath(); g.arc(x + cw - 32, y + 28, 22, 0, Math.PI * 2); g.fillStyle = '#ff3b30'; g.fill(); }
    text(g, String(day), x + cw - 32, y + 37, 24, day === 17 ? '#ffffff' : INK, day === 17 ? 600 : 400, 'center');
    if (events[day] && y + 90 < r.y + r.h) { rr(g, x + 8, y + 58, cw - 16, 34, 7); g.fillStyle = events[day][1] + '33'; g.fill(); text(g, events[day][0], x + 18, y + 82, 18, events[day][1], 600); }
  }
  done();
}

// ---- Claude (the claude pack).

const CLAUDE = '#D97757';
function claude(g, r, st, t) {
  const done = windowShell(g, r, '', { titleBar: '#faf9f5', fill: '#faf9f5' });
  const sw = 320 * shown(st.sidebar, st.sidebarAt, t);
  if (sw > 1) {
    g.save(); g.beginPath(); g.rect(r.x, r.y + 59, sw, r.h); g.clip();
    g.fillStyle = '#f2f0e8'; g.fillRect(r.x, r.y + 59, sw, r.h);
    rr(g, r.x + 18, r.y + 82, 284, 50, 12); g.fillStyle = '#ffffff'; g.fill();
    text(g, '+  New session', r.x + 38, r.y + 115, 22, INK, 600);
    text(g, 'Recents', r.x + 30, r.y + 176, 18, INK2, 600);
    st.sessions.forEach((s, i) => {
      const y = r.y + 192 + i * 50;
      if (i === st.cur) { rr(g, r.x + 14, y, 292, 44, 10); g.fillStyle = 'rgba(217,119,87,0.16)'; g.fill(); }
      g.save(); g.beginPath(); g.rect(r.x, y, 290, 44); g.clip(); text(g, s.name, r.x + 30, y + 30, 20, INK); g.restore();
      if (s.waiting) { g.beginPath(); g.arc(r.x + 290, y + 22, 7, 0, Math.PI * 2); g.fillStyle = CLAUDE; g.fill(); }
    });
    g.restore();
    g.fillStyle = LINE; g.fillRect(r.x + sw, r.y + 59, 1.5, r.h);
  }
  const th = 300 * shown(st.term, st.termAt, t);
  const mx = r.x + sw, mw = r.w - sw, bottom = r.y + r.h - th;
  // The Changes or Browser pane on the right; switching from one to the other slides the new one in.
  const pk = ease(t, st.paneAt, 0.3), pw = (st.pane ? pk : 1 - pk) * mw * 0.42, paneKind = st.pane || st.lastPane;
  const cw = mw - pw;
  const k = ease(t, st.pageAt, 0.3), sk = shown(st.split, st.splitAt, t);
  // Split view: the session next to this one fills the right half.
  const lw = cw * (1 - 0.5 * sk);
  sessionView(g, mx, lw, st.sessions[st.cur], 0.3 + 0.7 * k);
  if (sk > 0) {
    const other = st.sessions[(st.cur + 1) % st.sessions.length];
    g.save(); g.globalAlpha *= sk; sessionView(g, mx + lw, cw - lw, other, 1); g.restore();
    g.fillStyle = LINE; g.fillRect(mx + lw, r.y + 59, 1.5, bottom - r.y - 59);
  }
  if (pw > 1) {
    const px = mx + cw;
    g.save(); g.beginPath(); g.rect(px, r.y + 59, pw, bottom - r.y - 59); g.clip();
    g.fillStyle = '#ffffff'; g.fillRect(px, r.y + 59, pw, bottom - r.y - 59);
    g.fillStyle = LINE; g.fillRect(px, r.y + 59, 1.5, bottom - r.y - 59);
    if (paneKind === 'changes') {
      text(g, 'Changes', px + 26, r.y + 100, 20, INK, 600); text(g, 'water.js  +3 −2', px + 26, r.y + 136, 18, INK2, 400, 'left', MONO);
      [['-', 'const tip = 0.06;'], ['+', 'const tip = 0.035;'], [' ', 'function ripple(p) {'], ['-', '  grow(p, 1.4);'], ['+', '  grow(p, 0.9);'], ['+', '  fade(p, 0.2);'], [' ', '}']]
        .forEach(([m, l], i) => {
          const y = r.y + 160 + i * 40;
          if (m !== ' ') { g.fillStyle = m === '+' ? 'rgba(52,199,89,0.14)' : 'rgba(255,59,48,0.12)'; g.fillRect(px + 2, y, pw, 38); }
          text(g, `${m} ${l}`, px + 22, y + 27, 19, m === '+' ? '#1a7f37' : m === '-' ? '#cf222e' : INK2, 400, 'left', MONO);
        });
    } else {
      rr(g, px + 20, r.y + 76, pw - 40, 40, 20); g.fillStyle = '#f1f1f3'; g.fill();
      text(g, 'localhost:4321', px + 44, r.y + 103, 18, INK2);
      text(g, 'Tap. Watch the Mac answer.', px + pw / 2, r.y + 190, 22, INK, 700, 'center');
      [0.7, 0.5].forEach((f, i) => bar(g, px + pw * (1 - f) / 2, r.y + 214 + i * 24, pw * f, 10, FAINT));
      rr(g, px + 40, r.y + 280, pw - 80, 150, 16); const gr = g.createLinearGradient(px, r.y + 280, px + pw, r.y + 430);
      gr.addColorStop(0, '#9cc7f5'); gr.addColorStop(1, '#ffb6d6'); g.fillStyle = gr; g.fill();
    }
    g.restore();
  }
  /// One session's chat in the column from `mx`, `mw` wide.
  function sessionView(g, mx, mw, s, alpha) {
    g.save(); g.beginPath(); g.rect(mx, r.y + 59, mw, bottom - r.y - 59); g.clip(); g.globalAlpha *= alpha;
    if (s.fresh) {
      const cy = r.y + 59 + (bottom - r.y - 59) * 0.36;
      sparkle(g, mx + mw / 2, cy, 34, CLAUDE);
      text(g, 'What should we build?', mx + mw / 2, cy + 88, 40, INK, 500, 'center');
      rr(g, mx + 70, cy + 130, mw - 140, 120, 24); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,0.1)'; g.stroke();
      text(g, 'Describe a task…', mx + 100, cy + 182, 23, 'rgba(29,29,31,0.4)');
    } else {
      text(g, s.name, mx + 50, r.y + 120, 26, INK, 600);
      g.font = `400 24px ${FONT}`;
      const bw = Math.min(mw - 160, g.measureText(s.ask).width + 60);
      rr(g, mx + mw - 50 - bw, r.y + 160, bw, 64, 20); g.fillStyle = '#efece3'; g.fill();
      g.save(); g.beginPath(); g.rect(mx + mw - 50 - bw, r.y + 160, bw, 64); g.clip();
      text(g, s.ask, mx + mw - 50 - bw + 30, r.y + 201, 24, INK); g.restore();
      sparkle(g, mx + 70, r.y + 280, 18, CLAUDE);
      [0.86, 0.92, 0.7, 0.8, 0.55].forEach((f, i) => { if (r.y + 268 + i * 36 < bottom - 160) bar(g, mx + 110, r.y + 268 + i * 36, (mw - 180) * f, 14, FAINT); });
      // A session waiting on you asks for a decision.
      if (s.waiting) { rr(g, mx + 70, bottom - 230, mw - 140, 70, 16); g.fillStyle = 'rgba(217,119,87,0.14)'; g.fill(); text(g, 'Allow Claude to run swift test?', mx + 96, bottom - 186, 21, INK, 600); }
      rr(g, mx + 70, bottom - 130, mw - 140, 90, 22); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,0.1)'; g.stroke();
      text(g, 'Reply…', mx + 100, bottom - 75, 23, 'rgba(29,29,31,0.4)');
    }
    g.restore();
  }
  if (th > 1) {
    g.fillStyle = '#1f1e1d'; g.fillRect(mx, bottom, mw, th);
    text(g, 'Terminal', mx + 30, bottom + 40, 20, 'rgba(255,255,255,0.6)', 600);
    [['~/tapdeck $ swift test', '#e8e6e3'], ['✔ Test run with 150 tests passed after 2.4 seconds.', '#7fd88f'], ['~/tapdeck $ ', '#e8e6e3']]
      .forEach(([l, c], i) => text(g, l, mx + 30, bottom + 92 + i * 38, 22, c, 400, 'left', MONO));
  }
  done();
}

const claudeOps = {
  newSession(st, t) {
    st.sessions = [{ name: 'New session', fresh: true }, ...st.sessions.filter((s) => !s.fresh)].slice(0, 7);
    st.cur = 0; st.pageAt = t;
  },
  palette(st, t) { palette(st, t, 'Search commands…', '', ['New session', 'Show changes', 'Show browser', 'Split view']); },
  // Changes and Browser share the pane on the right: the same gesture again closes it.
  changes(st, t) { return showPane(st, 'changes', t) ? 'Show changes' : 'Hide changes'; },
  browser(st, t) { return showPane(st, 'browser', t) ? 'Show browser' : 'Hide browser'; },
  nextWaiting(st, t) {
    const i = st.sessions.findIndex((s) => s.waiting);
    if (i < 0) return 'Next waiting session: none is waiting on you';
    st.cur = i; st.pageAt = t;
    setTimeout(() => { st.sessions[i].waiting = false; }, 2500);   // you answered it
  },
  split(st, t) { return flip(st, 'split', t) ? 'Split view' : 'Close split view'; },
  terminal(st, t) { return flip(st, 'term', t) ? 'Show terminal' : 'Hide terminal'; },
};
const showPane = (st, kind, t) => {
  st.pane = st.pane === kind ? null : kind;
  st.lastPane = kind; st.paneAt = t;
  return st.pane === kind;
};

// ---- Terminals: Ghostty (the terminal pack), and Claude Code in Ghostty (the Claude Code & Codex pack on top).

const TERM_BG = '#1c1d22', TERM_FG = '#e4e4e7', GREEN = '#86d993', DIM = 'rgba(228,228,231,0.5)';
const shell = (cwd = '~/tapdeck') => [[`${cwd} `, '#7aa2f7'], ['❯ ', GREEN]];

/// One terminal pane: lines of [text, colour] runs, and commands typed into it (with the output they print).
function pane(g, x, y, w, h, lines, prompt, t, caret) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const rows = [];
  for (const l of lines) {
    if (!l.cmd) { rows.push(l); continue; }
    const s = typed(l.cmd, l.at, t, 0.06);
    rows.push([...prompt, [s, TERM_FG]]);
    if (s.length < l.cmd.length) return finish(true);
    if (l.submit === false) return finish(true);
    const since = t - l.at - l.cmd.length * 0.06 - 0.2;
    l.out.forEach((o, i) => { if (since > i * 0.08) rows.push(o); });
    if (since < l.out.length * 0.08) return finish(false);
  }
  rows.push([...prompt]);
  return finish(true);
  function finish(withCaret) {
    const max = Math.floor((h - 20) / 46);
    const first = Math.max(0, rows.length - max);
    rows.slice(first).forEach((runs, i) => {
      let cx = x + 26;
      const cy = y + 56 + i * 46;
      g.font = `400 30px ${MONO}`;
      for (const [s, c] of runs) {
        if (c === 'box') { rr(g, cx, cy - 38, w - 60, 52, 10); g.lineWidth = 2; g.strokeStyle = CLAUDE; g.stroke(); continue; }
        g.fillStyle = c; g.fillText(s, cx, cy); cx += g.measureText(s).width;
      }
      if (withCaret && caret && i === Math.min(rows.length, max) - 1 && Math.floor(t * 2) % 2 === 0) { g.fillStyle = TERM_FG; g.fillRect(cx + 2, cy - 28, 16, 36); }
    });
    g.restore();
  }
}

function terminal(g, r, st, t, env, cc) {
  const done = windowShell(g, r, '', { titleBar: '#26272d', fill: TERM_BG, dark: true });
  // Tabs in the title bar once there's more than one, as Ghostty does.
  if (st.tabs.length > 1) {
    const tw = Math.min(300, (r.w - 140) / st.tabs.length);
    st.tabs.forEach((tab, i) => {
      const x = r.x + 120 + i * tw, born = i === st.tabs.length - 1 ? easeOutBack(clamp((t - tab.at) / 0.3)) : 1;
      rr(g, x + 4, r.y + 10, (tw - 8) * born, 40, 9); g.fillStyle = i === st.cur ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.04)'; g.fill();
      if (born > 0.5) text(g, tab.title, x + tw / 2, r.y + 37, 19, i === st.cur ? '#ffffff' : DIM, 500, 'center');
    });
  } else text(g, st.tabs[0].title, r.x + r.w / 2, r.y + 37, 20, DIM, 500, 'center');
  const tab = st.tabs[st.cur];
  const top = r.y + 60, h = r.h - 60;
  const prompt = cc ? [['> ', CLAUDE]] : shell();
  // Panes grow out of the one they split from; the one that isn't focused is dimmed, as in Ghostty.
  const k = ease(t, tab.layoutAt, 0.32), now = LAYOUTS[tab.layout], before = LAYOUTS[tab.from] || now;
  now.forEach((to, i) => {
    const from = before[i] || before[PARENT[tab.layout]];
    const [ux, uy, uw, uh] = to.map((v, j) => from[j] + (v - from[j]) * k);
    const x = r.x + ux * r.w, y = top + uy * h, w = uw * r.w, ph = uh * h;
    g.save(); if (!before[i]) g.globalAlpha *= k;
    pane(g, x, y, w, ph, i === 0 ? tab.lines : [], i === 0 ? prompt : shell(), t, i === FOCUS[tab.layout]);
    if (i !== FOCUS[tab.layout]) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x, y, w, ph); }
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.16)';
    if (ux > 0.01) g.fillRect(x - 1, y, 2, ph);
    if (uy > 0.01) g.fillRect(x, y - 1, w, 2);
  });
  // Find: a search field in the top right corner.
  if (st.findAt > NEVER) {
    const k = pulse(t, st.findAt, 2.2);
    if (k > 0) {
      g.save(); g.globalAlpha *= k;
      const fx = r.x + r.w - 470, fy = top + 16;
      rr(g, fx, fy, 440, 58, 12); g.fillStyle = '#34353c'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 1.5; g.stroke();
      text(g, typed('swift', st.findAt + 0.15, t), fx + 24, fy + 39, 23, TERM_FG, 400, 'left', MONO);
      text(g, '1 of 2', fx + 420, fy + 38, 19, DIM, 400, 'right');
      g.restore();
    }
  }
  done();
}

/// Pane layouts as [x, y, w, h] in 0–1 of the window. Pane 0 keeps the tab's text; a new pane grows out of PARENT's.
const LAYOUTS = {
  one: [[0, 0, 1, 1]],
  lr: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
  tb: [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]],
  lrr: [[0, 0, 0.5, 1], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  grid: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5], [0, 0.5, 0.5, 0.5]],
};
const PARENT = { one: 0, lr: 0, tb: 0, lrr: 1, grid: 0 };
const FOCUS = { one: 0, lr: 1, tb: 1, lrr: 2, grid: 3 };
const layout = (tab, to, t) => { tab.from = tab.layout; tab.layout = to; tab.layoutAt = t; };
const freshTab = (title, lines, at) => ({ title, lines, at, layout: 'one', from: 'one', layoutAt: NEVER });

const GHOSTTY_LINES = () => [
  [...shell(), ['swift build', TERM_FG]], [['Building for debugging...', DIM]], [['Build complete! (4.21s)', GREEN]],
  [...shell(), ['git status --short', TERM_FG]], [[' M site/water.js', '#e5c07b']], [[' M site/demo/demo.js', '#e5c07b']],
];
const CC_LINES = () => [
  [['', 'box'], ['  ✻ ', CLAUDE], ['Welcome to Claude Code', TERM_FG]], [['', TERM_FG]],
  [['  cwd: ~/tapdeck', DIM]], [['', TERM_FG]],
  [['> ', CLAUDE], ['make the ripples on the demo pad smaller', TERM_FG]],
  [['● ', TERM_FG], ['Done: fingertips are 0.035 of the pad now.', TERM_FG]],
];
const termOps = {
  newTab(st, t) {
    if (st.tabs.length >= 4) return 'New tab: the demo stops at four';
    st.tabs.push(freshTab('~', [[['Last login: Tue Nov 17 09:41 on ttys003', DIM]]], t));
    st.cur = st.tabs.length - 1;
  },
  // Split right, then split down, then the 2×2 grid. The demo starts again from one pane in a new tab.
  splitRight(st, t) {
    const tab = st.tabs[st.cur];
    if (tab.layout !== 'one') return 'Split right: the demo splits one pane; a new tab starts again';
    layout(tab, 'lr', t);
  },
  splitDown(st, t) {
    const tab = st.tabs[st.cur];
    if (tab.layout === 'one') return layout(tab, 'tb', t);
    if (tab.layout === 'lr') return layout(tab, 'lrr', t);
    return 'Split down: the demo stops here; a new tab starts again';
  },
  grid(st, t) {
    const tab = st.tabs[st.cur];
    if (tab.layout === 'grid') return '2×2 grid: already four panes';
    if (tab.layout !== 'lrr') return '2×2 grid: split right, then down, first';
    layout(tab, 'grid', t);
  },
  clear(st) { st.tabs[st.cur].lines = []; },
  prevTab(st) { if (st.tabs.length < 2) return 'Previous tab: only one tab open'; st.cur = (st.cur + st.tabs.length - 1) % st.tabs.length; },
  nextTab(st) { if (st.tabs.length < 2) return 'Next tab: only one tab open'; st.cur = (st.cur + 1) % st.tabs.length; },
  closeTab(st) {
    if (st.tabs.length < 2) return 'Close tab: the last tab stays open';
    st.tabs.splice(st.cur, 1); st.cur = Math.min(st.cur, st.tabs.length - 1);
  },
  find(st, t) { st.findAt = t; },
  reloadConfig(st, t) { toast(st, 'Reloaded configuration', t); },
};
/// What Claude Code prints for each slash command, shortened.
const meter = (k) => '█'.repeat(Math.round(k * 24)) + '░'.repeat(24 - Math.round(k * 24));
const SLASH = {
  compact: [[['✻ ', CLAUDE], ['Compacting conversation…', DIM]], [['⎿  ', DIM], ['Conversation compacted (ctrl+o for history)', TERM_FG]]],
  usage: [[['  Current session', TERM_FG]], [['  ' + meter(0.34), CLAUDE], ['  34% used', TERM_FG]], [['  Resets 5pm', DIM]],
    [['  Current week (all models)', TERM_FG]], [['  ' + meter(0.12), CLAUDE], ['  12% used', TERM_FG]]],
  model: [[['  Select model', TERM_FG]], [['  ❯ 1. Default (recommended)', CLAUDE], ['  Opus 5.5', DIM]], [['    2. Sonnet 5.5', TERM_FG]], [['    3. Haiku 5.5', TERM_FG]]],
};
const slash = (cmd, out, submit = true) => (st, t) => { st.tabs[st.cur].lines.push({ cmd, out, at: t, submit }); };
const ccOps = {
  ...termOps,
  compact: slash('/compact', SLASH.compact),
  usage: slash('/usage', SLASH.usage),
  model: slash('/model', SLASH.model),
  // /btw is typed without Return, so you finish the question yourself.
  btw: slash('/btw ', [], false),
};

// ---- Cursor (the cursor pack).

function cursor(g, r, st, t) {
  const done = windowShell(g, r, '', { titleBar: '#1f1f1f', fill: '#181818', dark: true });
  const fw = 260 * shown(st.files, st.filesAt, t), aw = Math.min(560, r.w * 0.38);
  const th = 260 * shown(st.term, st.termAt, t);
  const top = r.y + 60, ex = r.x + fw, ew = r.w - fw - aw, eb = r.y + r.h - th;
  if (fw > 1) {
    g.save(); g.beginPath(); g.rect(r.x, top, fw, r.h); g.clip();
    g.fillStyle = '#1b1b1b'; g.fillRect(r.x, top, fw, r.h);
    text(g, 'TAPDECK', r.x + 24, top + 40, 17, 'rgba(255,255,255,0.5)', 700);
    ['site', '  demo', '    demo.js', '    screen.js', '  water.js', 'Sources', 'Tests'].forEach((n, i) =>
      text(g, n, r.x + 24, top + 84 + i * 36, 19, i === 4 ? '#ffffff' : 'rgba(255,255,255,0.62)'));
    g.restore();
  }
  // Editor, or the diff when Changes is open, or the browser.
  g.save(); g.beginPath(); g.rect(ex, top, ew, eb - top); g.clip();
  const view = st.view, k = ease(t, st.viewAt, 0.25);
  g.globalAlpha *= 0.3 + 0.7 * k;
  text(g, view === 'changes' ? 'Changes · water.js' : view === 'browser' ? 'localhost:4321' : 'water.js', ex + 24, top + 40, 19, 'rgba(255,255,255,0.75)', 500);
  if (view === 'browser') {
    rr(g, ex + 24, top + 70, ew - 48, eb - top - 100, 14); g.fillStyle = '#f5f5f7'; g.fill();
    text(g, 'Tap. Watch the Mac answer.', ex + ew / 2, top + 180, 34, INK, 700, 'center');
    rr(g, ex + ew / 2 - 200, top + 230, 400, 230, 18); const gr = g.createLinearGradient(ex, 0, ex + ew, 0);
    gr.addColorStop(0, '#9cc7f5'); gr.addColorStop(0.5, '#ffb6d6'); gr.addColorStop(1, '#ffdea0'); g.fillStyle = gr; g.fill();
  } else {
    const code = view === 'changes'
      ? [['-  fingerRadius: 0.07,', '#f48771', 'rgba(244,135,113,0.14)'], ['+  fingerRadius: 0.035,', '#89d185', 'rgba(137,209,133,0.14)'],
        ['   dark: false', '#d4d4d4'], ['-  next *= 0.9992;', '#f48771', 'rgba(244,135,113,0.14)'], ['+  next *= settle;', '#89d185', 'rgba(137,209,133,0.14)']]
      : [['export function makeWater(canvas, {', '#d4d4d4'], ['  element = false,', '#9cdcfe'], ['  fingerRadius = 0.03,', '#9cdcfe'],
        ['} = {}) {', '#d4d4d4'], ['  const gl = canvas.getContext(', '#d4d4d4'], ["    'webgl2');", '#ce9178'], ['  if (!gl) return null;', '#c586c0']];
    code.forEach(([l, c, bg], i) => {
      const y = top + 90 + i * 36;
      if (bg) { g.fillStyle = bg; g.fillRect(ex, y - 26, ew, 36); }
      text(g, String(i + 1), ex + 50, y, 19, 'rgba(255,255,255,0.3)', 400, 'right', MONO);
      text(g, l, ex + 74, y, 21, c, 400, 'left', MONO);
    });
  }
  g.restore();
  // The agent pane on the right.
  const ax = r.x + r.w - aw;
  g.fillStyle = '#1d1d1d'; g.fillRect(ax, top, aw, r.h - 60); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(ax, top, 1.5, r.h);
  const tw = (aw - 30) / Math.min(4, st.agents.length);
  st.agents.slice(-4).forEach((a, i, arr) => {
    const on = i === arr.length - 1, born = on ? easeOutBack(clamp((t - st.agentAt) / 0.3)) : 1;
    rr(g, ax + 15 + i * tw, top + 14, (tw - 8) * born, 40, 9); g.fillStyle = on ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)'; g.fill();
    g.save(); g.beginPath(); g.rect(ax + 15 + i * tw, top, tw - 14, 60); g.clip();
    if (born > 0.5) text(g, a, ax + 30 + i * tw, top + 41, 18, on ? '#ffffff' : 'rgba(255,255,255,0.5)', 500); g.restore();
  });
  if (st.agents.length === 1) {
    rr(g, ax + 30, top + 90, aw - 60, 60, 14); g.fillStyle = '#2a2a2a'; g.fill();
    text(g, 'Make the demo pad ripples smaller', ax + 50, top + 128, 20, '#e8e8e8');
    [0.9, 0.75, 0.82, 0.5].forEach((f, i) => bar(g, ax + 30, top + 180 + i * 32, (aw - 60) * f, 12, 'rgba(255,255,255,0.1)'));
  } else text(g, 'New agent', ax + aw / 2, top + 220, 28, 'rgba(255,255,255,0.8)', 600, 'center');
  rr(g, ax + 24, r.y + r.h - 130, aw - 48, 100, 18); g.fillStyle = '#262626'; g.fill(); g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 1.5; g.stroke();
  text(g, 'Plan, search, build anything', ax + 48, r.y + r.h - 72, 20, 'rgba(255,255,255,0.4)');
  if (th > 1) {
    g.fillStyle = '#141414'; g.fillRect(r.x + fw, eb, r.w - fw - aw, th); g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(r.x + fw, eb, r.w - fw - aw, 1.5);
    text(g, 'TERMINAL', r.x + fw + 24, eb + 38, 16, 'rgba(255,255,255,0.55)', 700);
    text(g, '~/tapdeck $ npx serve site', r.x + fw + 24, eb + 84, 21, '#d4d4d4', 400, 'left', MONO);
    text(g, 'Serving on http://localhost:4321', r.x + fw + 24, eb + 120, 21, '#89d185', 400, 'left', MONO);
  }
  done();
}

const setView = (name) => (st, t) => { st.view = st.view === name ? 'code' : name; st.viewAt = t; return st.view === name ? undefined : `${name[0].toUpperCase()}${name.slice(1)}: closed`; };
const cursorOps = {
  newAgent(st, t) { st.agents.push(`Agent ${st.agents.length + 1}`); st.agentAt = t; },
  palette(st, t) { palette(st, t, 'Search commands…', '', ['New Agent', 'View: Toggle Terminal', 'Open Changes', 'Go to File…']); },
  terminal(st, t) { return flip(st, 'term', t) ? 'Terminal' : 'Terminal: hidden'; },
  changes: setView('changes'),
  files(st, t) { return flip(st, 'files', t) ? 'Files' : 'Files: hidden'; },
  browser: setView('browser'),
  ide(st, t) { toast(st, 'Opening the editor layout', t); },
};

// ---- OBS Studio (the obs pack). Its keys are ⌃⌥⌘ R, P, S, M and T, set to match in OBS › Settings › Hotkeys.

function obs(g, r, st, t, env) {
  const done = windowShell(g, r, 'OBS 31.1 · Profile: TapDeck', { titleBar: '#2b2e38', fill: '#1f2128', dark: true });
  const top = r.y + 60, docksH = 300, ph = r.h - 60 - docksH - 50;
  const studio = shown(st.studio, st.studioAt, t);
  const screenAt = (x, y, w, h, label, scene) => {
    g.fillStyle = '#000'; g.fillRect(x, y, w, h);
    const sw = Math.min(w, h * 1.532), sh = sw / 1.532, sx = x + (w - sw) / 2, sy = y + (h - sh) / 2;
    if (scene === 1) { g.fillStyle = '#2d3340'; g.fillRect(sx, sy, sw, sh); g.beginPath(); g.arc(sx + sw / 2, sy + sh * 0.45, sh * 0.18, 0, Math.PI * 2); g.fillStyle = '#5b6478'; g.fill(); }
    else if (env.wall) g.drawImage(env.wall, sx, sy, sw, sh);
    if (label) text(g, label, x + w / 2, y - 12, 20, 'rgba(255,255,255,0.7)', 600, 'center');
  };
  const transK = st.transAt > NEVER ? clamp((t - st.transAt) / 0.6) : 1;
  if (studio > 0.01) {
    const w = (r.w - 90) / 2;
    screenAt(r.x + 30, top + 50, w, ph - 50, 'Preview', 1 - st.scene);
    screenAt(r.x + 60 + w, top + 50, w, ph - 50, 'Program', st.scene);
  } else screenAt(r.x + 30, top + 20, r.w - 60, ph - 20, '', st.scene);
  if (transK < 1) { g.fillStyle = `rgba(0,0,0,${Math.sin(transK * Math.PI) * 0.85})`; g.fillRect(r.x + 30, top + 20, r.w - 60, ph); }
  // Screenshot: a white flash over the output.
  const shot = t - st.shotAt;
  if (shot > 0 && shot < 0.4) { g.fillStyle = `rgba(255,255,255,${0.8 * (1 - shot / 0.4)})`; g.fillRect(r.x + 30, top + 20, r.w - 60, ph); }
  // Docks: scenes, sources, mixer, controls.
  const dy = top + ph + 20, dw = (r.w - 60 - 30) / 4;
  ['Scenes', 'Sources', 'Audio Mixer', 'Controls'].forEach((n, i) => {
    const x = r.x + 30 + i * (dw + 10);
    rr(g, x, dy, dw, docksH - 20, 10); g.fillStyle = '#272a33'; g.fill();
    text(g, n, x + 18, dy + 34, 19, 'rgba(255,255,255,0.75)', 600);
  });
  ['Screen', 'Camera', 'Starting soon'].forEach((n, i) => {
    const x = r.x + 30, y = dy + 54 + i * 44;
    if (i === st.scene) { rr(g, x + 10, y, dw - 20, 38, 8); g.fillStyle = '#3c4cff55'; g.fill(); }
    text(g, n, x + 24, y + 27, 19, '#e8e8ee');
  });
  ['Display Capture', 'Mic/Aux'].forEach((n, i) => text(g, n, r.x + 30 + dw + 10 + 24, dy + 81 + i * 44, 19, '#e8e8ee'));
  for (let i = 0; i < 2; i++) {
    const x = r.x + 30 + 2 * (dw + 10) + 20, y = dy + 70 + i * 80, lvl = st.recording && !st.paused ? 0.45 + 0.25 * Math.abs(Math.sin(t * 7 + i)) : 0.3;
    bar(g, x, y, dw - 40, 12, 'rgba(255,255,255,0.12)'); bar(g, x, y, (dw - 40) * lvl, 12, '#5fd068');
    text(g, i ? 'Mic/Aux' : 'Desktop Audio', x, y - 10, 17, 'rgba(255,255,255,0.6)');
  }
  const cx = r.x + 30 + 3 * (dw + 10) + 16;
  [[st.recording ? 'Stop Recording' : 'Start Recording', st.recording], [st.paused ? 'Resume' : 'Pause', st.paused], ['Studio Mode', st.studio], ['Settings', false]].forEach(([n, on], i) => {
    rr(g, cx, dy + 54 + i * 52, dw - 32, 42, 8); g.fillStyle = on ? (i === 0 ? '#c5303a' : '#3c4cff') : '#363a46'; g.fill();
    text(g, n, cx + (dw - 32) / 2, dy + 82 + i * 52, 19, '#ffffff', 500, 'center');
  });
  // Status bar: the recording time.
  const sy = r.y + r.h - 24;
  if (st.recording) {
    const secs = Math.floor((st.paused ? st.pausedAt : t) - st.recAt - st.pausedFor);
    g.beginPath(); g.arc(r.x + r.w - 300, sy - 7, 9, 0, Math.PI * 2); g.fillStyle = st.paused ? '#e5c07b' : (Math.floor(t * 2) % 2 ? '#ff453a' : '#a0262d'); g.fill();
    text(g, `${st.paused ? 'PAUSED' : 'REC'} 00:00:${String(Math.max(0, secs) % 60).padStart(2, '0')}`, r.x + r.w - 280, sy, 19, '#ffffff', 600, 'left', MONO);
  } else text(g, '00:00:00', r.x + r.w - 280, sy, 19, 'rgba(255,255,255,0.5)', 400, 'left', MONO);
  text(g, 'CPU: 3.1%  60.00 / 60.00 FPS', r.x + 30, sy, 17, 'rgba(255,255,255,0.45)');
  done();
}

const obsOps = {
  record(st, t) {
    st.recording = !st.recording; st.paused = false; st.recAt = t; st.pausedFor = 0;
    return st.recording ? 'Start recording' : 'Stop recording';
  },
  pause(st, t) {
    if (!st.recording) return 'Pause recording: start recording first';
    if (st.paused) { st.pausedFor += t - st.pausedAt; st.paused = false; return 'Resume recording'; }
    st.paused = true; st.pausedAt = t; return 'Pause recording';
  },
  screenshot(st, t) { st.shotAt = t; toast(st, 'Screenshot saved to Movies', t); },
  studio(st, t) { return flip(st, 'studio', t) ? 'Studio Mode on' : 'Studio Mode off'; },
  transition(st, t) { st.transAt = t; st.scene = 1 - st.scene; },
};

// ---- Obsidian (the obsidian pack).

const NOTES = {
  'TapDeck launch': ['# TapDeck launch', '- [x] Card-first trial', '- [ ] Record the teaser', '- [ ] Post on X', '', 'See [[Gestures]]'],
  Gestures: ['# Gestures', '- 3 fingers · tap', '- 4 fingers · double tap', '- 5 fingers · hold'],
  'Daily 2026-11-17': ['# Tuesday', '- Ship 1.1', '- Reply to support'],
};
const VIOLET = '#a882ff';
function obsidian(g, r, st, t) {
  const sb = 300;
  const done = windowShell(g, r, '', { titleBar: '#262626', fill: '#1e1e1e', dark: true, sidebar: sb });
  const top = r.y + 60;
  text(g, 'Vault', r.x + 26, top + 40, 18, 'rgba(255,255,255,0.5)', 700);
  st.notes.forEach((n, i) => {
    const y = top + 60 + i * 42;
    if (n === st.cur) { rr(g, r.x + 12, y, sb - 24, 38, 8); g.fillStyle = 'rgba(168,130,255,0.2)'; g.fill(); }
    text(g, n, r.x + 30, y + 27, 20, n === st.cur ? '#ffffff' : 'rgba(255,255,255,0.7)');
  });
  const x = r.x + sb + 70, k = ease(t, st.pageAt, 0.25);
  text(g, st.cur, r.x + sb + 30, r.y + 38, 20, 'rgba(255,255,255,0.8)', 500);
  text(g, st.reading ? 'Reading' : 'Editing', r.x + r.w - 30, r.y + 38, 18, VIOLET, 600, 'right');
  g.save(); g.globalAlpha *= 0.3 + 0.7 * Math.min(k, ease(t, st.readingAt, 0.25));
  const md = NOTES[st.cur] || ['# ' + st.cur, ''];
  md.forEach((l, i) => {
    const y = top + 100 + i * 52;
    if (!st.reading) { text(g, l, x, y, 24, l.startsWith('#') ? '#ffffff' : 'rgba(255,255,255,0.82)', 400, 'left', MONO); return; }
    if (l.startsWith('# ')) { text(g, l.slice(2), x, y + 6, 46, '#ffffff', 700); return; }
    const box = l.match(/^- \[( |x)\] (.*)/);
    if (box) {
      rr(g, x, y - 22, 26, 26, 6); if (box[1] === 'x') { g.fillStyle = VIOLET; g.fill(); } else { g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.stroke(); }
      text(g, box[2], x + 44, y, 26, box[1] === 'x' ? 'rgba(255,255,255,0.45)' : '#e8e8e8'); return;
    }
    if (l.startsWith('- ')) { g.beginPath(); g.arc(x + 10, y - 9, 5, 0, Math.PI * 2); g.fillStyle = '#e8e8e8'; g.fill(); text(g, l.slice(2), x + 34, y, 26, '#e8e8e8'); return; }
    text(g, l.replace(/\[\[(.*)\]\]/, '$1'), x, y, 26, l.includes('[[') ? VIOLET : '#e8e8e8');
  });
  if (!NOTES[st.cur]) text(g, 'Start typing…', x, top + 170, 26, 'rgba(255,255,255,0.35)');
  g.restore();
  done();
}

const obsidianOps = {
  palette(st, t) { palette(st, t, 'Select a command…', '', ['Open graph view', 'Toggle reading view', 'Create new note', 'Open daily note']); },
  switcher(st, t) { palette(st, t, 'Find or create a note…', 'ges', ['Gestures']); st.switchTo = { note: 'Gestures', at: t + 1.2 }; },
  reading(st, t) { return flip(st, 'reading', t) ? 'Reading view' : 'Editing view'; },
  back(st, t) { if (!go(st, t, -1)) return 'Back: nothing earlier'; },
  forward(st, t) { if (!go(st, t, 1)) return 'Forward: nothing later'; },
  newNote(st, t) { const n = st.notes.filter((x) => x.startsWith('Untitled')).length; const name = n ? `Untitled ${n}` : 'Untitled'; st.notes.push(name); open(st, t, name); st.reading = false; },
  search(st, t) { palette(st, t, 'Search…', 'teaser', ['TapDeck launch: Record the teaser']); },
};

// ---- Notion (the notion pack).

const PAGES = {
  'Launch plan': { icon: '🚀', blocks: ['☑ Card-first trial', '☐ Teaser on X and Instagram', '☐ Product Hunt'] },
  Roadmap: { icon: '🗺', blocks: ['Q1: More packs', 'Q2: Windows snapping', 'Q3: Shared packs'] },
  'Meeting notes': { icon: '📝', blocks: ['Nov 17: Ship 1.1', 'Nov 24: Pricing review'] },
};
function notion(g, r, st, t) {
  const done = windowShell(g, r, '', { titleBar: '#ffffff' });
  // Tabs along the title bar.
  const tw = 260;
  for (let i = 0; i < st.tabs; i++) {
    const born = i === st.tabs - 1 && st.tabs > 1 ? easeOutBack(clamp((t - st.tabsAt) / 0.3)) : 1;
    rr(g, r.x + 120 + i * (tw + 6), r.y + 12, tw * born, 40, 9); g.fillStyle = i === st.tabs - 1 ? '#f1f1ef' : 'rgba(0,0,0,0.03)'; g.fill();
    if (born > 0.5) { g.save(); g.beginPath(); g.rect(r.x + 120 + i * (tw + 6), r.y, tw - 12, 60); g.clip(); text(g, i === st.tabs - 1 ? st.cur : 'Launch plan', r.x + 140 + i * (tw + 6), r.y + 39, 19, INK); g.restore(); }
  }
  const sw = 290 * shown(st.sidebar, st.sidebarAt, t), top = r.y + 60;
  if (sw > 1) {
    g.save(); g.beginPath(); g.rect(r.x, top, sw, r.h); g.clip();
    g.fillStyle = '#f8f8f7'; g.fillRect(r.x, top, sw, r.h);
    text(g, "Saba's Notion", r.x + 26, top + 44, 21, INK, 600);
    text(g, 'Private', r.x + 26, top + 100, 17, INK2, 600);
    st.pages.forEach((p, i) => {
      const y = top + 116 + i * 42;
      if (p === st.cur) { rr(g, r.x + 12, y, 266, 38, 8); g.fillStyle = 'rgba(0,0,0,0.05)'; g.fill(); }
      text(g, `${(PAGES[p] || { icon: '📄' }).icon}  ${p}`, r.x + 26, y + 27, 20, INK);
    });
    g.restore();
    g.fillStyle = LINE; g.fillRect(r.x + sw, top, 1.5, r.h);
  }
  const px = r.x + sw + 110, k = ease(t, st.pageAt, 0.25);
  g.save(); g.beginPath(); g.rect(r.x + sw, top, r.w - sw, r.h); g.clip(); g.globalAlpha *= 0.3 + 0.7 * k;
  const page = PAGES[st.cur];
  text(g, page ? page.icon : '📄', px, top + 150, 72);
  text(g, page ? st.cur : 'Untitled', px, top + 250, 52, page ? INK : 'rgba(29,29,31,0.25)', 700);
  if (page) page.blocks.forEach((b, i) => text(g, b, px, top + 330 + i * 52, 26, INK));
  else text(g, "Press '/' for commands", px, top + 330, 26, 'rgba(29,29,31,0.35)');
  g.restore();
  done();
}

const notionOps = {
  search(st, t) { palette(st, t, 'Search or ask…', 'road', ['Roadmap']); },
  newPage(st, t) { const name = `Untitled ${st.pages.length - 2}`.replace(/ 1$/, ''); st.pages.push(name); open(st, t, name); },
  sidebar(st, t) { return flip(st, 'sidebar', t) ? 'Show sidebar' : 'Hide sidebar'; },
  back(st, t) { if (!go(st, t, -1)) return 'Back: nothing earlier'; },
  forward(st, t) { if (!go(st, t, 1)) return 'Forward: nothing later'; },
  newTab(st, t) { if (st.tabs >= 4) return 'New tab: the demo stops at four'; st.tabs++; st.tabsAt = t; },
  copyLink(st, t) { toast(st, `Copied link to “${st.cur}”`, t); },
};

// ---- Spotify (the spotify pack).

const SPOT = '#1ed760';
const TRACKS = [['Morning Loop', 'The Trackpads', ['#ff8a5c', '#7b3fe4']], ['Four Finger Waltz', 'Mission Control', ['#3fe4c8', '#1f5fe0']],
  ['Hold for 1.5', 'Corner Taps', ['#ffd25c', '#e43f7b']], ['Water Pixels', 'Subpixel', ['#5cc8ff', '#3fe46b']]];
function spotify(g, r, st, t) {
  const done = windowShell(g, r, '', { titleBar: '#000000', fill: '#000000', dark: true });
  const top = r.y + 60, pb = 120, lib = 300;
  rr(g, r.x + 10, top + 4, lib, r.h - 60 - pb - 14, 12); g.fillStyle = '#121212'; g.fill();
  text(g, 'Your Library', r.x + 32, top + 50, 22, '#ffffff', 700);
  TRACKS.forEach(([, a, [c1, c2]], i) => {
    const y = top + 80 + i * 74; const gr = g.createLinearGradient(r.x + 26, y, r.x + 86, y + 60);
    gr.addColorStop(0, c1); gr.addColorStop(1, c2); rr(g, r.x + 26, y, 60, 60, 8); g.fillStyle = gr; g.fill();
    text(g, a, r.x + 102, y + 38, 19, 'rgba(255,255,255,0.85)');
  });
  const mx = r.x + lib + 20, mw = r.w - lib - 30, mh = r.h - 60 - pb - 14;
  const [name, artist, [c1, c2]] = TRACKS[st.track];
  const k = ease(t, st.trackAt, 0.35);
  g.save(); rr(g, mx, top + 4, mw, mh, 12); g.clip();
  const head = g.createLinearGradient(0, top, 0, top + mh); head.addColorStop(0, c2); head.addColorStop(0.6, '#121212');
  g.fillStyle = head; g.fillRect(mx, top, mw, mh);
  g.globalAlpha *= 0.4 + 0.6 * k;
  const art = g.createLinearGradient(mx + 40, top + 60, mx + 300, top + 320); art.addColorStop(0, c1); art.addColorStop(1, c2);
  g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 40; rr(g, mx + 40, top + 60, 260, 260, 10); g.fillStyle = art; g.fill(); g.shadowColor = 'transparent';
  text(g, 'Song', mx + 330, top + 170, 20, '#ffffff', 600);
  text(g, name, mx + 330, top + 240, 58, '#ffffff', 800);
  text(g, artist, mx + 330, top + 290, 22, 'rgba(255,255,255,0.8)', 600);
  g.globalAlpha = 1;
  TRACKS.forEach(([n, a], i) => {
    const y = top + 400 + i * 56; if (y > top + mh - 20) return;
    text(g, String(i + 1), mx + 50, y, 20, i === st.track ? SPOT : 'rgba(255,255,255,0.6)', 400, 'right');
    text(g, n, mx + 80, y, 21, i === st.track ? SPOT : '#ffffff'); text(g, a, mx + 520, y, 19, 'rgba(255,255,255,0.6)');
  });
  g.restore();
  // Player bar.
  const by = r.y + r.h - pb, cx = r.x + r.w / 2;
  text(g, name, r.x + 30, by + 56, 21, '#ffffff', 600); text(g, artist, r.x + 30, by + 86, 18, 'rgba(255,255,255,0.6)');
  const glyph = (kind, x, y, on, big) => {
    g.save(); g.translate(x, y); g.fillStyle = on ? SPOT : '#ffffff'; g.strokeStyle = on ? SPOT : 'rgba(255,255,255,0.75)'; g.lineWidth = 3.5;
    if (kind === 'play') { g.beginPath(); g.arc(0, 0, 28, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill(); g.fillStyle = '#000';
      if (st.playing) { g.fillRect(-10, -11, 7, 22); g.fillRect(3, -11, 7, 22); } else { g.beginPath(); g.moveTo(-7, -12); g.lineTo(12, 0); g.lineTo(-7, 12); g.closePath(); g.fill(); } }
    if (kind === 'prev' || kind === 'next') { g.scale(kind === 'prev' ? -1 : 1, 1); g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.moveTo(-10, -11); g.lineTo(6, 0); g.lineTo(-10, 11); g.closePath(); g.fill(); g.fillRect(7, -11, 4, 22); }
    if (kind === 'shuffle') { g.beginPath(); g.moveTo(-14, -8); g.lineTo(14, 8); g.moveTo(-14, 8); g.lineTo(14, -8); g.stroke(); }
    if (kind === 'repeat') { rr(g, -14, -9, 28, 18, 7); g.stroke(); }
    if (on && kind !== 'play') { g.beginPath(); g.arc(0, 20, 3, 0, Math.PI * 2); g.fillStyle = SPOT; g.fill(); }
    g.restore();
  };
  const pop = (at) => 1 + 0.25 * Math.max(0, 1 - (t - at) / 0.25);
  [['shuffle', -150, st.shuffle, st.shuffleAt], ['prev', -75, false, st.prevAt], ['play', 0, false, st.playAt], ['next', 75, false, st.nextAt], ['repeat', 150, st.repeat, st.repeatAt]]
    .forEach(([kind, dx, on, at]) => { g.save(); g.translate(cx + dx, by + 46); g.scale(pop(at), pop(at)); glyph(kind, 0, 0, on); g.restore(); });
  const prog = ((st.playing ? t - st.playAt : 0) + st.played) / 180;
  bar(g, cx - 300, by + 92, 600, 6, 'rgba(255,255,255,0.25)'); bar(g, cx - 300, by + 92, 600 * clamp(prog % 1), 6, '#ffffff');
  const vx = r.x + r.w - 230;
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(vx - 40, by + 52); g.lineTo(vx - 30, by + 52); g.lineTo(vx - 18, by + 42); g.lineTo(vx - 18, by + 72); g.lineTo(vx - 30, by + 62); g.lineTo(vx - 40, by + 62); g.closePath(); g.fill();
  bar(g, vx, by + 54, 180, 6, 'rgba(255,255,255,0.25)'); bar(g, vx, by + 54, 180 * st.volume, 6, ease(t, st.volumeAt, 0.4) < 1 ? SPOT : '#ffffff');
  done();
}

const spotifyOps = {
  playPause(st, t) { if (st.playing) st.played += t - st.playAt; st.playing = !st.playing; st.playAt = t; return st.playing ? 'Play' : 'Pause'; },
  search(st, t) { palette(st, t, 'What do you want to play?', 'water pixels', ['Water Pixels · Subpixel']); },
  shuffle(st, t) { return flip(st, 'shuffle', t) ? 'Shuffle on' : 'Shuffle off'; },
  previous(st, t) { st.track = (st.track + TRACKS.length - 1) % TRACKS.length; st.trackAt = st.prevAt = t; st.played = 0; st.playAt = t; },
  next(st, t) { st.track = (st.track + 1) % TRACKS.length; st.trackAt = st.nextAt = t; st.played = 0; st.playAt = t; },
  volumeUp(st, t) { if (st.volume >= 1) return 'Volume up: already at full'; st.volume = Math.min(1, st.volume + 0.2); st.volumeAt = t; },
  repeat(st, t) { return flip(st, 'repeat', t) ? 'Repeat on' : 'Repeat off'; },
};

// ---- The apps. `dock` is the Dock icon that runs it; `menu` the menu bar's items.

export const APPS = {
  calendar: { name: 'Calendar', dock: 'calendar', menu: ['File', 'Edit', 'View', 'Window', 'Help'], accent: '#3d8af7', draw: calendar, ops: {}, state: () => ({}) },
  claude: {
    name: 'Claude', dock: 'claude', menu: ['File', 'Edit', 'View', 'Window', 'Help'], accent: CLAUDE, draw: claude, ops: claudeOps,
    state: () => ({
      sessions: [{ name: 'Plan the TapDeck launch', ask: 'Help me plan the TapDeck launch' }, { name: 'Fix the water shader', ask: 'Why are the ripples so big on the demo pad?' },
        { name: 'Write the release notes', ask: 'Draft the notes for TapDeck 1.1', waiting: true }],
      cur: 1, pageAt: NEVER, sidebar: true, sidebarAt: NEVER, term: false, termAt: NEVER,
      pane: null, lastPane: 'changes', paneAt: NEVER, split: false, splitAt: NEVER,
    }),
  },
  ghostty: {
    name: 'Ghostty', dock: 'ghostty', menu: ['File', 'Edit', 'View', 'Window', 'Help'], dark: true, accent: '#7aa2f7',
    draw: (g, r, st, t, env) => terminal(g, r, st, t, env, false), ops: termOps,
    state: () => ({ tabs: [freshTab('~/tapdeck', GHOSTTY_LINES(), NEVER)], cur: 0, findAt: NEVER }),
  },
  claudecode: {
    name: 'Ghostty', label: 'Claude Code', dock: 'ghostty', menu: ['File', 'Edit', 'View', 'Window', 'Help'], dark: true, accent: CLAUDE,
    draw: (g, r, st, t, env) => terminal(g, r, st, t, env, true), ops: ccOps,
    state: () => ({ tabs: [freshTab('claude', CC_LINES(), NEVER)], cur: 0, findAt: NEVER }),
  },
  cursor: {
    name: 'Cursor', dock: 'cursor', menu: ['File', 'Edit', 'Selection', 'View', 'Go', 'Help'], dark: true, accent: '#3b82f6', draw: cursor, ops: cursorOps,
    state: () => ({ files: true, filesAt: NEVER, term: false, termAt: NEVER, view: 'code', viewAt: NEVER, agents: ['Smaller ripples'], agentAt: NEVER }),
  },
  obs: {
    name: 'OBS Studio', dock: 'obs', menu: ['File', 'Edit', 'View', 'Docks', 'Profile', 'Tools', 'Help'], dark: true, accent: '#3c4cff', draw: obs, ops: obsOps,
    state: () => ({ recording: false, recAt: NEVER, paused: false, pausedAt: 0, pausedFor: 0, studio: false, studioAt: NEVER, shotAt: NEVER, transAt: NEVER, scene: 0 }),
  },
  obsidian: {
    name: 'Obsidian', dock: 'obsidian', menu: ['File', 'Edit', 'View', 'Window', 'Help'], dark: true, accent: '#7c5cdb', draw: obsidian, ops: obsidianOps,
    state: () => ({ notes: Object.keys(NOTES), cur: 'TapDeck launch', hist: ['Gestures', 'TapDeck launch'], pos: 1, pageAt: NEVER, reading: true, readingAt: NEVER }),
  },
  notion: {
    name: 'Notion', dock: 'notion', menu: ['File', 'Edit', 'View', 'History', 'Window', 'Help'], accent: '#2383e2', draw: notion, ops: notionOps,
    state: () => ({ pages: Object.keys(PAGES), cur: 'Launch plan', hist: ['Roadmap', 'Launch plan'], pos: 1, pageAt: NEVER, sidebar: true, sidebarAt: NEVER, tabs: 1, tabsAt: NEVER }),
  },
  spotify: {
    name: 'Spotify', dock: 'spotify', menu: ['File', 'Edit', 'View', 'Playback', 'Window', 'Help'], dark: true, accent: '#1db954', draw: spotify, ops: spotifyOps,
    state: () => ({ playing: true, playAt: performance.now() / 1000, played: 40, track: 0, trackAt: NEVER, shuffle: false, shuffleAt: NEVER, repeat: false, repeatAt: NEVER, volume: 0.6, volumeAt: NEVER, prevAt: NEVER, nextAt: NEVER }),
  },
};

/// Called every frame before drawing, for things that happen on their own a moment after a gesture.
export function tick(st, t) {
  if (st.switchTo && t >= st.switchTo.at) { open(st, t, st.switchTo.note); st.switchTo = null; }
}
