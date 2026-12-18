(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => '$' + n.toFixed(2);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = { pay: 'cash', bagel: 'everything', egg: 'two', meat: 'taylor', extras: new Set(['cheese']) };
  const P = pair => (state.pay === 'cash' ? pair[0] : pair[1]);
  const f1 = n => Math.round(n * 10) / 10;

  /* clock: ?now=2026-12-01T08:00 pins the time for screenshots */
  const pin = new URLSearchParams(location.search).get('now');
  const now = pin && !isNaN(new Date(pin)) ? new Date(pin) : new Date();

  /* seeded random so every drawing is the same each visit */
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);

  /* ================= drawing kit ================= */
  const BAGELS = ['plain', 'poppy', 'onion', 'sesame', 'garlic', 'salt', 'everything', 'super egg', 'egg', 'honey wheat', 'blueberry', 'multi-grain', 'pumpernickel', 'black russian', 'cinnamon raisin', 'marble rye'];
  const NAMES = { 'super egg': 'Super egg', 'honey wheat': 'Honey wheat', 'multi-grain': 'Multi-grain', 'black russian': 'Black Russian', 'cinnamon raisin': 'Cinnamon raisin', 'marble rye': 'Marble rye' };
  const nice = k => NAMES[k] || k.charAt(0).toUpperCase() + k.slice(1);
  const BASE = { c: '#c98a43', h: '#ecbb78', d: '#874f20', crumb: '#f2dfb8' };
  const BK = {
    plain: {}, poppy: { top: [['poppy', 150]] }, onion: { top: [['onion', 46]] }, sesame: { c: '#cf9550', h: '#f0c582', top: [['sesame', 120]] },
    garlic: { top: [['garlic', 46]] }, salt: { c: '#c4823d', top: [['salt', 70]] },
    everything: { c: '#c4833f', top: [['sesame', 46], ['poppy', 80], ['onion', 18], ['garlic', 16], ['salt', 16]] },
    'super egg': { c: '#e0a23e', h: '#f7d27a', d: '#a5661c', crumb: '#f8e6ab' }, egg: { c: '#dba046', h: '#f4ca7a', d: '#9f6320', crumb: '#f6e3ad' },
    'honey wheat': { c: '#b27338', h: '#d9a262', d: '#6e411a', crumb: '#e8cc9f', top: [['oat', 18]] },
    blueberry: { c: '#a5806f', h: '#cba692', d: '#644538', crumb: '#e1cac5', top: [['berry', 34]] },
    'multi-grain': { c: '#a97842', h: '#cf9d63', d: '#664220', crumb: '#e6cba0', top: [['oat', 40], ['seed', 50]] },
    pumpernickel: { c: '#4b2f20', h: '#73503a', d: '#26160d', crumb: '#6e4c37' },
    'black russian': { c: '#36241b', h: '#56402f', d: '#160d08', crumb: '#5a4133', top: [['seed', 30]] },
    'cinnamon raisin': { c: '#b5773d', h: '#dba567', d: '#70421f', crumb: '#eed4aa', top: [['raisin', 26]], swirl: '#7a4522' },
    'marble rye': { c: '#a37a55', h: '#c9a37b', d: '#634329', crumb: '#e4cfad', swirl: '#3a2416' }
  };
  const kind = k => Object.assign({}, BASE, BK[k]);
  const SEED = {
    sesame: (x, y, a) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="3.3" ry="1.6" transform="rotate(${a | 0} ${f1(x)} ${f1(y)})" fill="#f8ebcd"/>`,
    poppy: (x, y) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="1.25" fill="#211915"/>`,
    onion: (x, y, a) => `<rect x="${f1(x)}" y="${f1(y)}" width="5.5" height="2.6" rx="1" transform="rotate(${a | 0} ${f1(x)} ${f1(y)})" fill="#7f4a20"/>`,
    garlic: (x, y, a) => `<rect x="${f1(x)}" y="${f1(y)}" width="4.4" height="2.6" rx="1" transform="rotate(${a | 0} ${f1(x)} ${f1(y)})" fill="#f2e2b6"/>`,
    salt: (x, y, a) => `<rect x="${f1(x)}" y="${f1(y)}" width="2.8" height="2.8" transform="rotate(${a | 0} ${f1(x)} ${f1(y)})" fill="#fffdf6"/>`,
    oat: (x, y, a) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="3.8" ry="2" transform="rotate(${a | 0} ${f1(x)} ${f1(y)})" fill="#ead7aa"/>`,
    seed: (x, y, a) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="2.3" ry="1.2" transform="rotate(${a | 0} ${f1(x)} ${f1(y)})" fill="#2f2116"/>`,
    raisin: (x, y, a) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="3.2" ry="2.1" transform="rotate(${a | 0} ${f1(x)} ${f1(y)})" fill="#3a1a12"/>`,
    berry: (x, y) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="1.9" fill="#47386a"/>`
  };

  const defs = $('#defs'); defs.textContent = ''; /* drop the pre-painted copy in index.html; everything below redraws it */
  const made = new Set();
  function grad(id, html) { if (made.has(id)) return; made.add(id); defs.insertAdjacentHTML('beforeend', html); }
  const gid = k => k.replace(/\W/g, '');
  function bagelGrads(k) {
    const b = kind(k), id = gid(k);
    grad('dg' + id, `<linearGradient id="dg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${b.h}"/><stop offset=".55" stop-color="${b.c}"/><stop offset="1" stop-color="${b.d}"/></linearGradient>`);
    grad('rg' + id, `<radialGradient id="rg${id}" cx=".42" cy=".38" r=".62"><stop offset="0" stop-color="${b.h}"/><stop offset=".6" stop-color="${b.c}"/><stop offset="1" stop-color="${b.d}"/></radialGradient>`);
  }
  grad('shadow', '<radialGradient id="shadow"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>');
  grad('yolk', '<linearGradient id="yolk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd85a"/><stop offset="1" stop-color="#f2ae22"/></linearGradient>');
  grad('white', '<linearGradient id="white" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#f1e2bf"/></linearGradient>');
  grad('ham', '<radialGradient id="ham" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#ef9d92"/><stop offset=".75" stop-color="#d9736a"/><stop offset="1" stop-color="#b9554a"/></radialGradient>');
  grad('cheese', '<linearGradient id="cheese" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc24a"/><stop offset="1" stop-color="#f19a1c"/></linearGradient>');
  grad('avo', '<linearGradient id="avo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dbe78f"/><stop offset="1" stop-color="#93b84a"/></linearGradient>');

  const R = 134;
  function scatter(k, r, inside, f = 1) {
    const b = kind(k); let out = '';
    (b.top || []).forEach(([type, n0]) => {
      const n = Math.round(n0 * f);
      for (let i = 0, tries = 0; i < n && tries < n * 8; tries++) {
        const p = inside(r); if (!p) continue;
        out += SEED[type](p[0], p[1], r() * 180); i++;
      }
    });
    return out;
  }
  /* side view, top half: dome rises from y=0 to y=-t */
  function dome(k, t = 66) {
    bagelGrads(k); const b = kind(k), id = gid(k), r = rng(hash(k) + 11);
    const holeY = -t * .56;
    const seeds = scatter(k, r, rr => {
      const x = (rr() * 2 - 1) * R * .9, top = -t * Math.sqrt(Math.max(0, 1 - (x / R) ** 2));
      const y = top + 3 + rr() * Math.max(1, -6 - top);
      if (Math.abs(x) < 30 && Math.abs(y - holeY) < 11) return null;
      return [x, y];
    });
    const swirl = b.swirl ? `<g clip-path="url(#domeclip)" opacity=".6" fill="none" stroke="${b.swirl}" stroke-width="7" stroke-linecap="round"><path d="M-120,-14 C-70,-62 -10,-6 40,-44 S110,-30 130,-50"/><path d="M-110,-38 C-60,-70 0,-30 60,-62"/></g>` : '';
    return `<clipPath id="domeclip"><path d="M${-R},0 A${R},${t} 0 0 1 ${R},0 Z"/></clipPath>
      <path d="M${-R},0 C${-R * .75},16 ${R * .75},16 ${R},0 C${R * .8},22 ${-R * .8},22 ${-R},0 Z" fill="${b.crumb}"/>
      <path d="M${-R},0 A${R},${t} 0 0 1 ${R},0 C${R * .75},16 ${-R * .75},16 ${-R},0 Z" fill="url(#dg${id})"/>
      ${swirl}
      <ellipse cx="-38" cy="${-t * .7}" rx="56" ry="${t * .22}" fill="#fff" opacity=".13"/>
      <ellipse cx="0" cy="${holeY}" rx="21" ry="7.5" fill="${b.d}" opacity=".7"/>
      <path d="M-21,${holeY} A21,7.5 0 0 0 21,${holeY}" fill="none" stroke="${b.h}" stroke-width="2" opacity=".7"/>
      ${seeds}
      <g class="steam" fill="none" stroke="#f3e9d6" stroke-width="4" stroke-linecap="round"><path d="M-46,${-t - 8} c-9,-12 9,-22 0,-34 c-9,-12 9,-20 0,-32"/><path d="M4,${-t - 12} c-9,-12 9,-22 0,-34 c-9,-12 9,-20 0,-32"/><path d="M52,${-t - 6} c-9,-12 9,-22 0,-34 c-9,-12 9,-20 0,-32"/></g>`;
  }
  /* side view, bottom half: cut face at y=0 */
  function bottom(k, t = 40) {
    bagelGrads(k); const b = kind(k), id = gid(k);
    return `<ellipse cx="0" cy="${t + 14}" rx="${R * 1.1}" ry="20" fill="url(#shadow)"/>
      <path d="M${-R},0 C${-R - 3},${t * .9} ${-R * .6},${t + 18} 0,${t + 18} C${R * .6},${t + 18} ${R + 3},${t * .9} ${R},0 A${R},24 0 0 1 ${-R},0 Z" fill="url(#dg${id})"/>
      <ellipse cx="0" cy="0" rx="${R}" ry="24" fill="${b.crumb}" stroke="${b.c}" stroke-width="5"/>`;
  }
  /* wobbly slab: top face + front side */
  function blob(rx, ry, w1, w2, ph) {
    const pts = [];
    for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2, m = 1 + w1 * Math.sin(a * 5 + ph) + w2 * Math.sin(a * 9 + ph * 2); pts.push([f1(Math.cos(a) * rx * m), f1(Math.sin(a) * ry * m)]); }
    return pts;
  }
  function slab(pts, t, top, side, extra = '') {
    const front = pts.slice(0, 37);
    const s = 'M' + front.map(p => p.join(',')).join('L') + 'L' + front.slice().reverse().map(([x, y]) => x + ',' + f1(y + t)).join('L') + 'Z';
    return `<path d="${s}" fill="${side}"/><path d="M${pts.map(p => p.join(',')).join('L')}Z" fill="${top}"/>${extra}`;
  }
  function egg(whites) {
    const pts = blob(142, 28, .035, .022, 1.2);
    const extra = whites ? `<path d="M-90,6 C-40,-14 30,14 96,-6" fill="none" stroke="#e8d6ae" stroke-width="3" opacity=".7"/>`
      : `<ellipse cx="-108" cy="7" rx="24" ry="7" fill="#fff4d4" opacity=".55"/><ellipse cx="116" cy="-3" rx="18" ry="5" fill="#fff4d4" opacity=".5"/><ellipse cx="40" cy="20" rx="22" ry="5" fill="#fff4d4" opacity=".45"/>
         <path d="M-80,-6 C-30,-24 40,6 100,-14" fill="none" stroke="#e39b14" stroke-width="3" opacity=".45"/><ellipse cx="-30" cy="-12" rx="40" ry="8" fill="#fff" opacity=".18"/>`;
    return slab(pts, 20, whites ? 'url(#white)' : 'url(#yolk)', whites ? '#e6d2a4' : '#e59b12', extra);
  }
  function cheese() {
    return `<g transform="scale(.92 .78)"><path d="M-156,-2 Q-150,-8 -142,-10 L-12,-44 Q-2,-46 8,-42 L150,-6 Q158,-2 150,4 L36,40 Q22,44 16,52 Q12,70 4,72 Q-4,70 -4,56 Q-6,44 -18,40 L-150,8 Q-160,4 -156,-2 Z" fill="url(#cheese)"/>
      <path d="M-150,8 L-18,40 Q-6,44 -4,56 Q-4,70 4,72 Q12,70 16,52 Q22,44 36,40 L150,4 L150,8 L38,45 Q26,48 20,60 Q14,80 4,80 Q-8,78 -9,62 Q-10,50 -20,46 L-150,12 Z" fill="#d97f12"/>
      <ellipse cx="-50" cy="-18" rx="44" ry="7" fill="#fff" opacity=".2"/></g>`;
  }
  function ham() {
    let s = '';
    [[-64, -4], [66, -5], [4, 5]].forEach(([cx, cy]) => {
      s += `<ellipse cx="${cx}" cy="${cy + 11}" rx="76" ry="16" fill="#a9473c"/><rect x="${cx - 76}" y="${cy}" width="152" height="11" fill="#a9473c"/>
        <ellipse cx="${cx}" cy="${cy}" rx="76" ry="16" fill="url(#ham)" stroke="#9c3a2e" stroke-width="3.5"/>
        <ellipse cx="${cx - 18}" cy="${cy - 4}" rx="22" ry="6" fill="#a6452f" opacity=".35"/><ellipse cx="${cx + 26}" cy="${cy + 6}" rx="14" ry="4" fill="#8f3a26" opacity=".35"/>
        <path d="M${cx + 40},${cy + 13} l4,-7 M${cx - 46},${cy + 12} l-3,-7" stroke="#6e2419" stroke-width="2.5" stroke-linecap="round"/>`;
    });
    return s;
  }
  function wave(y0, ph) { let d = ''; for (let x = -150; x <= 150; x += 10) d += (x === -150 ? 'M' : 'L') + x + ',' + f1(y0 + 6 * Math.sin(x / 17 + ph)); return d; }
  function bacon(turkey) {
    const meat = turkey ? '#b65a3e' : '#8e2f1c', fat = turkey ? '#ecc39c' : '#f3cfa6', dark = turkey ? '#7d3a26' : '#58180c';
    let s = '';
    [[-16, 0], [0, 1.7], [15, 3.1]].forEach(([y, ph]) => {
      const d = wave(y, ph);
      s += `<path d="${d}" transform="translate(0 5)" fill="none" stroke="${dark}" stroke-width="15" stroke-linecap="round"/>
        <path d="${d}" fill="none" stroke="${meat}" stroke-width="15" stroke-linecap="round"/>
        <path d="${d}" transform="translate(0 -2)" fill="none" stroke="${fat}" stroke-width="4" stroke-linecap="round" opacity=".9"/>
        <path d="${d}" transform="translate(0 4)" fill="none" stroke="${fat}" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>`;
    });
    return s;
  }
  function patty(top, side, speck) {
    const r = rng(42), pts = blob(126, 25, .012, .01, 0);
    let sp = '';
    for (let i = 0; i < 46; i++) { const a = r() * Math.PI * 2, m = Math.sqrt(r()) * .9; sp += `<ellipse cx="${f1(Math.cos(a) * 120 * m)}" cy="${f1(Math.sin(a) * 23 * m)}" rx="${f1(1.5 + r() * 2.5)}" ry="1.4" fill="${i % 3 ? speck : '#e3a46e'}" opacity=".75"/>`; }
    return slab(pts, 16, top, side, sp + '<ellipse cx="-34" cy="-10" rx="46" ry="8" fill="#fff" opacity=".1"/>');
  }
  function folded(top, side, rim, lines, pepper) {
    const pts = blob(146, 28, .06, .03, .4);
    let ex = `<path d="M${pts.map(p => p.join(',')).join('L')}Z" fill="none" stroke="${rim}" stroke-width="${pepper ? 4 : 2.5}"/>`;
    ex += `<path d="M-110,-8 C-60,-22 -20,8 30,-10 S100,0 120,-14" fill="none" stroke="${lines}" stroke-width="2.5" opacity=".8"/><path d="M-100,12 C-50,0 0,24 60,8 S110,14 128,4" fill="none" stroke="${lines}" stroke-width="2" opacity=".6"/>`;
    if (pepper) { const r = rng(9); for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2; ex += `<circle cx="${f1(Math.cos(a) * 140 * (.9 + r() * .1))}" cy="${f1(Math.sin(a) * 27 * (.9 + r() * .1))}" r="1.4" fill="#1a0d0a"/>`; } }
    return slab(pts, 12, top, side, ex);
  }
  function avocado() {
    let s = '';
    [-104, -52, 0, 52, 104].forEach((x, i) => {
      const a = (i - 2) * 8;
      s += `<g transform="translate(${x} ${i % 2 ? 4 : -4}) rotate(${a})"><path d="M-34,6 C-30,-16 30,-16 34,6 C22,-4 -22,-4 -34,6 Z" fill="#3f6b25"/><path d="M-31,4 C-26,-12 26,-12 31,4 C20,-4 -20,-4 -31,4 Z" fill="url(#avo)"/></g>`;
    });
    return s;
  }
  const MEAT_ART = {
    taylor: ham, bacon: () => bacon(false), sausage: () => patty('#9a5530', '#6b3318', '#5b2a12'),
    turkey: () => folded('#f0cfb3', '#d39f80', '#d9a487', '#d6a283'), tbacon: () => bacon(true), tsausage: () => patty('#b9784a', '#8a4f2b', '#7a3f1e'),
    pastrami: () => folded('#963a30', '#5a1c18', '#2b1410', '#7a2620', true), roastbeef: () => folded('#b2584d', '#6e2e27', '#6b3426', '#c97368')
  };
  const MEAT_H = { taylor: 14, bacon: 10, sausage: 16, turkey: 12, tbacon: 10, tsausage: 16, pastrami: 12, roastbeef: 12 };

  /* top-down bagel for tiles and the box */
  function ring(k, r = 20, seed = 1, hole = 'var(--hole)') {
    bagelGrads(k); const b = kind(k), id = gid(k), rr = rng(hash(k) + seed), h = r * .27;
    const scale = r / 40;
    let seeds = scatter(k, rr, q => { const a = q() * Math.PI * 2, d = h + 3 * scale + q() * (r - h - 5 * scale); return [Math.cos(a) * d, Math.sin(a) * d]; }, .5);
    const sw = b.swirl ? `<circle r="${f1(r * .62)}" fill="none" stroke="${b.swirl}" stroke-width="${f1(r * .16)}" stroke-dasharray="${f1(r * .9)} ${f1(r * .5)}" opacity=".55"/>` : '';
    return `<circle r="${r}" fill="url(#rg${id})"/>${sw}<circle r="${f1(r * .8)}" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="${f1(r * .12)}" stroke-dasharray="${f1(r * 1.2)} ${f1(r * 4)}" transform="rotate(200)"/>${seeds}<circle r="${f1(h + 1.5)}" fill="${b.d}" opacity=".55"/><circle r="${f1(h)}" style="fill:${hole}"/>`;
  }

  /* ================= builder ================= */
  const EGGS = [['two', 'Two eggs'], ['whites', 'Three whites'], ['none', 'No egg']];
  const MEATS = [['none', 'No meat'], ['taylor', 'Taylor ham'], ['bacon', 'Bacon'], ['sausage', 'Sausage'], ['turkey', 'Turkey'], ['tbacon', 'Turkey bacon'], ['tsausage', 'Turkey sausage'], ['pastrami', 'Pastrami'], ['roastbeef', 'Roast beef']];
  const EXTRAS = [['cheese', 'Cheese', [0.75, 0.78]], ['avocado', 'Avocado', [3.5, 3.65]]];
  const PORK = ['taylor', 'bacon', 'sausage'], TURKEY = ['turkey', 'tbacon', 'tsausage'], DELI = ['pastrami', 'roastbeef'];
  const SHOTS = {
    taylor: ['G8', 'Taylor ham, bacon, egg & cheese'],
    bacon: ['G18', 'Taylor ham, sausage, bacon & egg on sesame'],
    sausage: ['G19', 'Sausage, egg & cheese on a French toast bagel'],
    other: ['G18', 'Taylor ham, sausage, bacon & egg on sesame']
  };
  const label = (list, k) => (list.find(x => x[0] === k) || [k, k])[1];
  const low = s => (s.startsWith('Taylor') ? s : s.toLowerCase());

  function base() {
    const { egg, meat } = state;
    if (egg === 'two' && meat === 'none') return { line: 'Two eggs', p: [5.15, 5.36] };
    if (egg === 'whites' && meat === 'none') return { line: 'Three egg whites', p: [5.9, 6.23] };
    if (egg === 'two' && (PORK.includes(meat) || TURKEY.includes(meat))) return { line: 'Eggs & ' + low(label(MEATS, meat)), p: [7.5, 7.81] };
    if (egg === 'two' && DELI.includes(meat)) return { line: 'Eggs & ' + low(label(MEATS, meat)), p: [8, 8.33] };
    if (egg === 'none' && PORK.includes(meat)) return { line: label(MEATS, meat), p: [7.5, 7.81] };
    if (egg === 'none' && meat === 'none') return { none: 'Pick an egg or a meat.' };
    return { none: 'This combo is priced at the counter.' };
  }
  function name() {
    const { egg, meat, bagel } = state, parts = [];
    if (meat !== 'none') parts.push(label(MEATS, meat));
    if (egg === 'two') parts.push('egg'); else if (egg === 'whites') parts.push('egg whites');
    state.extras.forEach(x => parts.push(label(EXTRAS, x).toLowerCase()));
    if (!parts.length) return 'Just a ' + nice(bagel).toLowerCase() + ' bagel';
    const s = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' & ' + parts[parts.length - 1] : parts[0];
    return s.charAt(0).toUpperCase() + s.slice(1) + ' on ' + (NAMES[bagel] ? NAMES[bagel] : bagel);
  }

  /* tiles */
  const mini = (art, vb = '-160 -48 320 110') => `<svg viewBox="${vb}" aria-hidden="true">${art}</svg>`;
  const cBagel = $('#c-bagel'), cEgg = $('#c-egg'), cMeat = $('#c-meat'), cExtra = $('#c-extra');
  cBagel.innerHTML = BAGELS.map(k => `<button type="button" class="tile b" data-k="${esc(k)}" aria-pressed="false"><svg viewBox="-42 -42 84 84" aria-hidden="true">${ring(k, 40, 3)}</svg><span>${esc(nice(k))}</span></button>`).join('');
  cEgg.innerHTML = EGGS.map(([k, t]) => `<button type="button" class="tile w" data-k="${k}" aria-pressed="false">${k === 'none' ? '<i class="nil" aria-hidden="true"></i>' : mini(egg(k === 'whites'))}<span>${t}</span></button>`).join('');
  cMeat.innerHTML = MEATS.map(([k, t]) => `<button type="button" class="tile w" data-k="${k}" aria-pressed="false">${k === 'none' ? '<i class="nil" aria-hidden="true"></i>' : mini(MEAT_ART[k]())}<span>${t}</span></button>`).join('');
  cExtra.innerHTML = EXTRAS.map(([k, t]) => `<button type="button" class="tile w" data-k="${k}" aria-pressed="false">${mini(k === 'cheese' ? cheese() : avocado(), k === 'cheese' ? '-170 -56 340 140' : '-160 -48 320 110')}<span>${t} <small class="xp" data-x="${k}"></small></span></button>`).join('');
  function tileClick(el, key, multi) {
    el.addEventListener('click', e => {
      const b = e.target.closest('.tile'); if (!b) return;
      if (multi) { const s = state[key]; s.has(b.dataset.k) ? s.delete(b.dataset.k) : s.add(b.dataset.k); } else state[key] = b.dataset.k;
      render();
    });
  }
  tileClick(cBagel, 'bagel'); tileClick(cEgg, 'egg'); tileClick(cMeat, 'meat'); tileClick(cExtra, 'extras', true);

  /* the stack */
  const layersEl = $('#layers'), paperEl = $('#paper'), labelsEl = $('#labels');
  layersEl.textContent = ''; /* the pre-painted drawing (shows before this script runs) is replaced by the live one */
  paperEl.innerHTML = `<g transform="translate(14 0) scale(.9 1)"><path d="M-200,368 L-30,334 Q-20,332 -10,334 L196,352 Q204,354 198,360 L40,410 Q30,413 20,411 L-196,376 Q-206,372 -200,368 Z" fill="#efe5cf"/><path d="M-30,334 L40,410" stroke="#d9cbae" stroke-width="1.5" opacity=".7"/><path d="M-200,368 L198,360" stroke="#d9cbae" stroke-width="1.2" opacity=".5"/></g>`;
  const live = {};
  const GAP = 30, FLOOR = 330;
  function plan() {
    const L = [{ id: 'bottom', key: 'b:' + state.bagel, h: 40, art: () => bottom(state.bagel), lab: null }];
    if (state.meat !== 'none') L.push({ id: 'meat', key: 'm:' + state.meat, h: MEAT_H[state.meat], art: MEAT_ART[state.meat], lab: label(MEATS, state.meat) + (DELI.includes(state.meat) || TURKEY.includes(state.meat) ? '' : ', off the grill') });
    if (state.egg !== 'none') L.push({ id: 'egg', key: 'e:' + state.egg, h: 20, art: () => egg(state.egg === 'whites'), lab: state.egg === 'two' ? 'Two Grade A extra-large eggs' : 'Three egg whites' });
    if (state.extras.has('cheese')) L.push({ id: 'cheese', key: 'c', h: 4, art: cheese, lab: 'Cheese, melted on' });
    if (state.extras.has('avocado')) L.push({ id: 'avocado', key: 'a', h: 8, art: avocado, lab: 'Avocado' });
    L.push({ id: 'top', key: 't:' + state.bagel, h: 0, art: () => dome(state.bagel), lab: nice(state.bagel) + ' bagel, hand-rolled', dome: true });
    let y = FLOOR;
    L.forEach((l, i) => { if (i) y = l.dome ? y - GAP : y - GAP - l.h; l.y = y; });
    const domeTop = L[L.length - 1].y - 66;
    const off = Math.round(-(domeTop - 36) / 2);
    return { L, off };
  }
  const wide = matchMedia('(min-width: 640px)');
  const fitView = () => $('#stack').setAttribute('viewBox', wide.matches ? '-172 -20 420 440' : '-210 -20 420 440');
  fitView(); wide.addEventListener ? wide.addEventListener('change', fitView) : wide.addListener(fitView);
  let first = true;
  function drawStack() {
    const { L, off } = plan();
    paperEl.style.transform = `translateY(${off}px)`;
    const keep = new Set(L.map(l => l.id));
    Object.keys(live).forEach(id => {
      if (keep.has(id)) return;
      const g = live[id]; delete live[id];
      g.style.opacity = '0'; g.style.transform = `translateY(${parseFloat(g.dataset.y) - 90}px)`;
      setTimeout(() => g.remove(), reduce ? 0 : 450);
    });
    L.forEach((l, i) => {
      let g = live[l.id];
      const y = l.y + off;
      if (!g) {
        g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        g.setAttribute('class', 'ly'); g.dataset.id = l.id;
        g.innerHTML = `<g class="art">${l.art()}</g>`; g.dataset.key = l.key;
        g.style.transform = `translateY(${first || reduce ? y : y - 150}px)`; g.style.opacity = first || reduce ? '1' : '0';
        live[l.id] = g;
        requestAnimationFrame(() => requestAnimationFrame(() => { g.style.opacity = '1'; g.style.transform = `translateY(${y}px)`; }));
      } else if (g.dataset.key !== l.key) {
        g.dataset.key = l.key; g.innerHTML = `<g class="art pop">${l.art()}</g>`;
      }
      g.dataset.y = y; g.style.transform = g.style.opacity === '0' ? g.style.transform : `translateY(${y}px)`;
      layersEl.appendChild(g); /* keeps paint order bottom to top */
    });
    first = false;
    /* labels */
    labelsEl.innerHTML = L.filter(l => l.lab).map((l, i) => {
      const cy = (l.dome ? l.y - 30 : l.y + l.h / 2) + off;
      return `<li data-id="${l.id}" style="top:${((cy + 20) / 440 * 100).toFixed(2)}%">${esc(l.lab)}</li>`;
    }).join('');
    if (gl) gl.set({ bagel: state.bagel, egg: state.egg, meat: state.meat, cheese: state.extras.has('cheese'), avocado: state.extras.has('avocado') });
  }

  /* 3D sandwich: loads after the page, the drawing above stays as the fallback */
  let gl = null;
  function boot3d() {
    const host = $('.canvas'), stage = $('.stage');
    try { const c = document.createElement('canvas'); if (!(c.getContext('webgl2') || c.getContext('webgl'))) return; } catch (e) { return; }
    import('./hero3d.js?v=5').then(m => m.start(host, {
      reduce,
      shift: () => (wide.matches ? .09 : 0),
      fit: () => (innerWidth < 1000 ? { k: 1.02, add: .5, oy: 0 } : { k: 1.18, add: 1.4, oy: .07 }),
      onFirst: () => stage.classList.add('is3d'),
      onLabels: pts => {
        if (!stage.classList.contains('is3d')) return;
        /* place each label at its layer, then push apart any that would touch */
        const H = host.clientHeight || 1;
        const rows = pts.map(p => ({ p, li: labelsEl.querySelector(`li[data-id="${p.id}"]`) })).filter(r => r.li)
          .map(r => ({ ...r, y: r.p.y / 100 * H, h: r.li.offsetHeight })).sort((a, b) => a.y - b.y);
        for (let i = 1; i < rows.length; i++) { const a = rows[i - 1], b = rows[i], min = (a.h + b.h) / 2 + 6; if (b.y - a.y < min) b.y = a.y + min; }
        rows.forEach(r => { r.li.style.top = (r.y / H * 100).toFixed(2) + '%'; r.li.style.left = `calc(${r.p.x.toFixed(2)}% + 36px)`; });
      }
    })).then(api => {
      gl = api; drawStack();
      const warm = () => api.prefetch();
      'requestIdleCallback' in window ? requestIdleCallback(warm, { timeout: 4000 }) : setTimeout(warm, 2500);
    }).catch(() => stage.classList.remove('is3d'));
  }

  const img = $('#shot-img'), cap = $('#shot-cap'), tPrice = $('#t-price');
  let lastShot = 'G8', lastPrice = '';
  function render() {
    const mark = (el, on) => el.querySelectorAll('.tile').forEach(b => b.setAttribute('aria-pressed', on(b.dataset.k)));
    mark(cBagel, k => k === state.bagel); mark(cEgg, k => k === state.egg); mark(cMeat, k => k === state.meat); mark(cExtra, k => state.extras.has(k));
    $('#bagel-name').textContent = nice(state.bagel);
    document.querySelectorAll('.xp').forEach(s => { const x = EXTRAS.find(e => e[0] === s.dataset.x); s.textContent = '+' + money(P(x[2])); });
    document.querySelectorAll('.seg').forEach(b => b.setAttribute('aria-pressed', b.dataset.pay === state.pay));

    const b = base(), n = name();
    $('#t-name').textContent = n;
    const lines = [];
    if (b.p) { lines.push([b.line, P(b.p)]); EXTRAS.forEach(([k, t, p]) => { if (state.extras.has(k)) lines.push([t, P(p)]); }); }
    $('#t-lines').innerHTML = lines.map(([t, p]) => `<li><span>${esc(t)}</span><i></i><span>${money(p)}</span></li>`).join('');
    $('#t-pay').textContent = state.pay === 'cash' ? 'CASH' : 'CARD';
    let price;
    if (b.p) {
      const tot = i => b.p[i] + EXTRAS.reduce((a, [k, , p]) => a + (state.extras.has(k) ? p[i] : 0), 0);
      const i = state.pay === 'cash' ? 0 : 1;
      price = money(tot(i));
      $('#t-alt').textContent = (i ? 'Cash ' : 'Card ') + money(tot(1 - i));
    } else { price = '—'; $('#t-alt').textContent = b.none; }
    $('#cta-price').textContent = b.p ? price : '';
    $('#m-name').textContent = n; $('#m-price').textContent = price; $('#m-pay').textContent = b.p ? state.pay : 'at the counter';
    if (price !== lastPrice) { tPrice.textContent = price; tPrice.classList.remove('bump'); void tPrice.offsetWidth; tPrice.classList.add('bump'); lastPrice = price; }

    const [file, what] = SHOTS[state.meat] || SHOTS.other;
    if (file !== lastShot) {
      lastShot = file; img.classList.add('swap');
      const pre = new Image(); pre.src = `assets/img/${file}.webp`;
      pre.onload = () => { img.src = pre.src; img.alt = what; img.classList.remove('swap'); };
    }
    cap.textContent = 'Their photo: ' + what;
    drawStack(); renderMenu(); renderCat(); renderBox();
  }
  document.querySelectorAll('.seg').forEach(b => b.addEventListener('click', () => { state.pay = b.dataset.pay; render(); }));
  $('#t-time').textContent = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  /* ================= menu (their November 2026 menu; [name, cash, card, description]) ================= */
  const S3c = '2.70 · 2.95 · 3.25', S3k = '2.81 · 3.07 · 3.38';
  const MENU = [
    { t: 'Hot bagels', note: 'Hand-rolled, 100% natural. Plain, poppy, onion, sesame, garlic, salt, everything, super egg, egg, honey wheat, blueberry, multi-grain, pumpernickel, black Russian, cinnamon raisin, marble rye.', items: [
      ['Bagel', 1.75, 1.82], ["Baker's dozen (13)", 19, 19.79], ['Asiago bagel', 3, 3.12], ['French toast bagel', 3, 3.12], ['Flagel', 2.75, 2.86], ['Mini bagel', 1.25, 1.3]] },
    { t: 'Egg sandwiches', note: 'Two Grade A extra-large eggs. Cheese +$0.75 cash / $0.78 card. Avocado +$3.50 / $3.65.', items: [
      ['Eggs', 5.15, 5.36], ['Three egg whites', 5.9, 6.23], ['Eggs with Taylor ham, bacon or sausage', 7.5, 7.81], ['Taylor ham, bacon or sausage (no egg)', 7.5, 7.81],
      ['Eggs with turkey, turkey bacon or turkey sausage', 7.5, 7.81], ['Eggs with pastrami or roast beef', 8, 8.33]] },
    { t: 'Spreads', note: 'On any bagel.', items: [
      ['Butter', 3.2, 3.33], ['Jelly', 3.2, 3.33], ['Cream cheese', 3.85, 4.01], ['Peanut butter', 4, 4.16], ['Peanut butter & jelly', 4.9, 5.1],
      ['Scallion, vegetable, olive, walnut & raisin or strawberry cream cheese', 4.9, 5.1], ['Nova cream cheese', 5.25, 5.47],
      ['Plain tofu spread (vegan)', 3.85, 4.01], ['Vegetable, scallion, olive or jalapeño tofu (vegan)', 4.9, 5.1]] },
    { t: 'By the pound', note: 'Cream cheese and tofu spreads to take home.', items: [
      ['Plain cream cheese', 12, 12.48], ['Flavored cream cheese', 14, 14.56, 'Scallion, vegetable, olive, walnut & raisin, strawberry'], ['Nova cream cheese', 15, 15.63],
      ['Plain tofu', 12, 12.48], ['Flavored tofu', 14, 14.56, 'Vegetable, scallion, olive, jalapeño']] },
    { t: 'Bagel sandwiches', note: 'Cheese +$0.50 / $0.52. On a sub or flagel +$3.00 / $3.12.', items: [
      ['Egg salad', 7.75, 8.07], ['Grilled cheese', 8, 8.33], ['Salami (Genoa)', 9, 9.38], ['Chicken cutlet', 9, 9.38], ['Grilled chicken', 9, 9.38],
      ['Chicken salad', 9.5, 9.9], ['Tuna salad', 9.5, 9.9], ['Turkey breast', 9.5, 9.9], ['Ham', 9.5, 9.9], ['Tuna melt', 10, 10.42], ['BLT', 10, 10.42],
      ['Whitefish salad', 12, 13.02], ['Roast beef', 12, 12.5], ['Pastrami', 12, 12.5], ['Nova & cream cheese', 12.5, 13.02]] },
    { t: 'Paninis', note: 'With chips, a side salad or pickle spears.', items: [
      ['Italiano', 11, 11.46, 'Grilled chicken, roasted peppers, mozzarella & pesto'], ['The Classic', 13, 13.54, 'Ham, salami, capicola, bacon, provolone, lettuce, tomato, mayo, oil & vinegar'],
      ['Russian', 12, 12.5, 'Roast beef, muenster, onions, lettuce, tomato & Russian dressing'], ['Monte Cristo', 11, 11.46, 'Ham, smoked turkey, cheddar, Swiss, lettuce, tomato & honey mustard'],
      ['Delightful', 11, 11.46, 'Smoked turkey, Swiss, cole slaw & honey mustard']] },
    { t: 'Wraps', note: 'Add bacon +$3.25 / $3.38.', items: [
      ['Tuna wrap', 13, 13.54, 'Homemade tuna salad, crisp bacon, lettuce & tomato'], ['Turkey wrap', 13, 13.54, "Boar's Head turkey, American, bacon, lettuce & tomato"],
      ['Grilled chicken wrap', 12, 12.5, 'Lettuce, tomato & honey mustard'], ['The Veggie', 12, 12.5, 'Fresh mozzarella, sundried tomatoes, roasted peppers, balsamic'],
      ['BBQ chicken wrap', 12, 12.5], ['Buffalo chicken wrap', 12, 12.5], ['Chicken Caesar wrap', 12, 12.5]] },
    { t: 'Salads', items: [
      ['Salad over salad', 12.5, 13.02, 'Tuna, chicken or egg salad over crisp lettuce'], ['Grilled chicken over salad', 12.5, 13.02], ['Grilled chicken Caesar', 12.5, 13.02]] },
    { t: 'Charcoal grill', items: [
      ['8 oz hamburger', 10, 10.42], ['8 oz cheeseburger', 10.5, 10.94], ['Cheeseburger deluxe', 13.5, 14.06], ['Grilled chicken', 9, 9.38],
      ['Chicken Christine', 10, 10.42, 'Mozzarella, sundried tomatoes, roasted peppers & balsamic on a roll'], ['Chicken Margi', 10, 10.42, 'Mozzarella, lettuce, tomato & honey mustard on a roll'], ['French fries', 6, 6.25]] },
    { t: 'Drinks', note: 'Hot drinks come 12, 16 or 20 oz.', items: [
      ['Coffee or tea', S3c, S3k], ['Specialty coffee or tea', S3c, S3k], ['Hot chocolate', S3c, S3k], ['Cappuccino', S3c, S3k],
      ['Iced coffee 16 · 24 oz', '3.50 · 4.50', '3.65 · 4.69'], ['Nitro cold brew 16 oz', 5.25, 5.47], ['Soda or Snapple 20 oz', 3.25, 3.38], ['Gatorade', 3.25, 3.38], ['Vitamin Water', 3.75, 3.91]] },
    { t: 'Desserts', items: [
      ['Muffins', 3.75, 3.91], ['Crumb cake', 3.75, 3.91], ['Large cookies', 3.75, 3.91], ['Seasonal fruit, 16 oz', 5.99, 6.23], ['Yogurt granola parfait', 5.99, 6.23]] },
    { t: 'Weekend special', note: 'Flavored cream cheese +$1.00 / $1.04.', items: [
      ['¼ lb sliced lox, 6 bagels & ½ lb cream cheese', 31.25, 32.56]] }
  ];
  const fmt = v => (typeof v === 'number' ? money(v) : '$' + v);
  const groupsEl = $('#groups'), q = $('#q'), emptyEl = $('#empty'), tabsEl = $('#menu-tabs');
  let tab = 0;
  tabsEl.innerHTML = MENU.map((g, i) => `<button type="button" class="tab" data-i="${i}" aria-pressed="${i === 0}">${esc(g.t)}</button>`).join('');
  tabsEl.addEventListener('click', e => { const b = e.target.closest('.tab'); if (!b) return; tab = +b.dataset.i; tabsEl.querySelectorAll('.tab').forEach(c => c.setAttribute('aria-pressed', c === b)); renderMenu(); });
  function hl(text, term) {
    const t = esc(text); if (!term) return t;
    const i = text.toLowerCase().indexOf(term); if (i < 0) return t;
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + term.length)) + '</mark>' + esc(text.slice(i + term.length));
  }
  function renderMenu() {
    const term = q.value.trim().toLowerCase();
    let shown = 0;
    tabsEl.hidden = !!term;
    groupsEl.innerHTML = MENU.map((g, gi) => {
      if (!term && gi !== tab) return '';
      const gHit = term && g.t.toLowerCase().includes(term);
      const items = g.items.filter(([n, , , d]) => !term || gHit || n.toLowerCase().includes(term) || (d || '').toLowerCase().includes(term));
      if (!items.length) return '';
      shown += items.length;
      return `<article class="group"><h3>${hl(g.t, term)}</h3>${g.note ? `<p class="gnote">${esc(g.note)}</p>` : ''}<ul class="items">${items.map(([n, c, k, d]) => `<li><span class="n">${hl(n, term)}</span><i></i><span class="p">${fmt(state.pay === 'cash' ? c : k)}</span>${d ? `<span class="d">${hl(d, term)}</span>` : ''}</li>`).join('')}</ul></article>`;
    }).join('');
    emptyEl.hidden = shown > 0;
  }
  q.addEventListener('input', renderMenu);

  /* ================= catering (their catering menu) ================= */
  const CAT = [
    { t: 'Bagel platters', d: 'Per dozen.', rows: [['Plain cream cheese & butter', 50, 52], ['Homemade cream cheese', 60, 62.4], ['Lunch meats or salads', 120, 124.8], ['Lunch meats or salads on panini wrap', 140, 145.6]] },
    { t: 'Mini bagel platters', d: 'Per dozen. 2 dozen minimum on the first two.', rows: [['Plain cream cheese & butter', 40, 41.6], ['Homemade cream cheese', 45, 46.8], ['Lunch meats or salads', 70, 72.8]] },
    { t: 'Hot breakfast buffet', d: 'Scrambled eggs, bacon, home fries and bagels with cream cheese and butter. 20 people minimum.', rows: [['Per person', 15.5, 16.12]] },
    { t: '3 to 6 foot subs', d: "Create your own mix of Boar's Head meats.", rows: [['Per foot', 30, 31.2]] },
    { t: 'Sliced nova platter', d: 'Sliced nova, Bermuda onions, tomato, cream cheese and bagels.', rows: [['Per person', 12.99, 13.51]] },
    { t: 'Coffee', d: 'For the meeting table.', rows: [["Coffee Joe's", 24.99, 25.99], ['Coffee set-up, per person', 3, 3.12]] }
  ];
  function renderCat() {
    $('#cat-list').innerHTML = CAT.map((c, i) => `<div class="slip" data-reveal-done><p class="slip-no">No. ${String(i + 1).padStart(2, '0')}</p><h3>${esc(c.t)}</h3><p class="slip-d">${esc(c.d)}</p><ul>${c.rows.map(([n, a, b]) => `<li><span>${esc(n)}</span><i></i><b>${money(state.pay === 'cash' ? a : b)}</b></li>`).join('')}</ul></div>`).join('');
  }

  /* ================= baker's dozen ================= */
  const box = ['everything', 'everything', 'everything', 'sesame', 'sesame', 'plain', 'plain', 'poppy', 'egg', 'salt', 'cinnamon raisin', 'pumpernickel', 'onion'];
  const cDozen = $('#c-dozen'), boxEl = $('#box');
  cDozen.innerHTML = BAGELS.map(k => `<button type="button" class="kind" data-k="${esc(k)}"><svg viewBox="-42 -42 84 84" aria-hidden="true">${ring(k, 40, 5)}</svg><span>${esc(nice(k))}</span></button>`).join('');
  cDozen.addEventListener('click', e => { const b = e.target.closest('.kind'); if (!b) return; if (box.length >= 13) box.shift(); box.push(b.dataset.k); renderBox(true); });
  boxEl.addEventListener('click', e => { const s = e.target.closest('.slot.full'); if (!s) return; box.splice(+s.dataset.i, 1); renderBox(); });
  const fillBtn = $('#dz-fill');
  fillBtn.addEventListener('click', () => { if (box.length >= 13) box.length = 0; else while (box.length < 13) box.push('everything'); renderBox(); });
  const SPREADS = [['', 'No cream cheese', null], ['plain', 'Plain cream cheese, 1 lb', [12, 12.48]], ['flav', 'Flavored cream cheese, 1 lb', [14, 14.56]], ['nova', 'Nova cream cheese, 1 lb', [15, 15.63]], ['tofu', 'Plain tofu spread, 1 lb', [12, 12.48]], ['ftofu', 'Flavored tofu spread, 1 lb', [14, 14.56]]];
  const spreadSel = $('#dz-spread');
  spreadSel.addEventListener('change', () => renderBox());
  const ROWS = [4, 5, 4];
  function renderBox(added) {
    const v = spreadSel.value;
    spreadSel.innerHTML = SPREADS.map(([k, t, p]) => `<option value="${k}">${esc(t)}${p ? ' · ' + money(P(p)) : ''}</option>`).join('');
    spreadSel.value = v;
    let html = '', i = 0;
    ROWS.forEach(n => {
      html += '<div class="row">';
      for (let j = 0; j < n; j++, i++) {
        const k = box[i];
        html += k ? `<button type="button" class="slot full${added && i === box.length - 1 ? ' drop' : ''}" data-i="${i}" aria-label="Remove ${esc(nice(k))}" title="${esc(nice(k))}"><svg viewBox="-42 -42 84 84" aria-hidden="true"><circle r="40" cy="4" fill="#000" opacity=".18"/>${ring(k, 40, i + 9, '#9b7246')}</svg></button>`
          : '<span class="slot" aria-hidden="true"></span>';
      }
      html += '</div>';
    });
    boxEl.innerHTML = html;
    $('#box-count').textContent = box.length;
    const sp = SPREADS.find(s => s[0] === spreadSel.value);
    const add = sp && sp[2] ? P(sp[2]) : 0, dz = P([19, 19.79]);
    const counts = {}; box.forEach(b => counts[b] = (counts[b] || 0) + 1);
    const list = Object.entries(counts).map(([k, n]) => `${n} ${nice(k).toLowerCase()}`).join(', ');
    if (box.length === 13) $('#box-sum').textContent = `${list}. Baker's dozen ${money(dz)}${add ? ` + ${sp[1].toLowerCase()} ${money(add)} = ${money(dz + add)}` : ''} ${state.pay}.`;
    else $('#box-sum').textContent = box.length ? `${list}. ${13 - box.length} more to go; the 13th is on the house.` : 'Pick 13 bagels.';
    fillBtn.textContent = box.length >= 13 ? 'Empty the box' : 'Fill the rest with everything';
  }

  /* ================= hours (Google: 5 AM to 2:30 PM every day) ================= */
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const OPEN = 5 * 60, CLOSE = 14 * 60 + 30;
  $('#hours').innerHTML = `<tr class="every"><td>Every day</td><td>5:00 AM – 2:30 PM</td></tr>`;
  const mins = now.getHours() * 60 + now.getMinutes(), on = $('#open-now');
  if (mins >= OPEN && mins < CLOSE) { on.textContent = 'Open now · until 2:30 PM'; on.classList.add('open'); }
  else if (mins < OPEN) on.textContent = 'Opens at 5 AM today';
  else on.textContent = 'Closed now · opens 5 AM tomorrow';
  if (now < new Date(2026, 11, 3, 21, 0)) {
    $('#next-event').hidden = false;
    const days = Math.round((new Date(2026, 11, 3) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    $('#next-event .next-k').textContent = days <= 0 ? 'Tonight' : days === 1 ? 'Tomorrow night' : `In ${days} days`;
  }

  /* ================= catering request form (preview only) ================= */
  const ITEMS = ['Bagel platter', 'Mini bagel platter', 'Hot breakfast buffet', '3 to 6 foot sub', 'Sliced nova platter', 'Coffee set-up'];
  $('#f-items').innerHTML = ITEMS.map(t => `<label><input type="checkbox" value="${esc(t)}">${esc(t)}</label>`).join('');
  const pad = n => String(n).padStart(2, '0');
  $('#f-date').min = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const form = $('#form'), done = $('#done'), err = $('#f-err');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const nm = $('#f-name').value.trim(), ph = $('#f-phone').value.replace(/\D/g, '');
    if (!nm || ph.length < 10) { err.textContent = !nm ? 'Add your name so the shop knows who to call.' : 'Add a phone number with area code.'; err.hidden = false; (!nm ? $('#f-name') : $('#f-phone')).focus(); return; }
    err.hidden = true;
    const picks = [...form.querySelectorAll('#f-items input:checked')].map(i => i.value.toLowerCase());
    const ppl = $('#f-people').value, dt = $('#f-date').value;
    let when = '';
    if (dt) { const d = new Date(dt + 'T12:00'); when = ' on ' + d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); }
    $('#done-t').textContent = `Thanks, ${nm}. ${picks.length ? picks.join(', ').replace(/^./, c => c.toUpperCase()) : 'Catering'}${ppl ? ` for ${ppl} people` : ''}${when}, ${$('#f-how').value.toLowerCase().replace(' (ask the shop)', '')}.`;
    form.hidden = true; done.hidden = false; done.focus();
  });
  $('#again').addEventListener('click', () => { form.reset(); done.hidden = true; form.hidden = false; $('#f-name').focus(); });

  render();
  if (document.readyState === 'complete') boot3d(); else addEventListener('load', boot3d, { once: true });
  const pick =cBagel.querySelector('[aria-pressed="true"]');
  if (pick && cBagel.scrollWidth > cBagel.clientWidth) cBagel.scrollLeft = pick.offsetLeft - 24;

  /* ================= back to top button once the builder is behind you ================= */
  const totop = $('#totop'), hero = $('.hero');
  if ('IntersectionObserver' in window) {
    let heroVis = true;
    const upd = () => {
      totop.classList.toggle('on', !heroVis); totop.tabIndex = heroVis ? -1 : 0;
    };
    new IntersectionObserver(es => es.forEach(e => { heroVis = e.isIntersecting; upd(); })).observe(hero);
  }
  /* back to top: always the very top, whatever is sticky */
  document.querySelectorAll('a[href="#top"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    history.replaceState(null, '', location.pathname + location.search);
  }));
  /* the sticky sandwich on phones sits right under the header */
  const setBar = () => document.documentElement.style.setProperty('--barh', $('.bar').offsetHeight + 'px');
  setBar(); addEventListener('resize', setBar);

  /* ================= scroll reveal ================= */
  const els = [...document.querySelectorAll('[data-reveal]')];
  if (reduce || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('is-visible')); return; }
  const n = new Map();
  els.forEach(e => { const p = e.parentElement, i = n.get(p) || 0; e.style.setProperty('--d', Math.min(i, 5) * .08 + 's'); n.set(p, i + 1); });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); } }), { threshold: .01, rootMargin: '0px 0px -8% 0px' });
  els.forEach(e => io.observe(e));
  setTimeout(() => els.forEach(e => { if (e.getBoundingClientRect().top < innerHeight) e.classList.add('is-visible'); }), 1500);
})();
