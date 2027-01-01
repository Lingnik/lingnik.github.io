/* Turns the static pages into a desktop. Every window is a page that also works alone.
   The adapter below is the only part that knows whether this is the site or the preview. */
(() => {
'use strict';
const C = window.OMEGA, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const el = (t, p = {}, ...kids) => { const n = Object.assign(document.createElement(t), p); n.append(...kids); return n; };
const attr = (n, o) => { for (const k in o) n.setAttribute(k, o[k]); return n; };
const desk = $('#desk'), tasks = $('.tasks'), calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 760px)');
const key = r => r.replaceAll('/', '-') || 'desktop';
let DB = { logs: [], worlds: [], extra: [] }, z = 10, fs = 0, asked = 0;
const spot = new Map();   // how far down each page was read, for Back
const ready = fetch(C.assets + 'index.json').then(r => r.json()).then(d => { DB = d; }).catch(() => {});
try { fs = +localStorage.getItem('omega-fs') || 0; } catch { /* storage is optional */ }

// ---------- adapter ----------
const route = C.mode === 'site' ? {
  href: r => '/more/' + (r ? r + '/' : ''),
  file: r => '/more/' + (r ? r + '/' : ''),
  here: () => location.pathname.replace(/^\/more\/?|index\.html$/g, '').replace(/\/$/, ''),
  go(r, swap) { if (r !== this.here()) history[swap ? 'replaceState' : 'pushState']({}, '', this.href(r)); },
  listen(f) { addEventListener('popstate', f); }
} : {
  href: r => '#' + key(r),
  file: r => 'p/' + key(r) + '.html',
  here() {
    const k = location.hash.slice(1);
    if (!k || k === 'desktop' || k === 'desk') return '';
    return [...DB.worlds.map(w => w.r), ...DB.logs.map(l => l.r), ...DB.extra].find(r => key(r) === k) ?? '';
  },
  quiet: 0,
  go(r, swap) {
    if (r === this.here()) return;
    this.quiet++;
    if (swap) location.replace('#' + key(r)); else location.hash = key(r);
  },
  listen(f) { addEventListener('hashchange', () => { if (this.quiet > 0) this.quiet--; else f(); }); }
};

// ---------- windows ----------
const wins = () => $$('.win', desk), top = () => wins().filter(w => !w.matches('.min')).sort((a, b) => zOf(b) - zOf(a))[0];
const zOf = w => +w.style.getPropertyValue('--z') || 0, name = w => $('h1', w).textContent;

function place(w) {
  const W = desk.ownerDocument.documentElement.clientWidth, H = innerHeight - 30, left = W > 820 ? 104 : 6;
  // one origin, one step: each window sits lower and to the right, so every title bar stays in sight
  const used = wins().filter(o => o !== w).map(o => o._i); let i = 0; while (used.includes(i)) i++; w._i = i; i %= 9;
  const x = left + Math.max(0, (W - left - 1116) / 3 | 0) + i * 22, y = 8 + i * 22;
  const ww = Math.min(+w.dataset.w || 720, W - x - 6), hh = Math.max(200, Math.min(+w.dataset.h || 520, H - y - 4));
  for (const [k, v] of Object.entries({ x, y, w: ww, h: hh })) w.style.setProperty('--' + k, Math.max(0, v) + 'px');
}

function focus(w, url = 'swap') {
  wins().forEach(o => o.classList.toggle('on', o === w));
  if (w) {
    w.classList.remove('min');
    w.style.setProperty('--z', ++z);
    document.title = w.dataset.title || name(w);
  } else document.title = 'The door behind the omega';
  if (url && (!w || w.dataset.r !== undefined)) route.go(w ? w.dataset.r : '', url === 'swap');
  drawTasks();
}

function drawTasks() {
  tasks.replaceChildren(...wins().map(w => {
    const b = el('button', { type: 'button', title: name(w) }, $('.tb img', w).cloneNode(), el('span', { textContent: name(w) }));
    b.setAttribute('aria-pressed', w.matches('.on')); b.setAttribute('aria-label', name(w));
    b.onclick = () => { if (w.matches('.on')) hide(w); else { focus(w); grab(w); } };
    w._task = b; return b;
  }));
}
function hide(w) { w.classList.add('min'); const t = top(); focus(t); if (t) grab(t); else w._task.focus(); }
const grab = w => ($('.scroll', w) || w).focus({ preventScroll: true });

function shut(w) { w._stop?.(); w.remove(); const t = top(); focus(t, 'push'); if (t) grab(t); else $('.icons a').focus(); }

const GLYPH = { mn: 'M0 7h6v2H0z', mx: 'M0 0h9v9H0zM1 2v6h7V2z', cl: 'M0 0h2l2 2 2-2h2L5 4l3 4H6L4 6 2 8H0l3-4z' };
function dress(w) {
  const ctl = el('div', { className: 'ctl' });
  for (const [c, lab, f] of [['mn', 'Minimize', () => hide(w)], ['mx', 'Maximize', () => w.classList.toggle('max')], ['cl', 'Close', () => shut(w)]]) {
    const b = el('button', { type: 'button', className: c, onclick: f }); b.setAttribute('aria-label', lab + ' ' + name(w)); b.title = lab;
    b.innerHTML = `<svg viewBox="0 0 10 9" shape-rendering="crispEdges" aria-hidden="true"><path fill-rule="evenodd" d="${GLYPH[c]}"/></svg>`; ctl.append(b);
  }
  const tb = $('.tb', w); tb.append(ctl);
  tb.ondblclick = e => { if (!e.target.closest('button')) w.classList.toggle('max'); };
  const grip = el('div', { className: 'grip' }); w.append(grip);
  drag(tb, w, (dx, dy, s) => { set(w, 'x', s.x + dx, -s.w + 80, innerWidth - 60); set(w, 'y', s.y + dy, 0, innerHeight - 60); });
  drag(grip, w, (dx, dy, s) => { set(w, 'w', s.w + dx, 280, innerWidth); set(w, 'h', s.h + dy, 180, innerHeight - 30); });
  w.addEventListener('pointerdown', () => { if (!w.matches('.on')) focus(w); }, true);
  menus(w); apps(w);
  if (w.dataset.r !== undefined) $('.scroll', w).addEventListener('scroll', e => spot.set(w.dataset.r, e.target.scrollTop), { passive: true });
}
const set = (w, k, v, lo, hi) => w.style.setProperty('--' + k, Math.max(lo, Math.min(hi, v)) + 'px');
function drag(h, w, f) {
  h.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || phone.matches || w.matches('.max') || e.button) return;
    const s = {}; for (const k of 'xywh') s[k] = parseFloat(w.style.getPropertyValue('--' + k));
    const mv = m => f(m.clientX - e.clientX, m.clientY - e.clientY, s);
    h.setPointerCapture(e.pointerId); h.addEventListener('pointermove', mv);
    h.addEventListener('lostpointercapture', () => h.removeEventListener('pointermove', mv), { once: true });
  });
}

const slotOf = s => wins().find(w => w.dataset.slot === s);
async function open(r, { url = 'push', keep, back } = {}) {
  const mine = ++asked;   // the last click wins: a slower, older reply is dropped
  let w = wins().find(x => x.dataset.r === r);
  if (!w) {
    let doc, page;
    try {
      const a = await fetch(route.file(r)); if (!a.ok) throw 0;
      doc = new DOMParser().parseFromString(await a.text(), 'text/html');
      page = $('main > .win', doc); if (!page) throw 0;
    } catch { if (mine === asked) toast('That window did not open. Check the connection, then try again.'); return; }
    if (mine !== asked) return;
    const n = document.importNode(page, true), old = slotOf(n.dataset.slot);
    n.dataset.title = doc.title;
    if (old) { old._stop?.(); n._i = old._i; n.style.cssText = old.style.cssText; n.classList.toggle('max', old.matches('.max')); old.replaceWith(n); }
    else { desk.append(n); place(n); }
    dress(n); w = n;
    const sc = $('.scroll', n); if (back && spot.has(r)) sc.scrollTop = spot.get(r); else spot.delete(r);
  }
  focus(w, url); if (!keep) grab(w);
  return w;
}
function toast(t) { const w = tool('notice', 'Notice', 'run', 360, 150); $('.scroll', w).replaceChildren(el('p', { textContent: t, id: 'notice-text' })); attr(w, { role: 'alertdialog', 'aria-describedby': 'notice-text' }); grab(w); }

/* windows that are programs, not pages: Find, Run, and notices. They have no address. */
function tool(slot, title, icon, W, H) {
  let w = slotOf(slot);
  if (!w) {
    w = el('section', { className: 'win ' + slot }); w.dataset.slot = slot; w.dataset.w = W; w.dataset.h = H; w.dataset.app = slot; w.setAttribute('aria-label', title);
    w.append(el('header', { className: 'tb' }, Object.assign(el('img', { src: C.assets + 'i/' + icon + '.svg', width: 16, height: 16, alt: '' })), el('h1', { textContent: title })),
      el('div', { className: 'well' }, attr(el('div', { className: 'scroll paper' }), { tabindex: 0, role: 'region', 'aria-label': title })));
    desk.append(w); place(w); dress(w);
  }
  focus(w, ''); return w;
}
function finder(q = '') {
  const w = tool('find', 'Find: All Scenes', 'find', 520, 460);
  if (!$('form', w)) {
    const i = attr(el('input', { type: 'text', id: 'find-q', autocomplete: 'off' }), { 'aria-label': 'Find a title, character, place, or word' });
    const f = el('form', {}, i, el('button', { className: 'btn', textContent: 'Find Now' }));
    f.onsubmit = e => { e.preventDefault(); show(i.value); };
    i.oninput = () => show(i.value); w.insertBefore(f, $('.well', w));
  }
  const show = v => {
    const hits = v.trim() ? search(v) : [];
    $('.scroll', w).replaceChildren(el('p', { textContent: v.trim() ? `${hits.length} found.` : 'Type a title, a character, a place, or a word from a summary.' }),
      el('ul', {}, ...hits.map(l => el('li', {}, link(l.r, l.t), el('small', { textContent: [l.d, l.c.join(', ')].filter(Boolean).join('. ') + '.' })))));
  };
  const i = $('input', w); i.value = q; show(q); i.focus();
}
const search = q => { const ws = q.toLowerCase().split(/\s+/).filter(Boolean); return DB.logs.filter(l => { const h = [l.t, l.c.join(' '), l.p, l.s, l.d].join(' ').toLowerCase(); return ws.every(x => h.includes(x)); }); };
const link = (r, t) => { const a = el('a', { href: route.href(r), textContent: t }); a.dataset.r = r; return a; };
function runner() {
  const w = tool('run', 'Command Prompt', 'run', 560, 360); const s = $('.scroll', w);
  if (!$('.cmd', w)) { s.className = 'scroll term'; s.append(el('p', { textContent: 'Type "help" for the commands this machine still knows.' })); prompt(w, s); }
  $('.cmd input', w).focus();
}

// ---------- menus ----------
function menus(w) {
  const app = w.dataset.app, log = $('.log', w), m = el('div', { className: 'menu' });
  if (['notice', 'find', 'run'].includes(app)) return;
  const orig = $('.orig', w), pv = $('[rel=prev]', w), nx = $('[rel=next]', w);
  const size = d => { fs = Math.max(-3, Math.min(10, fs + d)); try { localStorage.setItem('omega-fs', fs); } catch { /* optional */ } wins().forEach(sizeUp); };
  const M = { File: [orig && [orig.textContent, orig.href], ['Find...', () => finder()], '-', ['Close', () => shut(w)]], View: [['Larger text', () => size(1)], ['Smaller text', () => size(-1)], ['Maximize', () => w.classList.toggle('max')]] };
  if (log && $('.term', w)) M.Game = [['Replay', () => w._play()], ['Pause', () => w._pause()], ['Show everything', () => w._all()]];
  if (pv || nx) M.Go = [pv && ['Previous scene', () => open(pv.dataset.r)], nx && ['Next scene', () => open(nx.dataset.r)], ['All worlds', () => open('')]];
  M.Help = $('.term', w) ? [['Commands', () => w._cmd?.('help')]] : [['About this computer', () => open('')]];
  for (const [t, items] of Object.entries(M)) {
    const b = attr(el('button', { type: 'button', textContent: t }), { 'aria-expanded': 'false', 'aria-haspopup': 'true' });
    const pop = el('div', { className: 'pop' }, ...items.filter(Boolean).map(i => i === '-' ? el('hr') : typeof i[1] === 'string' ? el('a', { href: i[1], textContent: i[0] }) : el('button', { type: 'button', textContent: i[0], onclick: () => { closeMenus(); i[1](); } })));
    b.onclick = () => { const o = b.getAttribute('aria-expanded') === 'true'; closeMenus(); b.setAttribute('aria-expanded', !o); if (!o) $('a,button', pop).focus(); };
    arrows(pop); const d = el('div', {}, b, pop); leave(d); m.append(d);
  }
  $('.tb', w).after(m); sizeUp(w);
}
const sizeUp = w => { const d = $('.term,.noir,.paper', w); if (fs && d) d.style.setProperty('--fs', (phone.matches || d.matches('.noir') ? 17 : 15) + fs + 'px'), d.style.fontSize = 'var(--fs)'; else if (d) d.style.fontSize = ''; };
function closeMenus() { $$('.menu [aria-expanded=true]').forEach(b => b.setAttribute('aria-expanded', 'false')); startMenu(false); }
const leave = (...ps) => ps.forEach(p => p.addEventListener('focusout', e => { if (e.relatedTarget && !ps.some(q => q.contains(e.relatedTarget))) closeMenus(); }));
function arrows(p) {
  p.addEventListener('keydown', e => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return;
    e.preventDefault(); const a = $$('a,button', p), i = a.indexOf(document.activeElement); a[(i + d + a.length) % a.length].focus();
  });
}
const start = $('[data-start]'); let sm;
function startMenu(on) {
  if (!sm && on) {
    const ic = (n, s = 24) => el('img', { src: C.assets + 'i/' + n + '.svg', width: s, height: s, alt: '' });
    const go = (r, t, i) => { const a = el('a', { href: route.href(r) }, ic(i), t); a.dataset.r = r; return a; };
    const act = (t, i, f) => el('button', { type: 'button', onclick: () => { closeMenus(); f(); } }, ic(i), t);
    sm = el('div', { className: 'pop startmenu' }, ...DB.worlds.map(w => go(w.r, w.t, w.i)), el('hr'), act('Find...', 'find', () => finder()), act('Command Prompt', 'run', runner),
      act('Show Desktop', 'mush', () => { wins().forEach(w => w.classList.add('min')); focus(null); }), el('a', { href: C.home }, ic('home'), 'lingnik.com'), el('hr'), act('Shut Down...', 'off', off));
    arrows(sm); leave(sm, start); document.body.append(sm);
  }
  sm?.classList.toggle('open', on); start.setAttribute('aria-expanded', !!on);
  if (on) $('a', sm).focus();
}
function off() {
  const b = el('button', { type: 'button', className: 'off', textContent: "It's now safe to turn off your computer. Press any key to turn it back on." });
  b.onclick = b.onkeydown = e => { e.preventDefault(); b.remove(); start.focus(); }; document.body.append(b); b.focus();
}

// ---------- programs ----------
function apps(w) {
  const t = $('.term', w);
  if (t && !$('.cmd', w) && w.dataset.slot !== 'run') {
    prompt(w, t);
  }
  if (t && $('.log', w)) replay(w, t);
  if ($('.browser', w)) browser(w);
  if ($('.goat', w)) goat(w);
  if ($('.dial', w)) dial(w);
  if ($('.stage', w)) viewer(w);
  if ($('.rooms', w)) rooms(w);
  if (w.matches('.err')) {
    let n = 1; const p = $('.err', $('.scroll', w)), b = el('button', { type: 'button', className: 'btn', textContent: 'Try again' });
    b.onclick = () => { n++; p.textContent = 'Could not connect : '.repeat(Math.min(n, 12)) + (n > 12 ? 'It is not going to connect.' : ''); }; p.after(el('p', {}, b));
  }
}
function goat(w) {   // every bleat is one of the goat's own, from goat.txt
  const g = attr($('.goat', w), { role: 'button', tabindex: 0, 'aria-label': 'Goat' }), b = attr($('.bleat', w), { 'aria-live': 'polite' }), all = ['"BLEEEEEEEET."', '"Bleeeeet,"', '"Bleeeeeeet. Bleeeeeeeeeeeet."', '"Bleet, bleet,"', '"BLEEEEEET."']; let i = 0;
  g.onclick = () => { b.textContent = all[i++ % all.length]; };
  g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); g.click(); } };
}
function dial(w) {
  if (calm.matches) return;
  const ps = [...$$('.dial p', w), $('.after', w), $('.cmd', w)], pane = $('.scroll', w); let i = 0, t;
  ps.forEach(p => p.classList.add('hid'));
  const step = () => { ps[i++]?.classList.remove('hid'); if (i < ps.length) t = setTimeout(step, [0, 350, 500, 1100, 500, 50][i]); else if (document.activeElement === pane && !phone.matches) $('.cmd input', w).focus({ preventScroll: true }); };
  step(); w._stop = () => clearTimeout(t);
  w.addEventListener('pointerdown', () => { clearTimeout(t); ps.forEach(p => p.classList.remove('hid')); i = 99; });
}
function viewer(w) {
  const a = $$('.strip a', w), big = $('.stage img', w);
  a.forEach((x, i) => x.onclick = e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); const [W, H] = x.dataset.wh.split(',');
    Object.assign(big, { src: x.dataset.pic, alt: $('img', x).alt, width: W, height: H });
    a.forEach(o => o.toggleAttribute('aria-current', o === x));
    $('.pn', w).textContent = decodeURIComponent(x.href.split('/').pop()); $('.ps', w).textContent = `${W} x ${H}`; $('.pc', w).textContent = `${i + 1} of ${a.length}`;
  });
  a[0].toggleAttribute('aria-current', true);
  w.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const i = a.findIndex(x => x.hasAttribute('aria-current')); a[(i + d + a.length) % a.length].click(); } });
}
function rooms(w) {
  const as = $$('.rooms a', w), show = f => { $$('.chamber', w).forEach(s => s.classList.toggle('hid', s.id !== 'room-' + f)); as.forEach(a => a.toggleAttribute('aria-current', a.dataset.room === f)); };
  as.forEach(a => a.onclick = e => { e.preventDefault(); show(a.dataset.room); }); show('about');
}
function browser(w) {
  $('.jump', w).onclick = e => { e.preventDefault(); $('.chancery', w).scrollIntoView(); };
  const tb = $('.browser', w), rows = $$('tr[data-n]', tb), bodies = $$('tbody', tb), box = $('.filters', w);
  const tally = k => { const m = {}; rows.forEach(r => r.dataset[k].split('|').forEach(x => x && (m[x] = (m[x] || 0) + 1))); return m; };
  const pick = (lab, opts) => { const s = el('select', { id: 'f-' + lab.toLowerCase() }, el('option', { value: '', textContent: 'All' }), ...opts.map(([v, n]) => el('option', { value: v, textContent: `${v} (${n})` }))); box.append(el('label', {}, lab, s)); s.onchange = run; return s; };
  const y = pick('Year', bodies.map(b => [b.dataset.y, $$('tr[data-n]', b).length]));
  const a = pick('Thread', Object.entries(tally('a')));
  const c = pick('Character', Object.entries(tally('c')).sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1)));
  const q = el('input', { type: 'text', id: 'f-words', autocomplete: 'off' }); q.oninput = run; box.append(el('label', {}, 'Words', q));
  function run() {
    const ws = q.value.toLowerCase().split(/\s+/).filter(Boolean); let n = 0;
    rows.forEach(r => {
      const ok = (!y.value || (r.dataset.d === '9999' ? 'Undated' : r.dataset.d.slice(0, 4)) === y.value) && (!a.value || r.dataset.a.split('|').includes(a.value))
        && (!c.value || r.dataset.c.split('|').includes(c.value)) && ws.every(x => r.textContent.toLowerCase().includes(x)); r.hidden = !ok; n += ok;
    });
    bodies.forEach(b => { b.hidden = !$('tr[data-n]:not([hidden])', b); });
    $('.none', w).hidden = !!n; $('.status span:nth-child(2)', w).textContent = `${n} scene${n === 1 ? '' : 's'}`;
  }
  let by = 'n', dir = 1;
  $$('thead th', tb).forEach(th => {
    const t = th.textContent, b = el('button', { type: 'button', textContent: t }); th.replaceChildren(b);
    b.onclick = () => {
      const k = th.dataset.s; dir = k === by ? -dir : 1; by = k;
      const v = r => k === 't' ? $('a', r).textContent : k === 'c' ? r.cells[3].textContent : k === 'd' ? r.dataset.d : +r.dataset[k];
      const s = [...rows].sort((p, r) => (v(p) < v(r) ? -1 : v(p) > v(r) ? 1 : p.dataset.n - r.dataset.n) * dir), home = k === 'n' && dir === 1;
      if (home) bodies.forEach(g => rows.filter(r => (r.dataset.d === '9999' ? 'Undated' : r.dataset.d.slice(0, 4)) === g.dataset.y).forEach(r => g.append(r)));
      else s.forEach(r => bodies[0].append(r));
      $$('.yr', tb).forEach(h => { h.hidden = !home; }); run(); if (!home) bodies[0].hidden = false;
      $$('thead th', tb).forEach(o => o.removeAttribute('aria-sort')); th.setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending');
    };
  });
}
function replay(w, t) {
  const ps = $$('.log > *', w), st = $$('.status span', w)[1], n = ps.length, ends = $('.end', w), head = $('.meta', w);
  let i = 0, timer, on = false;
  const go = el('button', { type: 'button', className: 'btn', textContent: 'Replay' }), next = el('button', { type: 'button', className: 'btn', textContent: 'Step' }), all = el('button', { type: 'button', className: 'btn', textContent: 'Show all' });
  const sp = attr(el('select', { id: 'speed-' + key(w.dataset.r) }, ...[['Slow', .5], ['Normal', 1], ['Fast', 2.5], ['Very fast', 7]].map(([a, v]) => el('option', { value: v, textContent: a, selected: v === 1 }))), { 'aria-label': 'Replay speed' });
  next.hidden = all.hidden = true;
  const tell = () => { st.textContent = on ? `${i} of ${n} lines` : `${n} lines`; go.textContent = !on ? 'Replay' : timer ? 'Pause' : 'Resume'; next.hidden = !on || !!timer; all.hidden = !on; go.parentNode?.classList.toggle('going', on); };
  const halt = () => { clearTimeout(timer); timer = 0; };
  const said = () => $('.session', w)?.childElementCount;   // with replies below the log, the newest line is not the end of the pane
  const gap = () => { const a = ps[Math.max(0, i - 1)].getBoundingClientRect(), b = t.getBoundingClientRect(); return a.bottom < b.top ? 1e6 : a.bottom - b.bottom; };
  const near = () => (said() ? gap() : t.scrollHeight - t.scrollTop - t.clientHeight) < 80;   // a reader who scrolled away is left alone
  const follow = () => { if (!said()) t.scrollTop = t.scrollHeight; else t.scrollTop += Math.max(0, gap() + 12); };
  const step = () => { const at = near(); ps[i++]?.classList.remove('hid'); if (at) follow(); if (i >= n) w._all(true); else tell(); };
  const tick = () => { step(); if (on) { timer = setTimeout(tick, Math.min(9000, 350 + (ps[i - 1].textContent.length * 22)) / sp.value); tell(); } };
  w._play = () => { if (!on) { on = true; i = 0; t.scrollTop = 0; ps.forEach(p => p.classList.add('hid')); ends.classList.add('hid'); head.classList.add('hid'); } halt(); if (calm.matches) { step(); } else tick(); };
  w._pause = () => { halt(); tell(); };
  w._all = done => { const at = ps[Math.max(0, i - 1)], low = near(); halt(); on = false; [...ps, ends, head].forEach(p => p.classList.remove('hid')); tell(); if (done !== true) at.scrollIntoView({ block: 'end' }); else if (low) follow(); };
  w._stop = halt;
  go.onclick = () => timer ? w._pause() : w._play(); next.onclick = step; all.onclick = () => w._all();
  $('.tools', w).append(el('span', { className: 'replay' }, go, next, sp, all));
}

// ---------- the command line ----------
// Replies go at the end of the window's own pane. Discord and Solo are terminals, so they type on the last line. The rest have an input bar.
const SHELL = { putty: 'guest@discord:~$ ', ht: '> ' };
function prompt(w, pane) {
  const sh = Object.keys(SHELL).find(c => w.classList.contains(c)), mark = SHELL[sh] || '> ', past = []; let at = 0, echo;
  const out = attr(el('div', { className: 'session' }), { role: 'log', 'aria-live': 'polite', 'aria-label': 'Replies' });
  const i = attr(el('input', { type: 'text', id: 'cmd-' + w.dataset.slot + '-' + (++z), autocomplete: 'off', spellcheck: false }), { 'aria-label': 'Command', autocapitalize: 'none', placeholder: 'Type help' });
  const f = el('form', { className: sh ? 'cmd line' : 'cmd' }, ...(sh ? [attr(el('span', { textContent: mark }), { 'aria-hidden': 'true' }), i] : [i, el('button', { className: 'btn', textContent: 'Send' })]));
  const to = n => { pane.scrollTop += n.getBoundingClientRect().top - pane.getBoundingClientRect().top - 8; };   // its top, or the end of the pane if that comes first
  const line = l => l instanceof Element && l.tagName === 'P' ? l : l?.table ? el('pre', { className: 'tab', textContent: l.table.join('\n') }) : l?.name ? el('div', { className: 'ln nm', textContent: l.name }) : el('div', { className: 'ln' }, l === '' ? ' ' : l);
  const say = (...x) => { out.append(...x.flat().map(line)); if (echo) to(echo); };
  const io = {
    say, tall: () => pane.clientHeight, quit: () => { w._mush = null; },
    flow(ns, jump) {   // lines of a scene, copied from its own page
      const low = pane.scrollHeight - pane.scrollTop - pane.clientHeight < 80, a = ns.map(n => el('div', { className: 'ln sc ' + n.className }, ...document.importNode(n, true).childNodes));
      out.append(...a); if (jump && a[0]) to(a[0]); else if (low) pane.scrollTop = pane.scrollHeight;
      return a.reduce((h, n) => h + n.offsetHeight, 0);
    }
  };
  const run = v => { echo = attr(el('div', { className: 'ln in' }, mark, el('b', { textContent: v })), { 'aria-live': 'off' }); out.append(echo); to(echo); if (sh) i.placeholder = ''; exec(v, w, say, io); };
  f.onsubmit = e => { e.preventDefault(); const v = i.value.trim(); i.value = ''; if (v) { past.push(v); at = past.length; run(v); } else w._mush?.(''); };
  i.onkeydown = e => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (d) { e.preventDefault(); at = Math.max(0, Math.min(past.length, at + d)); i.value = past[at] || ''; } };
  w._cmd = run; pane.append(out);
  if (!sh) return ($('.status', w) || $('.grip', w)).before(f);
  pane.append(f);
  pane.addEventListener('click', e => { if (!phone.matches && !e.target.closest('a,button,input') && !String(getSelection())) i.focus({ preventScroll: true }); });
  pane.addEventListener('keydown', e => { if (e.target === pane && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) i.focus(); });
}
const HELP = ['help: this list', 'look: where you are', 'worlds: the places you can go', 'connect <world>: go there', 'WHO: the characters in this log', 'read <number>: open a scene', 'next, prev: the scenes on either side', 'find <word>: search titles, characters, places, and summaries', 'quit: close this window', 'There are others.'];
// ---------- DarrienSpace, loaded the first time someone asks ----------
const MANUAL = /^(\+help\b.*|(man|scan|nav|com|jump|cbt|misc|hang|space)\/help2?(\s.*)?)$/i, BOARD = /^((board|enter)\s+(the\s+)?(ship|x-?wing|fighter|cockpit|craft)|board)$/i;
const FLY = /^((scan|jump)(\/\S*)?|(nav|man|com|cbt|misc|hang)\/\S*)(\s|$)/i;
const json = f => fetch(C.assets + f).then(r => { if (!r.ok) throw 0; return r.json(); });
let help, game;
async function manual(v, say) {
  const k = v.toLowerCase().replace(/\s+/g, ' ').replace(/^(\w+\/help2?) .*/, '$1');
  try { help ??= await json('darrienspace.json'); } catch { return say('The help files did not load. Check the connection, then try again.'); }
  const list = f => Object.keys(help).filter(f).map(x => x.toUpperCase()).join(', ');
  if (k === '+help') return say('+HELP files still here:', list(x => x[0] === '+'), 'In the cockpit: ' + list(x => x[0] !== '+'));
  const key = k === '+help cbt' ? 'cbt/help' : k;
  if (!Object.hasOwn(help, key)) return say(`There is no help on "${v.replace(/^\+help\s*/i, '')}". Type "+help" for the list.`);
  const p = el('p', { className: 'help' });
  help[key].split(/(\n {24,})/).forEach(x => p.append(/^\n {24,}$/.test(x) ? el('i', { textContent: x }) : x));
  say(...(k === key ? [] : ['There is no +HELP CBT in the archive. This is CBT/HELP.']), p);
}
const page = async r => { const a = await fetch(route.file(r)); if (!a.ok) throw 0; return [...$$('.log > *', new DOMParser().parseFromString(await a.text(), 'text/html'))]; };
async function fly(w, v, io) {
  try {
    game ??= Promise.all([json('vignette.json'), C.game || new Promise((ok, no) => document.head.append(el('script', { src: C.assets + 'space.js', onload: ok, onerror: no })))]).then(([d]) => C.game(d, page, calm));
    await game;
  } catch { game = undefined; return io.say('The ship does not answer. Check the connection, then try again.'); }
  const g = await game; if (!w.isConnected) return;
  if (!w._left) { const s = w._stop; w._left = true; w._stop = () => { s?.(); g.stop(); }; }   // a closed window stops the scene, and the game keeps its place
  w._mush = g.run; g.enter(io, v);
}
const two = (a, b) => { const s = el('span'); s.append(a, b); return s; };
async function exec(v, w, say, io) {
  await ready;
  const [, c, , a] = v.match(/^(\S+)(\s+([\s\S]*))?$/), k = c.toLowerCase(), r = w.dataset.r ?? '', log = DB.logs.find(l => l.r === r), here = r.split('/')[0];
  const world = n => { const q = n.toLowerCase().replace(/[^a-z0-9]/g, ''); const also = { legacy: 'damascus', cyberfur: 'cf3', starwars: 'sw1', dirtyjawa: 'jawa' }; return q && ((Object.hasOwn(also, q) ? also[q] : undefined) ?? DB.worlds.find(o => [o.r, o.t, o.l].some(x => x.toLowerCase().replace(/[^a-z0-9]/g, '') === q))?.r ?? DB.worlds.find(o => (o.r + o.t).toLowerCase().replace(/[^a-z0-9]/g, '').includes(q))?.r); };
  const step = d => { const L = log && DB.logs.filter(l => l.w === log.w), n = L && L[L.indexOf(log) + d]; if (n) open(n.r).then(after); else say(log ? 'You can\'t go that way.' : 'Open a scene first. Try "read 1".'); };
  const after = o => o && $('.cmd input', o)?.focus();
  if (here === 'sw1' && MANUAL.test(v)) return manual(v, say);
  if (w._mush) return w._mush(v);
  if (here === 'sw1' && (FLY.test(v) || BOARD.test(v))) return fly(w, BOARD.test(v) ? '' : v, io);
  if (here === 'sw1' && /^space\//i.test(v)) return say('You are not at the controls of a ship.');
  if (v[0] === '"') return say(`You say, "${v.slice(1)}"`);
  if (v[0] === ':') return say(`Guest ${v.slice(1)}`);
  switch (k) {
    case 'help': case '?': return say(HELP);
    case 'worlds': return say(...DB.worlds.map(o => two(link(o.r, o.r.replace('sw1/', '')), ': ' + o.t)));
    case 'connect': case 'co': { if (!a) return say('Connect to which world? Type "worlds" for the list.'); const t = world(a); return t ? open(t).then(after) : say('There is no world by that name. Type "worlds" for the list.'); }
    case 'who': case '+who': case 'doing':
      if (here === 'discord') return say('Nobody. We don\'t exist.');
      if (!log) return say('Nobody is connected here but you. Open a scene first.');
      if (!log.c.length) return say('This one names no players.');
      return say('Player Name', ...log.c, `${log.c.length} player${log.c.length === 1 ? '' : 's'} in this log.`);
    case 'look': case 'l':
      if (a && /goat/i.test(a)) return say('It looks back.');
      if (log) return say(log.t, [log.d, log.p].filter(Boolean).join('. ') + '.', log.s || 'You see a log here. It is open.', 'Obvious exits: next, prev, worlds.');
      if (here === 'discord') return say('You see nothing, which is as it should be.');
      return say(DB.worlds.find(o => o.r === r)?.t || 'A dusty room with a computer in the corner.', 'Obvious exits: ' + DB.worlds.map(o => o.r.replace('sw1/', '')).join(', ') + '.');
    case 'read': { const l = DB.logs.find(x => x.n === parseInt(a, 10)); return l ? open(l.r).then(after) : say(`Read which one? Scenes run from 1 to ${DB.logs.length}.`); }
    case 'next': case 'n': return step(1);
    case 'prev': case 'previous': case 'p': return step(-1);
    case 'find': case 'search': { if (!a) return say('Find what?'); const h = search(a); return say(`${h.length} found.`, ...h.slice(0, 40).map(l => two(link(l.r, `${l.n}. ${l.t}`), ', ' + l.d))); }
    case 'quit': case 'exit': case 'logout': return shut(w);
    case 'replay': return w._play ? w._play() : say('There is nothing here to replay.');
    case 'say': return say(`You say, "${a || '...'}"`);
    case 'pose': return say(`Guest ${a || 'stands there.'}`);
    case 'goat': case 'bleat': case 'pet': case 'bleet': return say('Goat says, "BLEEEEEET."');
    case 'ls': case 'dir': return say(here === 'discord' ? 'discord.jpg  index.html' : 'This is a MUSH. Try "look".');
    case 'cat': case 'view': return say(here === 'discord' && /index|^$/.test(a || '') ? 'Hi. Since we don\'t exist, we\'ll have a webpage later.' : 'You already can see it.');
    case 'page': case 'whisper': return say('That player is not connected. It has been a while.');
    case 'xyzzy': return say('Nothing happens.');
    case 'sudo': return say('You are not in the sudoers file. The goat has been told.');
    case '@shutdown': return say('Permission denied.');
    case 'fly': case 'north': case 'south': case 'east': case 'west': case 'up': case 'down': return say('You can\'t go that way.');
    default: return say('Huh?  (Type "help" for help.)');
  }
}

// ---------- start ----------
document.addEventListener('click', e => {
  const a = e.target.closest('a');
  if (!e.target.closest('.menu,.startmenu,[data-start]')) closeMenus();
  if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  if (a === start) { e.preventDefault(); const o = start.getAttribute('aria-expanded') === 'true'; closeMenus(); startMenu(!o); return; }
  if (a.dataset.r !== undefined) { e.preventDefault(); closeMenus(); open(a.dataset.r); }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const b = $('.menu [aria-expanded=true]') || (start.getAttribute('aria-expanded') === 'true' ? start : null); closeMenus(); b?.focus();
});
attr(start, { role: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false' });
start.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); start.click(); } });
const clock = el('time'), tickClock = () => { clock.textContent = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
$('.tray').replaceChildren(clock); tickClock(); setInterval(tickClock, 10000);
wins().forEach(w => { w.dataset.title = document.title; place(w); dress(w); focus(w, ''); });
const sync = () => open(route.here(), { url: '', back: true });
const vv = window.visualViewport, fit = () => { const kb = phone.matches && (vv ? vv.height : innerHeight) < 450; document.documentElement.classList.toggle('kbd', kb); document.body.style.height = kb && vv ? vv.height + 'px' : ''; if (kb) scrollTo(0, 0); };
(vv || window).addEventListener('resize', fit); fit();
route.listen(sync);
ready.then(() => { const r = route.here(); if (!wins().some(w => w.dataset.r === r)) { wins().forEach(w => w.remove()); sync(); } document.documentElement.dataset.ready = '1'; });
})();
