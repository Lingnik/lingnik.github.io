/* The DarrienSpace vignette: a ship over Tatooine, and ten rooms from the logs. Its text comes from vignette.json, which build.py
   makes from darrienspace/world.json (the archive's) and own.json (the site's). Scenes come from the site's own pages. Nothing is stored. */
(() => {
'use strict';
window.OMEGA.game = (D, page, calm) => {
  const O = D.own, R = D.real, ME = D.ship.id, P = D.planet.id, CS = 'CS-7739', SYS = D.planet.sys, WHO = 'Guest';
  const SPEED = 120, NORM = 3200, PASSIVE = 800, FOCUS = 80;
  const OBJ = {
    [P]: { n: 'Tatooine', c: 'PLANET -- Tatooine', k: 'Planet', at: D.planet.at },
    [CS]: { n: O.scan.rancor, c: `${O.scan.capital} -- ${O.scan.rancor}`, k: O.scan.capitaltype, at: D.planet.at },
    [ME]: { n: D.ship.name, c: `${O.scan.fighter} -- ${D.ship.name}`, k: O.scan.fightertype }
  };
  const s = { at: [...D.planet.at], landed: false, auto: null, jumps: [], chan: {}, msg: '', up: false, quiet: false };
  const scenes = {}; let here = 0, io = null, timer = 0, turn = 0, started = false, told = false;
  const fill = (t, o = {}) => t.replace(/\{(\w+)\}/g, (_, k) => ({ me: ME, sys: SYS.join(','), at: s.at.join(','), ...o })[k] ?? '');
  const say = (...x) => io.say(...x), tell = (t, o) => say(fill(t, o)), table = l => say({ table: l });
  const pos = k => k === ME ? s.at : OBJ[k].at, dist = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])), far = k => dist(s.at, pos(k));
  const room = () => D.rooms[here], low = t => t.trim().toLowerCase();
  const code = t => (t || '').trim().replace(/^(to|on|with|at)\s+/i, '').toUpperCase().split(/[\s/=]/)[0];
  const find = t => { const k = code(t); return Object.hasOwn(OBJ, k) ? k : Object.keys(OBJ).find(o => k.length > 2 && OBJ[o].n.toUpperCase().split(' ').includes(k)); };
  const unseen = t => tell(R.unseen, { x: code(t) });

  // ---------- rooms ----------
  const label = x => ' ' + (x.a[0] === low(x.n) ? `<${x.n.toUpperCase()}>` : x.a[0] === x.n[0].toLowerCase() ? `<${x.n[0]}>${x.n.slice(1)}` : `<${x.a[0].toUpperCase()}> ${x.n}`) + (x.to ? ` leads to ${x.to}.` : '');
  const look = () => { const r = room(); say({ name: r.name }, ...r.desc.split('\n'), ...(r.things.length ? ['Contents:', ...r.things.map(t => t.n)] : []), 'Obvious exits:', ...r.exits.map(label)); };
  function lookAt(a) {
    const q = low(a.replace(/^at\s+/i, '').replace(/^the\s+/i, '')), all = [...room().things, ...room().exits.map(x => ({ n: x.n }))];
    if (/^(here|room)$/.test(q)) return look();
    const t = q === 'me' || q === 'guest' ? { n: WHO } : all.find(x => low(x.n) === q) || all.find(x => low(x.n).split(/[^a-z0-9']+/).some(y => y.startsWith(q))) || all.find(x => low(x.n).includes(q));
    if (!t) return say("I don't see that here.");
    say({ name: t.n }, ...(t.d || 'You see nothing special.').split('\n'));
  }
  const halt = () => { clearTimeout(timer); timer = 0; turn++; };
  const scene = () => room().scene && (scenes[here] ??= { i: 0, done: false });
  async function load() {
    const c = scene(), q = room().scene; if (!c || c.done) return null;
    if (!c.nodes) { const n = await page(q.r); if (n.length !== q.n) throw 0; c.nodes ??= q.lines.map(i => n[i]); }
    return c;
  }
  const show = (c, n, jump) => { const a = c.nodes.slice(c.i, c.i + n); c.i += a.length; c.done = c.i >= c.nodes.length; return [io.flow(a, jump), a]; };
  async function withScene(f) {
    halt(); const me = turn; let c;
    try { c = await load(); } catch { if (me === turn && io) say(O.hints.load); return; }
    if (me === turn && io) f(c);
  }
  const play = wait => withScene(c => {
    if (!c) return;
    if (room().scene.before && !c.said) { c.said = true; say(room().scene.before); }
    if (!told) { told = true; if (!calm.matches) say(O.hints.scene); }
    if (calm.matches) return say(O.hints.still);
    const pace = () => window.OMEGA.pace || 1;
    const tick = () => { const [, a] = show(c, 1); if (!c.done) timer = setTimeout(tick, Math.min(12000, 700 + a[0].textContent.length * 25) / pace()); };
    timer = setTimeout(tick, wait / pace());
  });
  const screen = () => calm.matches && withScene(c => { if (!c) return; let h = 0, first = true; while (!c.done && h < io.tall() * .75) { h += show(c, 1, first)[0]; first = false; } });
  const skip = () => withScene(c => c ? show(c, 1e9, true) : say(O.hints.nomore));
  const go = i => { halt(); here = i; look(); play(scene()?.i ? 1500 : Math.min(6000, 1500 + room().desc.length * 6)); };
  function walk(x) {
    if (here === 0 && x.go === 1 && !s.landed) return say(O.exits.space);
    if (x.go === undefined) return say(x.no);
    if (x.say) say(x.say);
    go(x.go);
  }

  // ---------- displays, laid out as the game's own ----------
  const inRange = (k, r) => k === ME || (far(k) <= r && !(s.landed && k === CS));
  const scanRow = k => `| ${k.padEnd(8)}${OBJ[k].n.slice(0, 10).padStart(12)}${pos(k).map(v => String(v).padStart(7)).join('')}${far(k).toFixed(1).padStart(10)}${'Normal'.padStart(13)}${'No'.padStart(7)}  |`;
  const dots = (a, b) => a.padEnd(30, '.') + b, RULE = '='.repeat(76);
  function single(a, kind, r) {
    const k = find(a); if (!k || !inRange(k, r)) return a ? unseen(a) : say(O.nav.which);
    const l = [RULE, fill(O.scan.single, { k: kind, x: k }), '_'.repeat(76), 'Description:', '', dots('Class', OBJ[k].c), dots('Type', OBJ[k].k), dots('Location', pos(k).join(',')), dots('Range', far(k).toFixed(1)), dots('Status', k === ME && s.landed ? O.scan.landed : 'Normal')];
    if (kind === 'FOCUSED') {
      const h = O.numbers.hangar, n = s.landed ? 1 : 0;
      l.push('Hangar Information:', ...(k === P ? ['   Name: PUBLIC', '   Number of Sentients Present: ' + n, '   Number of Ships Present: ' + (h.ships + n), '   Space Remaining: ' + (h.space - 30 * n)] : [O.scan.hangar]), '', 'Docking Information:', `** ${k} is currently incapable of Docking **`);
    }
    table([...l, '', RULE]);
  }
  const status = () => {
    const l = R.status.map(x => x.replace('SF-5355', ME));
    l[2] = l[2].replace(/0\/204 +/, (s.up ? '204/204' : '0/204').padEnd(11));
    l[3] = '   System: ' + SYS.join(',').padEnd(16) + 'Location: ' + (s.landed ? O.scan.on : s.at.join(','));
    l[5] = l[5].replace(/0\/30 +/, `${s.jumps.length}/30`.padEnd(17));
    l[8] = l[8].replace(/Hyperdrive: Yes +/, R.nodrive);
    return [...l.slice(0, 15), ...l.slice(17, 21).map((x, i) => (i + 1) + x.slice(1))];   // four laser cannons
  };
  const time = d => { const t = Math.round(d * 5); return `${Math.floor(t / 60)}m ${t % 60}s`; };
  const jumpInfo = () => {
    const l = R.jumpinfo.slice(0, 4);
    if (s.jumps.length) s.jumps.forEach((j, i) => l.push(String(i + 1).padEnd(3) + SYS.join('|').padEnd(15) + j.to.join('|').padEnd(15) + String(Math.round(j.d)).padStart(6) + ' '.repeat(8) + time(j.d).padEnd(10) + j.n, '-'.repeat(76))); else l.push(R.jumpinfo[4]);
    table([...l, RULE, 'CURRENT SYSTEM: ' + SYS.join(','), O.jump.row]);
  };
  const flying = f => s.landed ? say(O.nav.grounded) : f();
  const spot = a => { const k = find(a); if (k) return pos(k); const t = a.replace(/^to\s+/i, '').split(',').map(x => x.trim() ? +x : NaN); return t.length === 3 && t.every(Number.isFinite) ? t : null; };
  const group = () => say(O.cbt.group), none = () => say(fill(O.misc.nohang)), staff = () => say(O.mush.staff);

  const C = {
    'scan': () => {
      if (s.landed) return table([D.rooms[1].name, 'Contents:', ...D.rooms[1].things.map(t => t.n)]);
      table([R.scan[0], R.scan[1], R.scan[2], R.scan[3], ...Object.keys(OBJ).filter(k => inRange(k, NORM)).map(scanRow), R.scan[7], R.scan[8]]);
    },
    'scan/norm': a => single(a, 'NORMAL', NORM), 'scan/passive': a => single(a, 'PASSIVE', PASSIVE), 'scan/focus': a => single(a, 'FOCUSED', FOCUS),
    'man/takeoff': () => { if (!s.landed) return say(R.notakeoff); s.landed = false; say(...R.takeoff.map(l => l.replace('SF-5355', ME).replace(/-?\d+,-?\d+,-?\d+/, s.at.join(',')))); },
    'man/land': a => {
      if (s.landed) return say(R.noland);
      const k = find(a), [, h = 'PUBLIC', key] = a.replace(/^on\s+/i, '').toUpperCase().match(/^[^\s\/]+(?:\s*\/\s*(\S+))?(?:\s+(\S.*))?$/) || []; if (!a) return say(O.nav.which); if (!k || !inRange(k, NORM)) return unseen(a);
      if (far(k) > SPEED) return tell(O.nav.far, { x: k, d: far(k).toFixed(1) });
      if (k !== P || h !== 'PUBLIC' || key) return tell(R.refused, { x: k, h });   // the PUBLIC hangar takes no code
      s.landed = true; s.auto = null; s.at = [...OBJ[P].at]; say(...R.land.map(l => l.replace('Bazil', WHO)), O.hints.landed);
    },
    'man/dock': a => flying(() => { const k = find(a); if (!a) return say(O.nav.which); k && inRange(k, NORM) ? tell(O.nav.nodock, { x: k }) : unseen(a); }),
    'man/undock': () => say(O.nav.notdocked),
    'nav/location': () => tell(s.landed ? O.nav.whereland : O.nav.where),
    'nav/moveto': a => flying(() => { const t = spot(a); if (!t) return say(O.nav.coords); const d = dist(s.at, t); if (d > SPEED) return tell(O.nav.toofar, { d: d.toFixed(1) }); s.at = [...t]; tell(O.nav.moved); }),
    'nav/auto': a => {
      if (/^off$/i.test(a)) { s.auto = null; return say(O.nav.autooff); }
      flying(() => {
        if (/^on$/i.test(a)) { if (!s.auto) return say(O.nav.autonone); s.at = s.auto; s.auto = null; return say(R.autoon, R.autothere); }
        const t = spot(a); if (!t) return say(O.nav.coords); s.auto = [...t]; say(R.autoset);
      });
    },
    'com/chan': a => {
      if (!a || /^list$/i.test(a)) return say(O.com.chans, ...[1, 2, 3, 4, 5].map(n => fill(O.com.chan, { n, f: s.chan[n] || O.com.unset })));
      const m = a.match(/^set\s+(\S+?)\s*=\s*(.+)$/i), [c, ...t] = a.split('='), n = m ? m[1] : c.trim().replace(/^set\s*/i, '');
      if (!/^[1-5]$/.test(n)) return say(O.com.badchan);
      if (m) { s.chan[n] = m[2]; return tell(O.com.set, { n, f: m[2] }); }
      if (!s.chan[n]) return tell(O.com.nochan, { n });
      t.join('=').trim() ? tell(O.com.sent, { f: s.chan[n], m: t.join('=').trim() }) : say(O.com.what);
    },
    'com/radio': a => { const [t, ...m] = a.split('='), k = find(t), x = m.join('=').trim(); if (!t) return say(O.nav.which); if (!k) return unseen(t); if (!x) return say(O.com.what); tell(O.com.radio, { x: k, m: x }); say(O.com[k]); },
    'jump': () => say(R.nojump),
    'jump/calc': a => {
      const q = a.replace(/^to\s+/i, '').replace(/\s+loc\s.*$/i, '').trim(), u = q.toUpperCase().replace(/\s+/g, '_'), Y = { TATOOINE: SYS, ...O.numbers.systems };
      if (!q) return say(O.jump.where); if (s.jumps.length >= 30) return say(O.jump.full);
      const xyz = q.split(',').map(x => x.trim() ? +x : NaN), to = Object.hasOwn(Y, u) ? Y[u] : xyz.length === 3 && xyz.every(Number.isFinite) ? xyz : null;
      if (!to) return say(R.badsystem.replaceAll('ORD-MANTRELL', u));
      const j = { to, n: Object.hasOwn(Y, u) ? u : '', d: dist(SYS, to) }; s.jumps.push(j);
      say(R.plot[0].replace('Bazil', WHO), R.plot[1].replace('Number 1', 'Number ' + s.jumps.length).replace(/ 5m 37s/, time(j.d).padStart(7)));
    },
    'jump/info': jumpInfo,
    'jump/del': a => { const n = +a; if (!s.jumps[n - 1]) return tell(O.jump.none, { n: a || '0' }); s.jumps.splice(n - 1, 1); tell(O.jump.del, { n }); },
    'jump/dest': () => say(O.jump.dest), 'jump/eta': () => say(O.jump.eta), 'jump/unjump': () => say(O.jump.unjump),
    'jump/gravwell': a => /toggle/i.test(a) ? say(O.jump.nowell) : tell(O.jump.well, { x: inRange(P, NORM) ? P : 'none' }),
    'cbt/init': a => s.landed ? say(O.cbt.ground) : !a ? say(O.cbt.which) : find(a) && inRange(find(a), NORM) ? tell(O.cbt.no, { x: find(a) }) : unseen(a),
    'cbt/invite': group, 'cbt/fire': group, 'cbt/leave': group, 'cbt/pose': group,
    'cbt/accept': () => say(O.cbt.invite), 'cbt/attack': () => say(O.cbt.attack), 'cbt/display': () => say(O.cbt.nogroups),
    'cbt/defend': a => /^(none|flee|charge|(bank|roll)\+(away|toward))$/i.test(a) ? group() : say(O.cbt.moves),
    'cbt/log': a => say(/^clear$/i.test(a) ? O.cbt.clear : O.cbt.emptylog),
    'cbt/shields': a => { if (/^refresh$/i.test(a)) return say(s.up ? O.cbt.fresh : O.cbt.nofresh); s.up = !s.up; say(s.up ? O.cbt.up : O.cbt.down); },
    'cbt/status': () => { const l = status(); table([fill(O.cbt.title), ...l.slice(1, 4), l[8], ...l.slice(12), O.cbt.none]); },
    'misc/status': () => table(status()),
    'misc/pose': a => say(`${s.landed ? '<SHIP POSE>' : '<SPACE>'} ${ME} ${a}`), 'misc/emit': a => say(`${s.landed ? '<SHIP POSE>' : '<SPACE>'} ${a}`), 'misc/ooc': a => say(`<OOC> ${ME} says, "${a}"`),
    'misc/+check': a => { const x = a.replace(/^boost\s*/i, ''); x ? tell(O.misc.check, { x, r: 3 + [0, 0, 0].reduce(t => t + Math.floor(Math.random() * 6), 0) }) : say(O.misc.what); },
    'misc/automessage': a => {
      if (/^clear$/i.test(a)) { s.msg = ''; return say(O.misc.autoclear); }
      if (a && !/^view$/i.test(a)) { const m = a.replace(/^set\b\s*/i, ''); if (m) { s.msg = m; return say(O.misc.autoset); } }
      s.msg ? tell(O.misc.auto, { m: s.msg }) : say(O.misc.noauto);
    },
    'misc/code': () => say(O.misc.code), 'misc/pilot': () => say(O.misc.pilot), 'misc/rescue': () => say(O.misc.rescue), 'misc/transmit': () => say(O.misc.transmit),
    'misc/quiet': () => { s.quiet = !s.quiet; say(s.quiet ? O.misc.quieton : O.misc.quietoff); },
    'misc/tube': () => say(O.misc.tubes, O.misc.tube),
    'hang/code': none, 'hang/view': none, 'hang/lock': none, 'hang/unlock': none,
    'space/end': staff, 'space/hangar': staff, 'space/remove': staff, 'space/scan': staff, 'space/status': staff, 'space/tube': staff
  };
  C['scan/normal'] = C['scan/norm'];

  // ---------- what a visitor types ----------
  function run(v) {
    const t = v.trim(); if (!t) return screen();
    const [, k0, rest] = t.match(/^(\S+)\s*([\s\S]*)$/), k = k0.toLowerCase(), a = rest.trim();
    if (t[0] === '"') return say(`You say, "${t.slice(1)}"`);
    if (t[0] === ':') return say(`${WHO} ${t.slice(1)}`);
    if (t[0] === ';') return say(WHO + t.slice(1));
    if (Object.hasOwn(C, k)) return here ? say(O.mush.controls) : C[k](a);
    const way = low(t.replace(/^(go|goto|move)\s+/i, '')), x = room().exits.find(e => low(e.n) === way || e.a.includes(way));
    if (x) return walk(x);
    switch (k) {
      case 'look': case 'l': case 'read': case 'examine': case 'ex': return a ? lookAt(a) : look();
      case 'say': return say(`You say, "${a}"`);
      case 'pose': return say(`${WHO} ${a}`);
      case 'who': case '+who': case 'doing': { const c = room().things.filter(y => y.p).map(y => y.n); return say('Player Name', WHO, ...c, c.length ? fill(O.mush.who, { n: c.length + 1 }) : '1 player is connected.'); }
      case 'help': case '?': return say(O.hints.help1, O.hints.help2, O.hints.help3, O.hints.help4);
      case 'skip': return skip();
      case 'pause': return timer ? (halt(), say(O.hints.pause)) : say(O.hints.nomore);
      case 'resume': return scene() && !scene().done ? play(300) : say(O.hints.nomore);
      case 'inventory': case 'inv': case 'i': return say(O.mush.carry);
      case 'get': case 'take': return say(a && !room().things.some(y => low(y.n).includes(low(a))) ? "I don't see that here." : O.mush.take);
      case 'page': case 'whisper': case 'p': return say(O.mush.page);
      case 'enter': case 'board': if (here === 1) return go(0); break;
      case 'leave': case 'exit': if (here === 0) return walk(room().exits[0]); break;
      case 'quit': case 'logout': { halt(); say(O.hints.quit); const q = io; io = null; return q.quit(); }
    }
    say('Huh?  (Type "help" for help.)');
  }
  return {
    run,
    stop() { halt(); io = null; },
    enter(to, v) {
      halt(); io = to;
      if (v) run(v);
      if (!started || here === 0) { started = true; say(O.hints.start); if (!v) look(); } else go(here);
    }
  };
};
})();
