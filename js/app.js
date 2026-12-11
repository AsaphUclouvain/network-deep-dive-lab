/* app.js: the overview (organised by OSI layer, with a sticky layer index) and hash routing */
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

  const jumpTo = id => e => { e.preventDefault(); const el = document.getElementById('sec-' + id); if (el) el.scrollIntoView({ behavior: 'smooth' }); };
  const count = n => n + (n > 1 ? ' simulations' : ' simulation');
  const sectionLabel = (id, n) => n ? NET.L(n).name : (id === 'found' ? 'Fundamentals' : 'Big picture');

  // hero picture: one frame on the wire, cut into the headers each layer adds (each header jumps to its layer)
  function frame() {
    const parts = [[2, 'Ethernet', 'dst · src · type'], [3, 'IPv4', '203.0.113.7'], [4, 'TCP', ':443 · seq'], [7, 'HTTP', 'GET /index.html'], [2, 'FCS', 'CRC-32']];
    const wire = h('div', { class: 'frame', role: 'list', 'aria-label': 'One frame and the header each layer adds' });
    parts.forEach(([n, name, val], i) => {
      const L = NET.L(n);
      wire.append(h('a', { class: 'seg' + (n === 7 ? ' payload' : '') + (i === 4 ? ' tail' : ''), role: 'listitem', href: '#sec-l' + n, style: { '--lc': L.color },
        'data-help': 'Jump to the ' + L.name + ' layer', onclick: jumpTo('l' + n) },
        h('small', null, 'L' + n), h('b', null, name), h('span', null, val)));
    });
    const caption = h('p', { class: 'frame-cap' }, 'One frame on the wire. Each layer wraps the data in its own header: tap one to open its layer.');
    return h('figure', { class: 'hero-fig' }, h('div', { class: 'signal', 'aria-hidden': 'true' }), wire, caption);
  }

  // the OSI ladder: a sticky index on wide screens, a row of chips on narrow ones; it lights up the section in view
  function ladder(present) {
    const nav = h('nav', { class: 'ladder', 'aria-label': 'Sections' }, h('span', { class: 'ladder-h' }, 'Sections'));
    present.forEach(([id, n]) => {
      const col = catLook(id, n)[1];
      const cnt = NET.sims.filter(s => s.cat === id).length;
      nav.append(h('a', { href: '#sec-' + id, 'data-sec': id, style: { '--lc': col }, onclick: jumpTo(id) },
        h('b', null, n ? 'L' + n : (id === 'found' ? '01' : '∞')), h('span', null, sectionLabel(id, n)), h('em', null, String(cnt))));
    });
    return nav;
  }
  let spy = null;
  function watch(nav) {
    if (spy) spy.disconnect();
    if (!('IntersectionObserver' in window)) return;
    const links = new Map([...nav.querySelectorAll('a')].map(a => [a.dataset.sec, a]));
    spy = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        links.forEach(a => a.classList.remove('on'));
        const a = links.get(en.target.id.slice(4));
        if (!a) return;
        a.classList.add('on');
        // on narrow screens the index is a horizontal strip: scroll the strip itself, never the page
        if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2;
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    document.querySelectorAll('section.cat').forEach(s => spy.observe(s));
  }

  function lessonRow(s, i, total) {
    const r = h('a', { class: 'stop', href: '#/' + s.id },
      h('span', { class: 'stop-n' }, String(i + 1).padStart(2, '0')),
      h('span', { class: 'stop-t' }, h('b', null, s.title), h('span', null, s.desc)));
    if (i === total - 1) r.classList.add('last');
    return r;
  }
  function card(s, n, col, ic) {
    const go = h('span', { class: 'go' }, 'Open'); go.append(icon('arrow'));
    return h('a', { class: 'card' + (s.featured ? ' featured' : ''), href: '#/' + s.id, style: { '--lc': col } },
      h('div', { class: 'card-top' }, LAB.glyph(ic, col, 'sm'), h('span', { class: 'pdu' }, n ? NET.L(n).pdu : 'L1 – L7'), s.featured ? h('span', { class: 'badge' }, 'Featured') : null),
      h('h3', null, s.title), h('p', null, s.desc), go);
  }

  function board() {
    clear(app);
    LAB.mark('home');
    document.title = 'Network Deep-Dive Lab';
    const q = h('input', { class: 'search', type: 'search', placeholder: 'Search: CRC, TCP, DNS, Wi-Fi…', 'aria-label': 'Search simulations', oninput: () => filter(q.value) });
    const c1 = h('a', { class: 'cta', href: '#/' + NET.PATH[0] }); c1.append('Start the fundamentals'); c1.append(icon('arrow'));
    const c2 = h('a', { class: 'cta alt', href: '#/journey' }); c2.append(icon('play'), 'Watch a packet travel');
    const present = CATS.filter(([id]) => NET.sims.some(s => s.cat === id));
    const lessons = NET.sims.filter(s => s.cat === 'found').length;
    app.append(h('header', { class: 'hero' },
      h('div', { class: 'hero-txt' },
        h('p', { class: 'eyebrow' }, h('span', { class: 'live' }), 'Interactive · ' + NET.sims.length + ' simulations · 7 layers'),
        h('h1', null, 'Follow a packet ', h('span', { class: 'grad' }, 'down the stack'), ' and back up again.'),
        h('p', { class: 'lede' }, 'Computer networks, one layer at a time. Start with ' + lessons + ' short lessons, follow a web request from your phone to a server, then open any layer to see it work. Underlined terms open a definition; every button explains itself.'),
        h('div', { class: 'ctas' }, c1, c2)),
      frame()));
    const sb = h('label', { class: 'searchbox' }); sb.append(icon('search'), q);
    const nav = ladder(present);
    const main = h('div', { class: 'board-main' }, h('div', { class: 'tools' }, sb));
    const items = [];
    present.forEach(([id, n, name, sub]) => {
      const list = NET.sims.filter(s => s.cat === id);
      if (id === 'found') list.sort((a, b) => NET.PATH.indexOf(a.id) - NET.PATH.indexOf(b.id));
      const [ic, col] = catLook(id, n);
      const body = id === 'found' ? h('ol', { class: 'route' }) : h('div', { class: 'grid' + (id === 'overview' ? ' wide' : '') });
      list.forEach((s, i) => {
        const el = id === 'found' ? lessonRow(s, i, list.length) : card(s, n, col, ic);
        el.dataset.k = (s.title + ' ' + s.desc + ' ' + (s.tags || '')).toLowerCase();
        items.push(el);
        body.append(id === 'found' ? h('li', null, el) : el);
      });
      const title = name.includes(' · ') ? name.split(' · ')[1] : name;
      main.append(h('section', { class: 'cat cat-' + id, id: 'sec-' + id, style: { '--lc': col } },
        h('div', { class: 'cat-head' },
          h('span', { class: 'cat-n' }, n ? 'L' + n : LAB.glyph(ic, col)),
          h('div', { class: 'cat-ttl' }, h('small', null, n ? 'Layer ' + n + ' · ' + NET.L(n).pdu : (id === 'found' ? 'Start here · ' + list.length + ' lessons, in order' : 'All layers together')), h('h2', null, title), h('p', null, sub)),
          h('span', { class: 'cat-count' }, count(list.length))), body));
    });
    const none = h('p', { class: 'noresults' }, 'No simulation matches that search.');
    main.append(none);
    app.append(h('div', { class: 'board' }, nav, main), footer());
    watch(nav);
    function filter(t) {
      t = t.toLowerCase().trim();
      items.forEach(c => { const v = c.dataset.k.includes(t); (c.parentNode.tagName === 'LI' ? c.parentNode : c).style.display = v ? '' : 'none'; });
      let any = false;
      main.querySelectorAll('section.cat').forEach(sec => {
        const v = [...sec.querySelectorAll('[data-k]')].some(c => (c.parentNode.tagName === 'LI' ? c.parentNode : c).style.display !== 'none');
        sec.style.display = v ? '' : 'none';
        const a = nav.querySelector('[data-sec="' + sec.id.slice(4) + '"]'); if (a) a.style.display = v ? '' : 'none';
        any = any || v;
      });
      none.style.display = any ? 'none' : 'block';
    }
  }
  function footer() {
    const others = h('span', { class: 'others' }, 'Other labs: ', LAB.OTHERS.map(([n, u], i) => [i ? ' · ' : '', h('a', { href: u }, n)]));
    return h('footer', { class: 'foot' }, h('p', null, 'Concepts follow the classic structure of a computer-networks course (physical layer up to the application layer), with sources on every simulation. All explanations and simulations are original. Addresses use the documentation ranges 192.0.2.0/24, 198.51.100.0/24 and 203.0.113.0/24.'), others);
  }

  function open(id) {
    const sim = NET.sims.find(s => s.id === id);
    if (!sim) return board();
    if (spy) { spy.disconnect(); spy = null; }
    clear(app);
    LAB.mark(sim.id === 'journey' ? 'journey' : sim.cat === 'found' ? 'path' : null);
    document.title = sim.title + ' · Network Deep-Dive Lab';
    const host = h('div', { class: 'simhost' });
    const n = /^l(\d)$/.test(sim.cat) ? +sim.cat[1] : 0;
    const cat = CATS.find(c => c[0] === sim.cat);
    const [ic, col] = catLook(sim.cat, n);
    const back = h('a', { class: 'back', href: '#/', 'data-help': 'Back to the overview' }); back.append(icon('back'), 'Overview');
    const where = h('a', { href: '#sec-' + sim.cat, onclick: e => { e.preventDefault(); location.hash = '#/'; setTimeout(() => { const el = document.getElementById('sec-' + sim.cat); if (el) el.scrollIntoView(); }, 30); } },
      cat ? cat[2].split(' · ')[0] : sim.cat);
    app.append(h('header', { class: 'simhead', style: { '--lc': col } },
      h('nav', { class: 'crumbs', 'aria-label': 'Breadcrumb' }, back, h('span', { class: 'sep' }, '/'), where),
      h('div', { class: 'simhead-row' }, h('span', { class: 'cat-n' }, n ? 'L' + n : LAB.glyph(ic, col)),
        h('div', { class: 'ttl' }, h('h2', null, sim.title), h('p', null, sim.desc)))),
      NET.learnBar(sim) || '', host);
    try { current = sim.mount(host) || null; }
    catch (e) { host.append(h('pre', { class: 'err' }, 'Error: ' + e.message + '\n' + e.stack)); console.error(e); }
    app.append(footer());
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
