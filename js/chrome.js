/* chrome.js: the top bar of the Network lab and the line icons (glyphs) used on cards and headers. */
(function (G) {
  'use strict';
  const P = {
    // network lab
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    route: '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M7 18h7a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h7"/>',
    window: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6.5 6.5h.01M9 6.5h.01"/>',
    key: '<circle cx="8" cy="14" r="4"/><path d="M11 11l8-8M16 6l2 2M14 8l2 2"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    arrows: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
    network: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M11 7l-5 10M13 7l5 10M7 19h10"/>',
    frame: '<path d="M7 5H4v14h3M17 5h3v14h-3"/><path d="M8 12h8M8 9h5M8 15h6"/>',
    wave: '<path d="M2 12c2-5 4-5 6 0s4 5 6 0 4-5 6 0 2 3 2 3"/>',
    // ui
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    play: '<path d="M7 5l12 7-12 7z"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'
  };
  const NS = 'http://www.w3.org/2000/svg';
  function svg(name) {
    const el = document.createElementNS(NS, 'svg');
    el.setAttribute('viewBox', '0 0 24 24');
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = P[name] || P.chip;
    return el;
  }
  function glyph(name, cc, cls) {
    const s = document.createElement('span');
    s.className = 'glyph' + (cls ? ' ' + cls : '');
    if (cc) s.style.setProperty('--cc', cc);
    s.appendChild(svg(name));
    return s;
  }

  // the other labs, linked from the footer of every page
  const OTHERS = [
    ['OS & Machine Lab', 'https://asaphuclouvain.github.io/os-architecture-simulator/'],
    ['System Design Flows', 'https://asaphuclouvain.github.io/system-design-flows/']
  ];
  // top bar: the logo, three destinations (they become icon tabs on phones) and the theme switch.
  // app.js marks the current destination by calling LAB.mark(key).
  const NAV = [
    ['home', '#/', 'Overview', 'grid'],
    ['path', '#/f-network', 'Fundamentals', 'book'],
    ['journey', '#/journey', 'Packet journey', 'route']
  ];
  function topbar() {
    const bar = document.createElement('header');
    bar.className = 'topbar';
    const inner = document.createElement('div');
    inner.className = 'topbar-in';
    const brand = document.createElement('a');
    brand.className = 'brand';
    brand.href = '#/';
    brand.innerHTML = '<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span><span class="brand-txt">Network <b>Deep-Dive</b></span>';
    const nav = document.createElement('nav');
    nav.className = 'topnav';
    nav.setAttribute('aria-label', 'Site');
    NAV.forEach(([key, href, label, ic]) => {
      const a = document.createElement('a');
      a.href = href; a.dataset.key = key;
      a.append(svg(ic));
      const t = document.createElement('span'); t.textContent = label;
      a.append(t);
      nav.append(a);
    });
    const theme = document.createElement('button');
    theme.type = 'button';
    theme.className = 'iconbtn';
    theme.setAttribute('aria-label', 'Switch light or dark theme');
    theme.dataset.help = 'Switch between the light and the dark theme';
    const moon = svg('moon'), sun = svg('sun');
    moon.classList.add('i-moon'); sun.classList.add('i-sun');
    theme.append(moon, sun);
    theme.addEventListener('click', () => G.LabTheme && G.LabTheme.toggle());
    inner.append(brand, nav, theme);
    bar.append(inner);
    document.body.insertBefore(bar, document.body.firstChild);
  }
  function mark(key) {
    document.querySelectorAll('.topnav a').forEach(a => {
      const on = a.dataset.key === key;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  if (document.body) topbar(); else document.addEventListener('DOMContentLoaded', topbar);
  G.LAB = { svg, glyph, mark, OTHERS };
})(window);
