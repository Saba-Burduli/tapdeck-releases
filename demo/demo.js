// "Try it": a virtual MacBook that answers TapDeck's gestures. The screen is the teaser's macOS desktop; the
// trackpad is the app's water. Phones and iPads use real fingers. On a Mac the browser never sees multi-finger
// trackpad taps (macOS keeps them), so visitors pick how many fingers and click.
import { makeScreen } from './screen.js?v=20261206a';
import { makeRecognizer, RULES, MOUSE_RULES } from './recognizer.js?v=20261202c';
import { makeWater } from '../water.js?v=20261202a';


// The app's packs (Sources/Config/Packs.swift), with their default gestures. A pack for the app in front wins over
// Everyday Mac, which works in every app. A binding's run() may return a string to say what actually happened this time.
const COUNT = ['', 'tap', 'double tap', 'triple tap'];
const CORNER = { 'corner-top-left': 'Top-left corner', 'corner-top-right': 'Top-right corner' };
const label = (key) => CORNER[key] || key.replace(/^hold(\d)$/, '$1 fingers · hold').replace(/^tap(\d)x(\d)$/, (_, f, c) => `${f} fingers · ${COUNT[c]}`);
const op = (name) => (a, t) => a.op(name, t);
/// A pack's bindings from [gesture, what it does, run] rows. `keys` is the shortcut each gesture replaces, as the app
/// presses it (Packs.swift), so the demo can show what you'd otherwise type.
const pack = (name, dot, rows, keys = {}) => rows.map(([key, does, run, extra]) => ({ key, label: label(key), does, keys: keys[key], pack: { name, dot }, run, extra }));

const EVERYDAY = pack('Everyday Mac', 'rainbow', [
  ['hold3', 'Mission Control', (a, t) => (a.missionControl(t) ? 'Mission Control' : 'Close Mission Control')],
  ['hold4', 'App Exposé', (a, t) => (a.appExpose(t) ? 'App Exposé' : 'Close App Exposé')],
  ['tap5x1', 'Play / pause', (a, t) => a.playPause(t)],
  // From the pack's library, a switch away in Settings › Packs; shown in the list only while Everyday Mac is picked.
  ['corner-top-left', 'Screenshot of an area', (a, t) => a.screenshot(t), true],
  ['corner-top-right', 'Spotlight', (a, t) => a.spotlight(t), true],
  ['tap4x3', 'Snap window left', (a, t) => a.move('left', t), true],
  ['tap5x2', 'Snap window right', (a, t) => a.move('right', t), true],
], { hold3: '⌃↑', hold4: '⌃↓', tap5x1: '⏯ key', 'corner-top-left': '⇧⌘4', 'corner-top-right': '⌘Space', tap4x3: 'fn⌃←', tap5x2: 'fn⌃→' });
// Mission Control and App Exposé stay up until something else happens; only their own holds keep them.
const OVERVIEW = new Set(['Mission Control', 'App Exposé']);

const FINDER = pack('Finder', '#3d8af7', [
  ['tap3x1', 'New folder', op('newFolder')], ['tap3x2', 'Go to folder', op('goToFolder')], ['hold3', 'Get Info', op('getInfo')],
  ['tap4x1', 'Back', op('back')], ['tap4x2', 'Forward', op('forward')], ['hold4', 'Copy path', op('copyPath')], ['hold5', 'Move item here', op('moveHere')],
], { tap3x1: '⇧⌘N', tap3x2: '⇧⌘G', hold3: '⌘I', tap4x1: '⌘[', tap4x2: '⌘]', hold4: '⌥⌘C', hold5: '⌥⌘V' });
const CHROME = pack('Chrome', '#4285F4', [
  ['tap3x1', 'New tab', (a, t) => (a.reopenTab(t) ? 'New tab' : 'New tab: the demo stops at four')],
  ['tap3x2', 'Address bar', op('addressBar')], ['hold3', 'Next tab', op('nextTab')],
  ['tap4x1', 'Reopen closed tab', (a, t) => (a.reopenTab(t) ? 'Reopen closed tab' : 'Reopen closed tab: none left to reopen')],
  ['tap4x2', 'Close tab', (a, t) => (a.closeTab(t) ? 'Close tab' : 'Close tab: the last tab stays open')],
  ['hold4', 'Find', op('find')], ['hold5', 'Reload', op('reload')],
], { tap3x1: '⌘T', tap3x2: '⌘L', hold3: '⌃⇥', tap4x1: '⇧⌘T', tap4x2: '⌘W', hold4: '⌘F', hold5: '⌘R' });
const CLAUDE = pack('Claude', '#D97757', [
  ['tap3x1', 'New session', op('newSession')], ['tap3x2', 'Command palette', op('palette')], ['hold3', 'Show changes', op('changes')],
  ['tap4x1', 'Show browser', op('browser')], ['tap4x2', 'Next waiting session', op('nextWaiting')], ['hold4', 'Split view', op('split')],
  ['hold5', 'Show terminal', op('terminal')],
], { tap3x1: '⌘N', tap3x2: '⌘K', hold3: '⇧⌘D', tap4x1: '⇧⌘B', tap4x2: '⇧⌘J', hold4: 'View › Split View', hold5: '⌘J' });
// Taps build a grid of panes: 2 fingers split right, 3 split down, 4 finish a 2×2 grid. The older commands moved to
// double taps and holds.
const TERMINAL = pack('Terminal', '#5566E0', [
  ['tap2x1', 'Split right', op('splitRight')], ['tap3x1', 'Split down', op('splitDown')], ['tap4x1', '2×2 grid', op('grid')],
  ['tap3x2', 'New tab', op('newTab')], ['tap4x2', 'Next tab', op('nextTab')], ['tap2x2', 'Previous tab', op('prevTab')],
  ['hold3', 'Clear', op('clear')], ['hold4', 'Close tab', op('closeTab')], ['hold5', 'Find', op('find')],
  ['tap2x3', 'Reload configuration', op('reloadConfig')],
], { tap2x1: '⌘D', tap3x1: '⇧⌘D', tap4x1: '⌥⌘← ⇧⌘D', tap3x2: '⌘T', tap4x2: '⌃⇥', tap2x2: '⌃⇧⇥', hold3: '⌘K', hold4: '⌘W', hold5: '⌘F', tap2x3: '⇧⌘,' });
// Its gestures sit outside the Terminal pack's slots, so both packs work together in the terminal.
const AI_CLI = pack('Claude Code & Codex', '#C15F3C', [
  ['tap5x1', '/compact', op('compact')], ['tap4x3', '/usage', op('usage')], ['tap5x3', '/model', op('model')], ['tap3x3', '/btw', op('btw')],
], { tap5x1: '/compact ⏎', tap4x3: '/usage ⏎', tap5x3: '/model ⏎', tap3x3: '/btw' });
const CURSOR = pack('Cursor', '#8A8F99', [
  ['tap3x1', 'New agent', op('newAgent')], ['tap3x2', 'Command palette', op('palette')], ['hold3', 'Terminal', op('terminal')],
  ['tap4x1', 'Changes', op('changes')], ['tap4x2', 'Files', op('files')], ['hold4', 'Browser', op('browser')], ['hold5', 'Open IDE', op('ide')],
], { tap3x1: '⌘N', tap3x2: '⌘K', hold3: '⌘J', tap4x1: '⌘E', tap4x2: '⌘G', hold4: '⇧⌘B', hold5: '⇧⌘N' });
// No 4-finger taps in OBS: a stray touch there must never start or stop a recording.
const OBS = pack('OBS', '#3c4cff', [
  ['tap3x1', 'Start / stop recording', op('record')], ['tap3x2', 'Pause / resume recording', op('pause')], ['hold3', 'Screenshot', op('screenshot')],
  ['hold4', 'Studio Mode', op('studio')], ['hold5', 'Transition', op('transition')],
], { tap3x1: '⌃⌥⌘R', tap3x2: '⌃⌥⌘P', hold3: '⌃⌥⌘S', hold4: '⌃⌥⌘M', hold5: '⌃⌥⌘T' });
const OBSIDIAN = pack('Obsidian', '#7C5CDB', [
  ['tap3x1', 'Command palette', op('palette')], ['tap3x2', 'Quick switcher', op('switcher')], ['hold3', 'Reading / editing view', op('reading')],
  ['tap4x1', 'Back', op('back')], ['tap4x2', 'Forward', op('forward')], ['hold4', 'New note', op('newNote')], ['hold5', 'Search', op('search')],
], { tap3x1: '⌘P', tap3x2: '⌘O', hold3: '⌘E', tap4x1: '⌥⌘←', tap4x2: '⌥⌘→', hold4: '⌘N', hold5: '⇧⌘F' });
const NOTION = pack('Notion', '#37352F', [
  ['tap3x1', 'Search', op('search')], ['tap3x2', 'New page', op('newPage')], ['hold3', 'Show / hide sidebar', op('sidebar')],
  ['tap4x1', 'Back', op('back')], ['tap4x2', 'Forward', op('forward')], ['hold4', 'New tab', op('newTab')], ['hold5', 'Copy link to page', op('copyLink')],
], { tap3x1: '⌘P', tap3x2: '⌘N', hold3: '⌘\\', tap4x1: '⌘[', tap4x2: '⌘]', hold4: '⌘T', hold5: '⌘L' });
const SPOTIFY = pack('Spotify', '#1DB954', [
  ['tap3x1', 'Play / pause', op('playPause')], ['tap3x2', 'Search', op('search')], ['hold3', 'Shuffle', op('shuffle')],
  ['tap4x1', 'Previous', op('previous')], ['tap4x2', 'Next', op('next')], ['hold4', 'Volume up', op('volumeUp')], ['hold5', 'Repeat', op('repeat')],
], { tap3x1: '⏯ key', tap3x2: '⌘L', hold3: '⌘S', tap4x1: '⏮ key', tap4x2: '⏭ key', hold4: '⌘↑', hold5: '⌘R' });

/// The apps you can put in front: what the screen shows (screen.js / apps.js), their packs in order, and what to say.
const APPS = {
  everyday: { name: 'Everyday Mac', screen: 'calendar', packs: [], intro: 'Everyday Mac: these work in every app (here, Calendar)' },
  finder: { name: 'Finder', screen: 'finder', packs: [FINDER] },
  chrome: { name: 'Chrome', screen: 'chrome', packs: [CHROME] },
  claude: { name: 'Claude', screen: 'claude', packs: [CLAUDE] },
  ghostty: { name: 'Ghostty', screen: 'ghostty', packs: [TERMINAL], intro: 'Ghostty is in front: the Terminal pack takes over' },
  claudecode: { name: 'Claude Code', screen: 'claudecode', packs: [AI_CLI, TERMINAL], intro: 'Claude Code in Ghostty: its slash commands join the Terminal pack' },
  cursor: { name: 'Cursor', screen: 'cursor', packs: [CURSOR] },
  obs: { name: 'OBS Studio', screen: 'obs', packs: [OBS], intro: 'OBS is in front: its OBS pack takes over (set its keys in OBS › Hotkeys)' },
  obsidian: { name: 'Obsidian', screen: 'obsidian', packs: [OBSIDIAN] },
  notion: { name: 'Notion', screen: 'notion', packs: [NOTION] },
  spotify: { name: 'Spotify', screen: 'spotify', packs: [SPOTIFY] },
};
/// The front app's packs first, then whatever of Everyday Mac they leave free.
function bindingsFor(app) {
  const out = [];
  for (const b of [...APPS[app].packs.flat(), ...EVERYDAY]) if (!out.some((x) => x.key === b.key)) out.push(b);
  return out;
}


function start(root) {
  const screenCanvas = root.querySelector('.demo-screen canvas');
  const pad = root.querySelector('.demo-pad');
  const pill = root.querySelector('.demo-pill');
  const cheat = root.querySelector('.demo-cheat');
  const ring = root.querySelector('.demo-hold');
  // The 2048 px screen, its Dock icons and the pad's WebGL water are made the first time the demo comes within a
  // viewport of the screen (or is touched), not at page load; until then nothing here needs them.
  let screen = null, water = null;
  const ensure = () => {
    if (screen) return;
    screen = makeScreen(screenCanvas);
    // Without WebGL2 there's no water, but the gestures still work. Fingertips are about the app's size (0.03 of the
    // pad's height); at 0.07 four of them merged into one dent that flooded the pad.
    water = makeWater(pad.querySelector('canvas'), { element: true, fingerRadius: 0.035, dark: false }) || { press() {}, lift() {}, splash() {} };
    screen.act.front(APPS[front].screen);
    screen.ready.then(() => screen.draw(now()));
  };
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); ensure(); } }, { rootMargin: '100% 0px' });
  near.observe(root);
  const now = () => performance.now() / 1000;
  let front = 'everyday';
  let fingers = 4;

  const bindings = () => bindingsFor(front);

  // Cheat sheet: what each gesture does with the current app in front.
  function renderCheat() {
    cheat.innerHTML = '';
    for (const b of bindings()) {
      if (b.extra && front !== 'everyday') continue;
      const li = document.createElement('li');
      li.dataset.key = b.key;
      li.innerHTML = `<span class="dot"></span><b></b><span class="does"></span>`;
      if (b.keys) { const k = document.createElement('kbd'); k.textContent = b.keys; li.querySelector('.does').after(k); }
      li.querySelector('.dot').style.background = b.pack.dot === 'rainbow' ? 'var(--rainbow-x)' : b.pack.dot;
      li.querySelector('b').textContent = b.label;
      li.querySelector('.does').textContent = b.does;
      cheat.append(li);
    }
  }
  renderCheat();

  let pillTimer = 0;
  /// `keys`: the shortcut the gesture just replaced, shown after the caption ("instead of ⌘W").
  function say(textContent, pack, ok = true, keys = '') {
    pill.className = `demo-pill show${ok ? '' : ' hint'}`;
    pill.querySelector('.dot').style.background = !pack ? 'transparent' : pack.dot === 'rainbow' ? 'var(--rainbow-x)' : pack.dot;
    pill.querySelector('.text').textContent = textContent;
    pill.querySelector('.keys').hidden = !keys;
    pill.querySelector('.keys kbd').textContent = keys;
    clearTimeout(pillTimer);
    pillTimer = setTimeout(() => pill.classList.remove('show'), 2600);
  }

  // One highlight timer, restarted by each gesture, so a repeat isn't cut short by the one before.
  let litTimer = 0;
  function light(key) {
    for (const li of cheat.children) li.classList.toggle('lit', li.dataset.key === key);
    clearTimeout(litTimer);
    litTimer = setTimeout(() => { for (const li of cheat.children) li.classList.remove('lit'); }, 1400);
  }

  function onGesture(g) {
    const key = g.kind === 'corner' ? `corner-${g.corner}` : g.kind === 'hold' ? `hold${g.fingers}` : `tap${g.fingers}x${g.count}`;
    const b = bindings().find((x) => x.key === key);
    const what = g.kind === 'corner' ? `${g.corner.replace('-', ' ')} corner` : `${g.fingers} finger${g.fingers > 1 ? 's' : ''} · ${g.kind === 'hold' ? 'hold' : COUNT[g.count]}`;
    if (!b || !OVERVIEW.has(b.does)) screen.act.closeMissionControl(now());
    if (!b) {
      say(`${what}: not set up here. Try one from the list.`, null, false);
      return;
    }
    const did = b.run(screen.act, now());
    say(`${what} → ${typeof did === 'string' ? did : b.does}`, b.pack, true, b.keys);
    light(key);
  }
  // A touch that was neither a tap nor a hold would otherwise do nothing at all; say why.
  function onReject({ reason, duration }) {
    say(reason === 'moved' ? (duration > 0.5 ? 'You moved while holding: rest your fingers still for a moment' : 'You moved while tapping: keep still')
      : 'That was a long press: tap quickly, or keep resting for a hold', null, false);
  }
  const onHolding = (k) => { ring.style.setProperty('--k', k); ring.classList.toggle('on', k > 0); };
  const aspect = () => { const r = pad.getBoundingClientRect(); return r.width / r.height || 1; };
  // Clicks get roomier timing than fingers (see MOUSE_RULES); touch screens keep the app's rules.
  const mouseRec = makeRecognizer({ onGesture, onHolding, onReject, aspect, rules: MOUSE_RULES });
  const touchRec = makeRecognizer({ onGesture, onHolding, onReject, aspect, rules: RULES });

  // ---- Input. Real fingers on touch screens; on a Mac, the picked number of fingers at each click.
  const rect = () => pad.getBoundingClientRect();
  const toUV = (x, y) => { const r = rect(); return [Math.min(1, Math.max(0, (x - r.left) / r.width)), Math.min(1, Math.max(0, (y - r.top) / r.height))]; };
  // Only the top corners have bindings and dashed boxes, so a click lower down is an ordinary tap. The boxes
  // end exactly at the corner zone's inner edge (styles.css), so what you see is what counts.
  const corners = ([u, v]) => (u < RULES.cornerSize || u > 1 - RULES.cornerSize) && v < RULES.cornerSize;
  // A click stands for several fingertips side by side, so the water shows them all.
  const spread = ([u, v], n) => Array.from({ length: n }, (_, i) => [u + (i - (n - 1) / 2) * 0.09, v + Math.abs(i - (n - 1) / 2) * 0.035]);

  let mouse = null;
  pad.addEventListener('pointerdown', (e) => {
    ensure();
    if (e.pointerType === 'touch') return;          // touch screens use the touch events below
    if (e.button !== 0) return;                     // right and middle clicks aren't taps
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    const uv = toUV(e.clientX, e.clientY);
    const n = corners(uv) ? 1 : fingers;            // a click in a corner is a one-finger corner tap
    mouse = { n };
    const pts = spread(uv, n);
    water.press(pts);
    mouseRec.update(pts, e.timeStamp / 1000);
  });
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
  pad.addEventListener('pointermove', (e) => {
    if (!mouse || e.pointerType === 'touch') return;
    const pts = spread(toUV(e.clientX, e.clientY), mouse.n);
    water.press(pts);
    mouseRec.update(pts, e.timeStamp / 1000);
  });
  const up = (e) => {
    if (!mouse || e.pointerType === 'touch') return;
    const pts = spread(toUV(e.clientX, e.clientY), mouse.n);
    mouse = null;
    water.lift();
    water.splash(pts);
    mouseRec.update([], e.timeStamp / 1000);
  };
  pad.addEventListener('pointerup', up);
  // A press the page loses (the browser cancels it, capture goes elsewhere) is forgotten, not read as a tap.
  const lose = (e) => {
    if (!mouse || e.pointerType === 'touch') return;
    mouse = null;
    water.lift();
    mouseRec.cancel();
  };
  pad.addEventListener('pointercancel', lose);
  pad.addEventListener('lostpointercapture', lose);

  let lastTouch = [];
  const touchPoints = (e) => [...e.touches].map((t) => toUV(t.clientX, t.clientY));
  const onTouch = (e) => {
    ensure();
    e.preventDefault();
    const pts = touchPoints(e);
    if (pts.length) { water.press(pts); lastTouch = pts; } else { water.lift(); water.splash(lastTouch); }
    touchRec.update(pts, e.timeStamp / 1000);
  };
  for (const type of ['touchstart', 'touchmove', 'touchend']) pad.addEventListener(type, onTouch, { passive: false });
  // The system took the touch (a call, a swipe from the edge): drop it rather than reading the fingers' lift as a tap.
  pad.addEventListener('touchcancel', (e) => { e.preventDefault(); lastTouch = []; water.lift(); touchRec.cancel(); onHolding(0); }, { passive: false });
  // Switching tabs or windows mid-press: the release never reaches this page, so forget the press.
  const forget = () => { if (mouse) { mouse = null; mouseRec.cancel(); } touchRec.cancel(); water?.lift(); onHolding(0); };
  addEventListener('blur', forget);
  document.addEventListener('visibilitychange', () => { if (document.hidden) forget(); });

  // Finger picker: buttons, or the keys 2 to 5 while the demo is on screen.
  const picker = root.querySelectorAll('.demo-fingers button');
  const padHint = root.querySelector('.pad-hint .mouse-only b');
  const pick = (n) => {
    fingers = n;
    if (padHint) padHint.textContent = `${n} fingers`;
    for (const b of picker) b.setAttribute('aria-pressed', String(Number(b.dataset.n) === n));
  };
  for (const b of picker) b.addEventListener('click', () => pick(Number(b.dataset.n)));
  pick(4);
  let inView = false;
  addEventListener('keydown', (e) => {
    if (!inView || e.metaKey || e.ctrlKey || e.altKey || /input|textarea/i.test(e.target.tagName)) return;
    if (['2', '3', '4', '5'].includes(e.key)) pick(Number(e.key));
  });

  // Front app: the same tap does different things in each app. Arrow keys move along the icons.
  const apps = [...root.querySelectorAll('.demo-apps button')];
  const nowName = root.querySelector('.demo-apps .now b');
  const choose = (b) => {
    front = b.dataset.app;
    ensure();
    screen.act.front(APPS[front].screen);
    for (const x of apps) x.setAttribute('aria-pressed', String(x === b));
    nowName.textContent = APPS[front].name;
    renderCheat();
    const first = (APPS[front].packs[0] || EVERYDAY)[0].pack;
    say(APPS[front].intro || `${APPS[front].name} is in front: its ${first.name} pack takes over`, first);
  };
  apps.forEach((b, i) => {
    b.addEventListener('click', () => choose(b));
    b.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      const next = apps[(i + d + apps.length) % apps.length];
      next.focus();
      choose(next);
    });
  });

  // Touch screens get real fingers, so the picker hides there.
  if (matchMedia('(pointer: coarse)').matches) root.classList.add('touch');

  // Draw the screen only while the demo is visible.
  let running = false;
  const frame = () => {
    if (!inView) { running = false; return; }
    ensure();
    screen.draw(now());
    requestAnimationFrame(frame);
  };
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (inView && !running) { running = true; requestAnimationFrame(frame); }
  }).observe(root);
}

const root = document.querySelector('.demo');
if (root) start(root);
