/* app.js — dashboard organised by OSI layer + hash routing */
(function () {
  'use strict';
  const { h, clear } = NET;
  const CATS = [
    ['found', 0, 'Start here · The fundamentals', 'The basics everything else builds on, in order: packets, layers, addresses, switches and routers, your home router, IP addresses, DNS, the Internet from home to world, how headers change hop by hop, peer-to-peer'],
    ['overview', 0, 'The big picture', 'Follow one request across the whole Internet and watch the layers work together'],
    ['l7', 7, 'Layer 7 · Application', 'What programs say to each other: DNS, HTTP, e-mail'],
    ['l6', 6, 'Layer 6 · Presentation', 'How data is represented, compressed and encrypted'],
    ['l5', 5, 'Layer 5 · Session', 'Dialogues, checkpoints, and keeping a conversation alive'],
    ['l4', 4, 'Layer 4 · Transport', 'From host-to-host to process-to-process: ports, TCP, UDP'],
    ['l3', 3, 'Layer 3 · Network', 'Addressing and routing packets across many networks'],
    ['l2', 2, 'Layer 2 · Data link', 'Frames, errors, and sharing one medium between many stations'],
    ['l1', 1, 'Layer 1 · Physical', 'Turning bits into voltages, light and radio waves']
  ];
  let current = null;
  const app = document.getElementById('app');

  const LGLYPH = { 7: 'window', 6: 'key', 5: 'link', 4: 'arrows', 3: 'network', 2: 'frame', 1: 'wave' };
  const icon = name => LAB.svg(name);
  function catLook(id, n) {
    if (n) return [LGLYPH[n], NET.L(n).color];
    return id === 'found' ? ['compass', 'var(--k-teal)'] : ['route', 'var(--acc)'];
  }

  function tower() {
    const t = h('div', { class: 'tower' }, h('div', { class: 'tower-h' }, 'The OSI stack · jump to a layer'));
    for (let n = 7; n >= 1; n--) {
      const L = NET.L(n);
      const cnt = NET.sims.filter(s => s.cat === 'l' + n).length;
      t.appendChild(h('a', { class: 'tlayer', href: '#sec-l' + n, style: { '--lc': L.color }, 'data-help': 'Jump to the ' + L.name + ' layer simulations',
        onclick: e => { e.preventDefault(); document.getElementById('sec-l' + n).scrollIntoView({ behavior: 'smooth' }); } },
        h('b', { style: { color: L.color } }, n), h('span', null, L.name), h('small', null, L.pdu), h('em', null, cnt + ' sim' + (cnt > 1 ? 's' : ''))));
    }
    return t;
  }

  function board() {
    clear(app);
    document.title = 'Network Deep-Dive Lab';
    const q = h('input', { class: 'search', type: 'search', placeholder: 'Search simulations… (e.g. CRC, TCP, DNS, Wi-Fi)', 'aria-label': 'Search simulations', oninput: () => filter(q.value) });
    const c1 = h('a', { class: 'cta', href: '#/f-network' }); c1.append(icon('book'), 'New to networks? Start with the fundamentals');
    const c2 = h('a', { class: 'cta alt', href: '#/journey' }); c2.append(icon('play'), 'Jump to the packet journey');
    app.append(h('header', { class: 'hero split' },
      h('div', { class: 'herotxt' },
        h('div', { class: 'eyebrow' }, 'Interactive lab · layer by layer'),
        h('h1', null, 'Follow a packet ', h('em', null, 'all the way'), ' down the stack and back.'),
        h('p', null, NET.sims.length + ' simulations of computer networks, organised like the OSI model. Begin with the fundamentals path, follow one web request from your phone to a server, then dive into each layer. Underlined terms open a short definition; every button explains itself when you hover or focus it.'),
        h('div', { class: 'ctas' }, c1, c2)),
      tower()));
    const sb = h('label', { class: 'searchbox' }); sb.append(icon('search'), q);
    const present = CATS.filter(([id]) => NET.sims.some(s => s.cat === id));
    app.append(h('div', { class: 'tools' }, sb,
      h('nav', { class: 'jump', 'aria-label': 'Sections' }, present.map(([id, n, name]) => h('a', { href: '#sec-' + id, style: { '--cc': catLook(id, n)[1] },
        onclick: e => { e.preventDefault(); document.getElementById('sec-' + id).scrollIntoView({ behavior: 'smooth' }); } }, h('i'), n ? 'L' + n + ' ' + NET.L(n).name : (id === 'found' ? 'Fundamentals' : 'Big picture'))))));
    const cards = [];
    present.forEach(([id, n, name, sub]) => {
      const list = NET.sims.filter(s => s.cat === id);
      if (id === 'found') list.sort((a, b) => NET.PATH.indexOf(a.id) - NET.PATH.indexOf(b.id));
      const [ic, col] = catLook(id, n);
      const grid = h('div', { class: 'grid' });
      list.forEach((s, i) => {
        const go = h('span', { class: 'go' }, id === 'found' ? 'Lesson ' + (i + 1) : 'Open'); go.append(icon('arrow'));
        const c = h('a', { class: 'card' + (s.featured ? ' featured' : ''), href: '#/' + s.id, style: { '--cc': col, '--lc': col } },
          h('div', { class: 'thumb' }, LAB.glyph(ic), s.featured ? h('span', { class: 'badge' }, 'Featured') : null, h('span', { class: 'num' }, n ? 'L' + n + ' · ' + NET.L(n).pdu : (id === 'found' ? String(i + 1).padStart(2, '0') : 'L1–L7'))),
          h('div', { class: 'card-b' }, h('h3', null, s.title), h('p', null, s.desc), go));
        c.dataset.k = (s.title + ' ' + s.desc + ' ' + (s.tags || '')).toLowerCase();
        cards.push(c); grid.appendChild(c);
      });
      app.append(h('section', { class: 'cat', id: 'sec-' + id, style: { '--lc': col } },
        h('div', { class: 'cat-head' }, LAB.glyph(ic, col), h('div', null, h('h2', null, name), h('span', { class: 'cat-sub' }, sub)),
          h('span', { class: 'cat-count' }, list.length + (list.length > 1 ? ' simulations' : ' simulation'))), grid));
    });
    const none = h('p', { class: 'noresults' }, 'No simulation matches that search.');
    app.append(none, h('footer', { class: 'foot' }, 'Concepts follow the classic structure of a computer-networks course (physical layer up to the application layer), with sources on every simulation. All explanations and simulations are original. Addresses use the documentation ranges 192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24.'));
    function filter(t) {
      t = t.toLowerCase();
      cards.forEach(c => c.style.display = c.dataset.k.includes(t) ? '' : 'none');
      let any = false;
      document.querySelectorAll('section.cat').forEach(sec => { const v = [...sec.querySelectorAll('.card')].some(c => c.style.display !== 'none'); sec.style.display = v ? '' : 'none'; any = any || v; });
      none.style.display = any ? 'none' : 'block';
    }
  }

  function open(id) {
    const sim = NET.sims.find(s => s.id === id);
    if (!sim) return board();
    clear(app);
    document.title = sim.title + ' · Network Deep-Dive Lab';
    const host = h('div', { class: 'simhost' });
    const n = /^l(\d)$/.test(sim.cat) ? +sim.cat[1] : 0;
    const cat = CATS.find(c => c[0] === sim.cat);
    const [ic, col] = catLook(sim.cat, n);
    const back = h('a', { class: 'back', href: '#/', title: 'Back to the board of simulations', 'data-help': 'Back to the board' }); back.append(icon('back'), 'All simulations');
    app.append(h('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' }, h('a', { href: '#/' }, 'Simulations'), h('span', null, '/'), h('span', null, cat ? cat[2].split(' · ')[0] : sim.cat)),
      h('div', { class: 'simhead' }, LAB.glyph(ic, col),
        h('div', { class: 'ttl' }, h('h2', null, sim.title), n ? NET.chip(n) : NET.h('span', { class: 'lchip' }, sim.cat === 'found' ? 'Fundamentals' : 'All layers'), h('p', null, sim.desc)), back),
      NET.learnBar(sim) || '', host);
    try { current = sim.mount(host) || null; }
    catch (e) { host.append(h('pre', { class: 'err' }, 'Error: ' + e.message + '\n' + e.stack)); console.error(e); }
    window.scrollTo(0, 0);
  }

  function route() {
    if (current && current.destroy) current.destroy();
    current = null;
    const m = location.hash.match(/^#\/(.+)$/);
    m ? open(m[1]) : (location.hash.startsWith('#sec-') ? null : board());
  }
  window.addEventListener('hashchange', route);
  route();
})();
