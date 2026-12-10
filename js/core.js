/* core.js — shared helpers, registry, step player. Plain globals so the app runs from file:// */
(function (G) {
  'use strict';
  const NET = G.NET = G.NET || {};
  NET.sims = [];
  NET.register = function (sim) { NET.sims.push(sim); };

  // ---------- DOM builders ----------
  function apply(el, attrs) {
    if (!attrs) return el;
    for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.setAttribute('class', v);
      else if (k === 'style' && typeof v === 'object') { for (const sk in v) { if (sk.startsWith('--')) el.style.setProperty(sk, v[sk]); else el.style[sk] = v[sk]; } }
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    return el;
  }
  function add(el, kids) {
    for (const c of kids.flat(Infinity)) {
      if (c == null || c === false) continue;
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }
  NET.h = function (tag, attrs, ...kids) { return add(apply(document.createElement(tag), attrs), kids); };
  const NS = 'http://www.w3.org/2000/svg';
  NET.s = function (tag, attrs, ...kids) { return add(apply(document.createElementNS(NS, tag), attrs), kids); };
  NET.clear = function (el) { while (el.firstChild) el.removeChild(el.firstChild); return el; };

  // ---------- number formatting ----------
  NET.hex = (v, d = 2) => (v >>> 0).toString(16).toUpperCase().padStart(d, '0');
  NET.bin = (v, d = 8) => (v >>> 0).toString(2).padStart(d, '0').slice(-d);
  NET.chr = (v) => (v >= 32 && v < 127) ? String.fromCharCode(v) : (v === 10 ? '\\n' : '·');
  NET.rand = function (seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  NET.palette = ['#4f8cff', '#ff7a59', '#38c793', '#c77dff', '#ffc145', '#ff5d8f', '#2ec4b6', '#a3a847', '#e76f51', '#8ecae6', '#90be6d', '#f28482'];

  // ---------- UI pieces ----------
  NET.btn = function (label, help, onclick, cls) {
    return NET.h('button', { class: 'btn ' + (cls || ''), title: help, 'data-help': help, onclick }, label);
  };
  NET.field = function (label, input, help) {
    return NET.h('label', { class: 'field', title: help || '', 'data-help': help || null }, NET.h('span', null, label), input);
  };
  NET.input = function (value, attrs) { return NET.h('input', Object.assign({ value: String(value) }, attrs || {})); };
  NET.select = function (options, value, onchange) {
    const sel = NET.h('select', { onchange });
    options.forEach(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; const op = NET.h('option', { value: v }, t); if (v === value) op.selected = true; sel.appendChild(op); });
    return sel;
  };
  // Help bar: hovering any button with data-help shows what it does
  NET.helpBar = function (root) {
    const bar = NET.h('div', { class: 'helpbar' }, 'Hover or focus any button to see what it does.');
    root.addEventListener('mouseover', e => { const b = e.target.closest('[data-help]'); if (b) bar.textContent = b.getAttribute('data-help'); });
    root.addEventListener('focusin', e => { const b = e.target.closest('[data-help]'); if (b) bar.textContent = b.getAttribute('data-help'); });
    return bar;
  };
  // Standard sim layout
  NET.layout = function (el, sim) {
    NET.clear(el);
    const controls = NET.h('div', { class: 'controls' });
    const stage = NET.h('div', { class: 'stage' });
    const side = NET.h('div', { class: 'side' });
    const explain = NET.h('div', { class: 'explain' });
    const theory = NET.h('details', { class: 'theory' }, NET.h('summary', null, 'How it works (theory)'), NET.h('div', { html: sim.theory || '' }));
    side.append(explain, theory);
    const src = NET.sourcesBlock && NET.sourcesBlock(sim.id);
    if (src) side.append(src);
    const body = NET.h('div', { class: 'simbody' }, stage, side);
    el.append(controls, body);
    el.insertBefore(NET.helpBar(el), body);
    return { controls, stage, side, explain, body };
  };

  // ---------- Frame player ----------
  // frames: array of arbitrary objects with .msg ; render(frame, index)
  NET.Player = function (container, opts) {
    const p = { frames: [], i: 0, timer: null, speed: 600, render: opts.render, onEnd: opts.onEnd };
    const lbl = NET.h('span', { class: 'counter' }, '0/0');
    const runB = NET.btn('▶ Run', 'Play all remaining steps automatically at the chosen speed. Click again to pause.', () => p.toggle(), 'primary');
    const speed = NET.h('input', { type: 'range', min: 50, max: 1500, value: 1550 - p.speed, title: 'Animation speed (right = faster)' });
    speed.addEventListener('input', () => { p.speed = 1550 - (+speed.value); if (p.timer) { p.pause(); p.play(); } });
    const firstB = NET.btn('⏮', 'Go back to the very first step.', () => p.go(0));
    const backB = NET.btn('◀ Back', 'Undo one step: return to the previous state.', () => p.go(p.i - 1));
    const stepB = NET.btn('Step ▶', 'Advance exactly one step and explain what happened.', () => p.go(p.i + 1));
    const lastB = NET.btn('⏭', 'Jump to the final state.', () => p.go(p.frames.length - 1));
    const bar = NET.h('div', { class: 'player' },
      firstB, backB, stepB,
      runB,
      lastB,
      NET.h('span', { class: 'speedlbl', title: 'Animation speed' }, 'speed', speed), lbl);
    container.appendChild(bar);
    p.load = function (frames, start) { p.pause(); p.frames = frames; p.go(start || 0); };
    p.go = function (i) {
      if (!p.frames.length) return;
      p.i = Math.max(0, Math.min(p.frames.length - 1, i));
      lbl.textContent = (p.i + 1) + '/' + p.frames.length;
      const atEnd = p.i >= p.frames.length - 1, atStart = p.i <= 0;
      stepB.disabled = atEnd; lastB.disabled = atEnd; backB.disabled = atStart; firstB.disabled = atStart;
      p.render(p.frames[p.i], p.i);
      if (p.i === p.frames.length - 1) { p.pause(); if (p.onEnd) p.onEnd(); }
    };
    p.play = function () { if (p.i >= p.frames.length - 1) p.go(0); runB.textContent = '⏸ Pause'; p.timer = setInterval(() => p.go(p.i + 1), p.speed); };
    p.pause = function () { clearInterval(p.timer); p.timer = null; runB.textContent = '▶ Run'; };
    p.toggle = function () { p.timer ? p.pause() : p.play(); };
    p.destroy = () => p.pause();
    p.setSpeed = v => { p.speed = v; speed.value = 1550 - v; };
    return p;
  };

  // Simple table builder: rows = array of arrays; cls fn optional
  NET.table = function (head, rows, cellCls) {
    const t = NET.h('table', { class: 'tbl' });
    if (head) t.appendChild(NET.h('tr', null, head.map(x => NET.h('th', null, x))));
    rows.forEach((r, ri) => t.appendChild(NET.h('tr', null, r.map((c, ci) => NET.h('td', { class: cellCls ? cellCls(ri, ci, c) : '' }, c instanceof Node ? c : String(c))))));
    return t;
  };
  NET.msg = function (explainEl, title, text, extra) {
    NET.clear(explainEl);
    explainEl.append(NET.h('h4', null, title || ''), NET.h('p', { html: text || '' }));
    if (extra) explainEl.append(extra);
  };
})(typeof window !== 'undefined' ? window : globalThis);
