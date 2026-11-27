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

  function tower() {
    const t = h('div', { class: 'tower' });
    for (let n = 7; n >= 1; n--) {
      const L = NET.L(n);
      const cnt = NET.sims.filter(s => s.cat === 'l' + n).length;
      t.appendChild(h('a', { class: 'tlayer', href: '#sec-l' + n, style: { borderLeftColor: L.color }, 'data-help': 'Jump to the ' + L.name + ' layer simulations',
        onclick: e => { e.preventDefault(); document.getElementById('sec-l' + n).scrollIntoView({ behavior: 'smooth' }); } },
        h('b', { style: { color: L.color } }, n), h('span', null, L.name), h('small', null, L.pdu), h('em', null, cnt + ' sim' + (cnt > 1 ? 's' : ''))));
    }
    return t;
  }

  function board() {
    clear(app);
    const q = h('input', { class: 'search', placeholder: 'Search simulations… (e.g. CRC, TCP, DNS, Wi-Fi)', oninput: () => filter(q.value) });
    app.append(h('header', { class: 'hero net' },
      h('div', { class: 'herotxt' },
        h('h1', null, 'Network Deep-Dive Lab'),
        h('p', null, 'Interactive simulations of computer networks, organised layer by layer like the OSI model. Begin with the fundamentals path, follow one web request from your phone to a server, then dive into each layer. Any underlined term opens a short definition with a link to the lesson that explains it. Every button explains itself when you hover or focus it.'),
        h('div', { class: 'ctas' }, h('a', { class: 'cta', href: '#/f-network' }, '📘 New to networks? Start with the fundamentals'), h('a', { class: 'cta alt', href: '#/journey' }, '▶ Jump to the packet journey')),
        h('div', { style: { marginTop: '12px' } }, q)),
      tower()));
    const cards = [];
    CATS.forEach(([id, n, name, sub]) => {
      const list = NET.sims.filter(s => s.cat === id);
      if (id === 'found') list.sort((a, b) => NET.PATH.indexOf(a.id) - NET.PATH.indexOf(b.id));
      if (!list.length) return;
      const col = n ? NET.L(n).color : '#4f8cff';
      const grid = h('div', { class: 'grid' });
      list.forEach(s => {
        const c = h('a', { class: 'card' + (s.featured ? ' featured' : ''), href: '#/' + s.id, style: { '--lc': col } },
          h('div', { class: 'icon' }, s.icon || '◆'), h('div', null, h('h3', null, s.title), h('p', null, s.desc)));
        c.dataset.k = (s.title + ' ' + s.desc + ' ' + (s.tags || '')).toLowerCase();
        cards.push(c); grid.appendChild(c);
      });
      app.append(h('section', { class: 'cat', id: 'sec-' + id, style: { '--lc': col } }, h('h2', null, h('i', { class: 'lbar' }), name, h('small', null, ' — ' + sub)), grid));
    });
    app.append(h('footer', { class: 'foot' }, 'Concepts follow the classic structure of a computer-networks course (physical layer up to the application layer). All explanations and simulations are original. Addresses use the documentation ranges 192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24.'));
    function filter(t) {
      t = t.toLowerCase();
      cards.forEach(c => c.style.display = c.dataset.k.includes(t) ? '' : 'none');
      document.querySelectorAll('section.cat').forEach(sec => sec.style.display = [...sec.querySelectorAll('.card')].some(c => c.style.display !== 'none') ? '' : 'none');
    }
  }

  function open(id) {
    const sim = NET.sims.find(s => s.id === id);
    if (!sim) return board();
    clear(app);
    const host = h('div', { class: 'simhost' });
    const n = /^l(\d)$/.test(sim.cat) ? +sim.cat[1] : 0;
    app.append(h('div', { class: 'simhead' },
      h('a', { class: 'back', href: '#/', title: 'Back to the board of simulations', 'data-help': 'Back to the board' }, '← Board'),
      h('span', { class: 'icon' }, sim.icon || ''), h('h2', null, sim.title), n ? NET.chip(n) : NET.h('span', { class: 'lchip' }, sim.cat === 'found' ? 'Fundamentals' : 'All layers'), h('p', null, sim.desc)), NET.learnBar(sim) || '', host);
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
