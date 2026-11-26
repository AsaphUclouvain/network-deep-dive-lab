/* mac.js — Layer 2 MAC sublayer: ALOHA, CSMA/CD, CSMA/CA, switch learning & ARP, VLANs */
(function () {
  'use strict';
  const { h, s, clear } = NET;

  // ---------- 1. ALOHA & CSMA throughput ----------
  NET.register({
    id: 'aloha', cat: 'l2', icon: '🏝️', title: 'Sharing a channel: ALOHA vs CSMA',
    desc: 'Many stations, one channel. Simulate pure ALOHA, slotted ALOHA and CSMA on a timeline and compare their throughput against the theory curves.',
    tags: 'aloha slotted aloha csma random access collision throughput offered load poisson mac sublayer',
    theory: '<p>When many stations share one channel, the <b>MAC sublayer</b> decides who may transmit. Random-access protocols let anyone try and recover from collisions.</p><p><b>Pure ALOHA</b> (Hawaii, 1970s radio): transmit whenever you have a frame. A frame collides with anything starting within one frame time before or after it, so throughput S = G·e<sup>−2G</sup>, at most 18.4% at G = 0.5.</p><p><b>Slotted ALOHA</b>: only start at slot boundaries. The vulnerable period halves: S = G·e<sup>−G</sup>, at most 36.8% at G = 1.</p><p><b>CSMA</b> (carrier sense): listen first and do not interrupt someone who is already talking. Collisions only happen in the short window before a signal reaches the others (propagation delay a). It does much better, which is why Ethernet and Wi-Fi are built on it.</p><p>G is the <b>offered load</b>: attempts (new frames + retransmissions) per frame time.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let G = 0.5, proto = 'pure', seed = 3;
      const gS = NET.slider('Offered load G', 0.05, 3, 0.05, G, 'Average number of transmission attempts per frame time, from all stations together.', v => { G = v; draw(); });
      const pS = NET.select([['pure', 'Pure ALOHA'], ['slotted', 'Slotted ALOHA'], ['csma', 'Non-persistent CSMA (a = 0.05)']], proto, () => { proto = pS.value; draw(); });
      L.controls.append(h('div', { class: 'group' }, NET.field('Protocol', pS, 'Which random-access rule the stations follow.'), gS, NET.btn('New random run', 'Draw a new random set of transmission attempts.', () => { seed++; draw(); })));
      const out = h('div'); L.stage.append(out);
      function simulate(G, proto, T, seed) {
        const r = NET.rand(seed); const att = []; let t = 0;
        while (t < T) { t += -Math.log(1 - r()) / G; att.push({ t, st: Math.floor(r() * 6) }); }
        const fr = [];
        if (proto === 'pure') att.forEach(a => fr.push({ s: a.t, e: a.t + 1, st: a.st }));
        else if (proto === 'slotted') att.forEach(a => fr.push({ s: Math.ceil(a.t), e: Math.ceil(a.t) + 1, st: a.st }));
        else { const A = 0.05; let busyUntil = -1, lastStart = -9; att.sort((x, y) => x.t - y.t).forEach(a => { // non-persistent: sense at a.t
          let tt = a.t, tries = 0;
          while (tries++ < 50) { if (tt >= lastStart + A && tt < busyUntil) { tt += 1 + r() * 2; continue; } break; }
          fr.push({ s: tt, e: tt + 1, st: a.st, sensed: tt !== a.t }); if (tt >= busyUntil) lastStart = tt; busyUntil = Math.max(busyUntil, tt + 1 + A);
        }); fr.sort((x, y) => x.s - y.s); }
        fr.forEach((f, i) => { f.ok = !fr.some((g, j) => j !== i && g.s < f.e && g.e > f.s); });
        return fr.filter(f => f.s < T);
      }
      function draw() {
        const T = 30, fr = simulate(G, proto, T, seed);
        const W = 760, H = 230, X = t => 50 + t / T * (W - 70);
        const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram' });
        for (let st = 0; st < 6; st++) { svg.appendChild(s('text', { x: 8, y: 24 + st * 28, 'font-size': 10.5, fill: '#93a0bd' }, 'Stn ' + (st + 1))); svg.appendChild(s('line', { x1: 50, x2: W - 20, y1: 28 + st * 28, y2: 28 + st * 28, stroke: '#1f2a42' })); }
        if (proto === 'slotted') for (let k = 0; k <= T; k++) svg.appendChild(s('line', { x1: X(k), x2: X(k), y1: 8, y2: 192, stroke: '#26324d', 'stroke-dasharray': '2 3' }));
        fr.forEach(f => svg.appendChild(s('rect', { x: X(f.s), y: 12 + f.st * 28, width: X(f.e) - X(f.s) - 1, height: 14, rx: 3, fill: f.ok ? '#38c793' : '#ff5d5d', opacity: 0.85 })));
        // channel line
        svg.appendChild(s('text', { x: 8, y: 210, 'font-size': 10.5, fill: '#cfd8ee' }, 'Channel'));
        fr.forEach(f => svg.appendChild(s('rect', { x: X(f.s), y: 200, width: X(f.e) - X(f.s), height: 12, fill: f.ok ? '#38c79388' : '#ff5d5d66' })));
        svg.appendChild(s('text', { x: W - 20, y: 226, 'text-anchor': 'end', 'font-size': 10, fill: '#7d89a6' }, 'time (frame times) →'));
        const okN = fr.filter(f => f.ok).length; const S = okN / T;
        // theory chart
        const curve = f => { const p = []; for (let g = 0.01; g <= 3; g += 0.02) p.push([g, f(g)]); return p; };
        const a = 0.05; const csma = g => g * Math.exp(-a * g) / (g * (1 + 2 * a) + Math.exp(-a * g));
        // measured averages over a long run for current protocol
        const meas = [0.25, 0.5, 1, 1.5, 2, 3].map(g => { const n = 400; const f = simulate(g, proto, n, seed + 99); return [g, f.filter(x => x.ok).length / n]; });
        clear(out).append(h('h5', { class: 'sub' }, `30 frame times at G = ${G} — green: delivered, red: collided`), svg,
          h('div', { class: 'row2' }, h('div', null, h('div', { class: 'kv' }, h('span', null, 'Attempts'), h('b', null, fr.length), h('span', null, 'Delivered'), h('b', { class: 'ok' }, okN), h('span', null, 'Collided'), h('b', { class: 'bad' }, fr.length - okN), h('span', null, 'Throughput S (this run)'), h('b', null, S.toFixed(2) + ' frames per frame time'),
            h('span', null, 'Theory at this G'), h('b', null, (proto === 'pure' ? G * Math.exp(-2 * G) : proto === 'slotted' ? G * Math.exp(-G) : csma(G)).toFixed(3)))),
            NET.chart({ W: 400, H: 220, x: [0, 3], y: [0, 1], xlabel: 'offered load G', ylabel: 'throughput S', series: [{ pts: curve(g => g * Math.exp(-2 * g)), color: '#ff9f43', label: 'pure' }, { pts: curve(g => g * Math.exp(-g)), color: '#4f8cff', label: 'slotted' }, { pts: curve(csma), color: '#38c793', label: 'CSMA' }, { pts: meas, color: '#ffffff', dots: true, r: 3.5, width: 0.01 }], vlines: [{ x: G, color: '#ffd166' }] })));
        NET.msg(L.explain, `${pS.selectedOptions[0].text}, G = ${G}`, `Each station starts frames at random moments. ${proto === 'pure' ? 'With pure ALOHA a frame is lost if any other frame overlaps it even slightly.' : proto === 'slotted' ? 'Frames start only at slot boundaries (dashed lines), so two frames either overlap completely or not at all.' : 'Stations sense the channel first: if it is busy, they back off and try later. Collisions only happen when two start within the propagation delay.'} White dots on the chart are measured over 400 frame times for this protocol; they should sit on its curve. ${G > 1 && proto !== 'csma' ? 'At high load, ALOHA spends most of its time in collisions.' : ''}`);
      }
      draw();
    }
  });

  // ---------- 2. CSMA/CD vs CSMA/CA ----------
  NET.register({
    id: 'csma', cat: 'l2', icon: '💥', title: 'CSMA/CD (Ethernet) vs CSMA/CA (Wi-Fi)',
    desc: 'Watch signals propagate along a coax cable until they collide and jam, then binary exponential backoff. Switch to Wi-Fi to see DIFS, backoff counters, ACKs and the hidden-terminal problem with RTS/CTS.',
    tags: 'csma/cd csma/ca collision detection avoidance backoff jam hidden terminal rts cts difs sifs nav exponential',
    theory: '<p><b>Classic Ethernet (CSMA/CD)</b>: listen; if idle, send; while sending, keep listening. If the signal on the wire differs from what you send, there is a <b>collision</b>: stop, send a short jam signal, and wait a random number of slots chosen from 0…2<sup>k</sup>−1 after the k-th collision (<b>binary exponential backoff</b>, k capped at 10). A frame must last at least one round trip so the sender is still transmitting when it learns of a collision: that is why Ethernet frames are at least 64 bytes.</p><p><b>Wi-Fi (CSMA/CA)</b>: a radio cannot hear a collision while it transmits, and not every station hears every other. So: wait until the medium is idle for DIFS, then count down a random backoff (paused while busy), send, and wait for an <b>ACK</b> after a short SIFS. No ACK = assume collision, double the contention window.</p><p><b>Hidden terminal</b>: A and C both reach the access point but not each other, so carrier sense fails. With <b>RTS/CTS</b>, the AP\'s CTS is heard by everyone near it; C sets its <b>NAV</b> (virtual carrier sense) and stays quiet.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let mode = 'cd', rts = false, seed = 1;
      const mS = NET.select([['cd', 'Ethernet CSMA/CD (shared coax)'], ['ca', 'Wi-Fi CSMA/CA (hidden terminal)']], mode, () => { mode = mS.value; rebuild(); });
      const rC = h('input', { type: 'checkbox' }); rC.addEventListener('change', () => { rts = rC.checked; rebuild(); });
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1, h('div', { class: 'group' }, NET.field('Medium', mS, 'Which MAC protocol to watch.'), h('label', { class: 'field', 'data-help': 'Wi-Fi only: reserve the medium with a Request-To-Send / Clear-To-Send exchange first.' }, rC, 'Use RTS/CTS'), NET.btn('New random backoffs', 'Re-run with different random backoff choices.', () => { seed++; rebuild(); })));
      const P = NET.Player(g1, { render }); P.setSpeed(350);
      const wrap = h('div', { class: 'dwrap' }), tl = h('div');
      L.stage.append(wrap, tl);
      let frames = [];
      function rebuild() { frames = mode === 'cd' ? simCD() : simCA(); P.load(frames, 0); }
      // ----- CSMA/CD: stations A (x=0) and B (x=1) on a cable, propagation 6 ticks end to end, frame 20 ticks
      function simCD() {
        const r = NET.rand(seed * 31 + 7), PROP = 6, FR = 20, SLOT = 12; const F = [];
        const st = { A: { pos: 0, start: 2, k: 0, state: 'wait', tx: null, done: false, log: [] }, B: { pos: 1, start: 5, k: 0, state: 'wait', tx: null, done: false, log: [] } };
        const sig = []; // {from, t0, t1(end), jam}
        const busyAt = (x, t, except) => sig.some(sg => sg.from !== except && t >= sg.t0 + Math.abs(x - st[sg.from].pos) * PROP && t < sg.t1 + Math.abs(x - st[sg.from].pos) * PROP);
        const events = [];
        for (let t = 0; t < 170; t++) {
          const ev = [];
          for (const id of ['A', 'B']) {
            const S = st[id]; if (S.done) continue;
            if (S.state === 'wait' && t >= S.start) { if (busyAt(S.pos, t, id)) { if (!S.def) ev.push(`${id} has a frame but senses the cable <b>busy</b>: defers (1-persistent: sends as soon as it is idle).`); S.def = true; } else { S.state = 'tx'; S.def = false; S.tx = { from: id, t0: t, t1: t + FR }; sig.push(S.tx); ev.push(`${id} senses the cable idle and starts sending its frame.`); } }
            else if (S.state === 'tx') {
              if (busyAt(S.pos, t, id)) { S.tx.t1 = t; const j = { from: id, t0: t, t1: t + 3, jam: true }; sig.push(j); S.k++; const kk = Math.min(S.k, 10); const n = Math.floor(r() * (1 << kk)); S.state = 'jam'; S.until = t + 3; S.start = t + 3 + n * SLOT; ev.push(`<b>${id} detects a collision</b> (the other signal reached it). It stops, sends a 32-bit jam signal, and picks a backoff from 0…${(1 << kk) - 1} slots: <b>${n}</b> (collision #${S.k}).`); }
              else if (t >= S.tx.t1) { S.state = 'idle'; S.done = true; ev.push(`${id} finished its frame with no collision: <b>success</b>.`); }
            } else if (S.state === 'jam' && t >= S.until) { S.state = 'wait'; ev.push(`${id} waits for its backoff to end at t=${S.start}.`); }
          }
          F.push({ t, sig: sig.map(x => Object.assign({}, x)), st: JSON.parse(JSON.stringify(st)), ev, PROP });
          if (st.A.done && st.B.done && t > Math.max(...sig.map(x => x.t1)) + PROP + 2) break;
        }
        // compress: keep frames with events + every 2nd
        return F.filter((f, i) => f.ev.length || i % 2 === 0);
      }
      // ----- CSMA/CA hidden terminal: A and C cannot hear each other, both hear AP
      function simCA() {
        const r = NET.rand(seed * 17 + 3); const DIFS = 3, SIFS = 1, DATA = 14, ACK = 2, RTS = 2, CTS = 2; const F = [];
        const st = { A: { arr: 1, cw: 8, bo: null, k: 0, state: 'wait', done: false }, C: { arr: 2, cw: 8, bo: null, k: 0, state: 'wait', done: false } };
        const hears = { A: ['AP'], C: ['AP'], AP: ['A', 'C'] };
        const tx = []; // {who, t0, t1, kind, to}
        const nav = { A: -1, C: -1 };
        const busy = (who, t) => tx.some(x => x.who !== who && hears[who].includes(x.who) && t >= x.t0 && t < x.t1);
        let apBusyUntil = -1;
        for (let t = 0; t < 200; t++) {
          const ev = [];
          // AP receive evaluation at end of transmissions
          tx.filter(x => x.t1 === t && x.to === 'AP').forEach(x => {
            const coll = tx.some(y => y !== x && y.to === 'AP' && y.t0 < x.t1 && y.t1 > x.t0);
            if (coll) ev.push(`At the AP, ${x.who}\'s ${x.kind} overlapped with another transmission: <b>collision</b>, nothing decoded.`);
            else if (x.kind === 'RTS') { tx.push({ who: 'AP', t0: t + SIFS, t1: t + SIFS + CTS, kind: 'CTS', to: x.who }); ev.push(`AP received RTS from ${x.who}; after SIFS it sends <b>CTS</b> to ${x.who}. Everyone in range of the AP hears it.`); ['A', 'C'].forEach(o => { if (o !== x.who) { nav[o] = t + SIFS + CTS + SIFS + DATA + SIFS + ACK; ev.push(`${o} hears the CTS and sets its <b>NAV</b> until t=${nav[o]}: it will not transmit.`); } }); }
            else if (x.kind === 'DATA') { tx.push({ who: 'AP', t0: t + SIFS, t1: t + SIFS + ACK, kind: 'ACK', to: x.who }); ev.push(`AP decoded ${x.who}\'s frame correctly and sends an <b>ACK</b> after SIFS.`); }
          });
          tx.filter(x => x.t1 === t && x.who === 'AP').forEach(x => { const S = st[x.to]; if (x.kind === 'CTS') { S.state = 'data'; tx.push({ who: x.to, t0: t + SIFS, t1: t + SIFS + DATA, kind: 'DATA', to: 'AP' }); ev.push(`${x.to} got the CTS: it sends its data frame after SIFS.`); } else if (x.kind === 'ACK') { S.done = true; S.state = 'done'; ev.push(`${x.to} received the ACK: <b>success</b>.`); } });
          for (const id of ['A', 'C']) {
            const S = st[id]; if (S.done) continue;
            const sending = tx.some(x => x.who === id && t >= x.t0 && t < x.t1);
            if (S.state === 'await' && t >= S.ackBy) { S.k++; S.cw = Math.min(1024, S.cw * 2); S.state = 'wait'; S.bo = null; ev.push(`${id}: no ACK arrived in time, so it assumes a collision. Contention window doubles to ${S.cw}.`); }
            if (S.state === 'wait' && t >= S.arr && !sending) {
              const b = busy(id, t) || t < nav[id];
              if (S.bo === null) { S.bo = Math.floor(r() * S.cw); S.idle = 0; ev.push(`${id} has a frame. It draws a random backoff of <b>${S.bo}</b> slots from 0…${S.cw - 1}.`); }
              if (b) S.idle = 0; else { S.idle++; if (S.idle > DIFS) { if (S.bo > 0) S.bo--; else { const kind = rts ? 'RTS' : 'DATA'; const len = rts ? RTS : DATA; tx.push({ who: id, t0: t, t1: t + len, kind, to: 'AP' }); S.state = rts ? 'rts' : 'await'; S.ackBy = t + len + SIFS + (rts ? CTS : ACK) + 2; if (rts) S.state = 'await'; ev.push(`${id}: medium idle for DIFS and backoff reached 0: it sends ${rts ? 'an <b>RTS</b> (tiny reservation frame)' : 'its <b>data frame</b>'}.` + (id === 'C' && !rts && tx.some(x => x.who === 'A' && t >= x.t0 && t < x.t1) ? ' <b>It cannot hear A</b>, who is transmitting right now: hidden terminal!' : '')); } } }
            }
            if (S.state === 'await' && tx.some(x => x.who === 'AP' && x.to === id && x.kind === 'CTS' && x.t0 <= t)) S.ackBy = 1e9;
            if (S.state === 'data') S.ackBy = 1e9;
          }
          F.push({ t, tx: tx.map(x => Object.assign({}, x)), st: JSON.parse(JSON.stringify(st)), ev, nav: Object.assign({}, nav) });
          if (st.A.done && st.C.done) break;
        }
        return F.filter((f, i) => f.ev.length || i % 2 === 0);
      }
      function render(f) {
        const W = 760;
        if (mode === 'cd') {
          const svg = s('svg', { viewBox: `0 0 ${W} 170`, class: 'diagram' });
          const X0 = 90, X1 = 670, cy = 100;
          svg.appendChild(s('line', { x1: X0 - 30, x2: X1 + 30, y1: cy, y2: cy, stroke: '#ffb86b', 'stroke-width': 6, 'stroke-linecap': 'round' }));
          svg.appendChild(s('text', { x: (X0 + X1) / 2, y: cy + 30, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#93a0bd' }, 'shared coaxial cable (classic 10BASE5 Ethernet)'));
          f.sig.forEach(sg => {
            const x = st => X0 + (X1 - X0) * st; const src = sg.from === 'A' ? 0 : 1; const age0 = f.t - sg.t0, age1 = f.t - sg.t1;
            if (age0 < 0) return; const reach = Math.min(1, age0 / f.PROP), tail = age1 > 0 ? Math.min(1, age1 / f.PROP) : 0; if (tail >= 1) return;
            const a = src === 0 ? [tail, reach] : [1 - reach, 1 - tail];
            svg.appendChild(s('rect', { x: x(a[0]), y: cy - (sg.from === 'A' ? 12 : 4), width: Math.max(1, x(a[1]) - x(a[0])), height: 8, fill: sg.jam ? '#ff5d5d' : sg.from === 'A' ? '#4f8cff' : '#c77dff', opacity: 0.85, rx: 3 }));
          });
          const overl = f.sig.filter(sg => f.t >= sg.t0 && f.t < sg.t1 + f.PROP);
          if (overl.some(x => x.from === 'A') && overl.some(x => x.from === 'B')) svg.appendChild(s('text', { x: (X0 + X1) / 2, y: cy - 22, 'text-anchor': 'middle', 'font-size': 18 }, '💥'));
          [['A', X0], ['B', X1]].forEach(([id, x]) => { const S = f.st[id]; svg.appendChild(s('rect', { x: x - 40, y: 20, width: 80, height: 46, rx: 8, fill: '#1b2438', stroke: S.state === 'tx' ? '#38c793' : S.state === 'jam' ? '#ff5d5d' : '#3a4a6e', 'stroke-width': 2 })); svg.appendChild(s('text', { x, y: 40, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: '#e6ebf5' }, 'Station ' + id)); svg.appendChild(s('text', { x, y: 56, 'text-anchor': 'middle', 'font-size': 10, fill: '#93a0bd' }, S.done ? 'done ✓' : S.state === 'tx' ? 'transmitting' : S.state === 'jam' ? 'jamming' : f.t < S.start ? 'backoff until ' + S.start : 'waiting')); svg.appendChild(s('line', { x1: x, x2: x, y1: 66, y2: cy - 3, stroke: '#5a6b94', 'stroke-width': 2 })); svg.appendChild(s('circle', { cx: x, cy, r: 4, fill: '#9fb3dd' })); });
          clear(wrap).appendChild(svg);
        } else {
          const svg = s('svg', { viewBox: `0 0 ${W} 200`, class: 'diagram' });
          const pos = { A: [120, 110], AP: [380, 110], C: [640, 110] };
          svg.appendChild(s('circle', { cx: 120, cy: 110, r: 300, fill: '#4f8cff08', stroke: '#4f8cff40', 'stroke-dasharray': '5 5' }));
          svg.appendChild(s('circle', { cx: 640, cy: 110, r: 300, fill: '#c77dff08', stroke: '#c77dff40', 'stroke-dasharray': '5 5' }));
          svg.appendChild(s('text', { x: 30, y: 192, 'font-size': 10, fill: '#4f8cff' }, 'A\'s radio range (does not reach C)'));
          svg.appendChild(s('text', { x: 730, y: 192, 'text-anchor': 'end', 'font-size': 10, fill: '#c77dff' }, 'C\'s radio range (does not reach A)'));
          f.tx.filter(x => f.t >= x.t0 && f.t < x.t1).forEach(x => { const p = pos[x.who]; for (let k = 1; k <= 3; k++) svg.appendChild(s('circle', { cx: p[0], cy: p[1], r: 30 + k * 22, fill: 'none', stroke: x.kind === 'ACK' || x.kind === 'CTS' ? '#38c793' : x.who === 'A' ? '#4f8cff' : '#c77dff', 'stroke-width': 2, opacity: 0.8 - k * 0.2 })); svg.appendChild(s('text', { x: p[0], y: p[1] - 44, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#ffd166' }, x.kind + (x.who === 'AP' ? ' → ' + x.to : ''))); });
          Object.entries(pos).forEach(([id, p]) => { const S = f.st[id]; svg.appendChild(s('rect', { x: p[0] - 42, y: p[1] - 22, width: 84, height: 44, rx: 8, fill: '#1b2438', stroke: '#3a4a6e', 'stroke-width': 2 })); svg.appendChild(s('text', { x: p[0], y: p[1] - 3, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: '#e6ebf5' }, id === 'AP' ? '📶 AP' : '💻 ' + id)); svg.appendChild(s('text', { x: p[0], y: p[1] + 13, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#93a0bd' }, id === 'AP' ? 'access point' : S.done ? 'done ✓' : f.nav[id] > f.t ? 'NAV until ' + f.nav[id] : S.bo != null && S.state === 'wait' ? 'backoff ' + S.bo : S.state)); });
          clear(wrap).appendChild(svg);
        }
        // timeline
        const lanes = mode === 'cd' ? ['A', 'B'] : ['A', 'AP', 'C'];
        const tmax = frames[frames.length - 1].t + 2;
        const svg2 = s('svg', { viewBox: `0 0 760 ${30 + lanes.length * 24}`, class: 'diagram' });
        const X = t => 50 + t / tmax * 690;
        lanes.forEach((ln, k) => { svg2.appendChild(s('text', { x: 6, y: 22 + k * 24, 'font-size': 10.5, fill: '#93a0bd' }, ln)); });
        const items = mode === 'cd' ? f.sig.map(sg => ({ lane: sg.from, t0: sg.t0, t1: Math.min(sg.t1, f.t), col: sg.jam ? '#ff5d5d' : sg.from === 'A' ? '#4f8cff' : '#c77dff', lab: sg.jam ? 'jam' : 'frame' })) : f.tx.map(x => ({ lane: x.who, t0: x.t0, t1: Math.min(x.t1, f.t + 1), col: x.kind === 'ACK' || x.kind === 'CTS' ? '#38c793' : x.who === 'A' ? '#4f8cff' : '#c77dff', lab: x.kind }));
        items.filter(it => it.t1 > it.t0).forEach(it => { const k = lanes.indexOf(it.lane); svg2.appendChild(s('rect', { x: X(it.t0), y: 10 + k * 24, width: Math.max(2, X(it.t1) - X(it.t0)), height: 16, rx: 3, fill: it.col })); if (X(it.t1) - X(it.t0) > 26) svg2.appendChild(s('text', { x: X(it.t0) + 3, y: 22 + k * 24, 'font-size': 9.5, fill: '#10131a', 'font-weight': 700 }, it.lab)); });
        svg2.appendChild(s('line', { x1: X(f.t), x2: X(f.t), y1: 4, y2: 30 + lanes.length * 24 - 4, stroke: '#ffd166' }));
        clear(tl).append(h('h5', { class: 'sub' }, 'Timeline (yellow line = now)'), svg2);
        NET.msg(L.explain, 't = ' + f.t, f.ev.length ? f.ev.join('<br>') : (mode === 'cd' ? 'Signals travel along the cable at about 2/3 of the speed of light.' : 'Stations count down their backoff only while the medium is idle.'));
      }
      rebuild();
      return { destroy: () => P.destroy() };
    }
  });

  // ---------- 3. Switch learning + ARP ----------
  NET.register({
    id: 'switch', cat: 'l2', icon: '🔌', title: 'Ethernet switch learning & ARP',
    desc: 'Pick a sender and a receiver. Watch ARP broadcast, the switch flood unknown frames, learn MAC addresses port by port, and forward directly once it knows.',
    tags: 'switch mac address table learning flooding forwarding filtering arp cache broadcast bridge',
    theory: '<p>A <b>switch</b> connects stations with one cable each (no collisions any more). It keeps a <b>MAC address table</b>: MAC → port. It fills it by <b>learning</b>: whenever a frame arrives on port p, the source MAC is on port p.</p><p>To forward: destination known → send only out of that port (or drop it if it is the incoming port). Unknown or broadcast (ff:ff:ff:ff:ff:ff) → <b>flood</b> out of every port except the incoming one. Entries age out after about 5 minutes.</p><p><b>ARP</b> maps an IP address to a MAC address on the local network: a broadcast “Who has 10.0.0.4?” and a unicast reply. Each host caches the answer.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const HOSTS = [{ id: 'A', ip: '10.0.0.1', mac: 'aa:00:00:00:00:01', port: 1, x: 70, y: 40 }, { id: 'B', ip: '10.0.0.2', mac: 'aa:00:00:00:00:02', port: 2, x: 70, y: 220 }, { id: 'C', ip: '10.0.0.3', mac: 'aa:00:00:00:00:03', port: 3, x: 590, y: 40 }, { id: 'D', ip: '10.0.0.4', mac: 'aa:00:00:00:00:04', port: 4, x: 590, y: 220 }];
      const SW = { x: 300, y: 120, w: 160, h: 70 };
      let table = {}, arp = {}; HOSTS.forEach(h0 => arp[h0.id] = {});
      const fromS = NET.select(HOSTS.map(x => [x.id, x.id + ' (' + x.ip + ')']), 'A', () => {}), toS = NET.select(HOSTS.map(x => [x.id, x.id + ' (' + x.ip + ')']), 'D', () => {});
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1, h('div', { class: 'group' }, NET.field('From', fromS, 'Host that sends a ping.'), NET.field('To', toS, 'Destination host (by IP).'), NET.btn('Send ping', 'Queue the frames needed for this ping: ARP if needed, then the ICMP echo request and reply.', () => queue(), 'primary'),
        NET.btn('Reset tables', 'Empty the switch MAC table and every ARP cache.', () => { table = {}; HOSTS.forEach(x => arp[x.id] = {}); frames = [{ msg: 'Tables cleared.', ev: [], table: {}, arp: JSON.parse(JSON.stringify(arp)) }]; P.load(frames, 0); })));
      const P = NET.Player(g1, { render }); P.setSpeed(900);
      const wrap = h('div', { class: 'dwrap' }), tbls = h('div', { class: 'row2' });
      L.stage.append(wrap, tbls);
      let frames = [{ msg: 'Choose a sender and a receiver and press <b>Send ping</b>. All tables start empty.', ev: [], table: {}, arp: JSON.parse(JSON.stringify(arp)) }];
      const H = id => HOSTS.find(x => x.id === id);
      function deliver(src, dstMac, label, kind, info) {
        const out = []; const s0 = H(src);
        const learned = !table[s0.mac] || table[s0.mac] !== s0.port; table[s0.mac] = s0.port;
        out.push({ seg: [src], label, kind, msg: `${src} sends the frame (${info}). It arrives on <b>switch port ${s0.port}</b>.` + (learned ? ` The switch <b>learns</b>: ${s0.mac} is on port ${s0.port}.` : ' The switch already knew this source.'), learn: s0.mac });
        let outs;
        if (dstMac === 'ff:ff:ff:ff:ff:ff') outs = HOSTS.filter(x => x.id !== src).map(x => x.id);
        else if (table[dstMac]) outs = HOSTS.filter(x => x.port === table[dstMac]).map(x => x.id);
        else outs = HOSTS.filter(x => x.id !== src).map(x => x.id);
        const why = dstMac === 'ff:ff:ff:ff:ff:ff' ? 'It is a <b>broadcast</b>, so the switch floods it out of every other port.' : table[dstMac] ? `The destination ${dstMac} is in the table on port ${table[dstMac]}: the switch <b>forwards</b> it out of that port only. The other hosts never see it.` : `The destination ${dstMac} is <b>unknown</b>, so the switch <b>floods</b> it out of every port except port ${s0.port}.`;
        out.push({ seg: outs, back: true, label, kind, msg: why + (outs.length > 1 && dstMac !== 'ff:ff:ff:ff:ff:ff' ? ' Hosts whose MAC does not match drop it.' : '') });
        return out;
      }
      function queue() {
        const a = fromS.value, b = toS.value; if (a === b) { NET.msg(L.explain, 'Same host', 'Pick two different hosts.'); return; }
        frames = [];
        const A = H(a), B = H(b);
        const snap = (f) => frames.push(Object.assign(f, { table: Object.assign({}, table), arp: JSON.parse(JSON.stringify(arp)) }));
        if (!arp[a][B.ip]) {
          snap({ msg: `${a} wants to ping ${B.ip}. Same subnet (10.0.0.0/24), so it can deliver directly, but its ARP cache has no MAC for ${B.ip}. It must ask.`, ev: [] });
          deliver(a, 'ff:ff:ff:ff:ff:ff', 'ARP?', 'arp', `ARP request “Who has ${B.ip}? Tell ${A.ip}”, destination MAC ff:ff:ff:ff:ff:ff`).forEach(e => snap(Object.assign({ ev: [e] }, e)));
          arp[b][A.ip] = A.mac; HOSTS.forEach(x => { if (x.id !== a && x.id !== b) { } });
          snap({ msg: `Every host receives the broadcast. Only <b>${b}</b> owns ${B.ip}: it caches ${a}\'s mapping (${A.ip} → ${A.mac}) from the request and replies. The others ignore it.`, ev: [] });
          deliver(b, A.mac, 'ARP!', 'arp', `ARP reply “${B.ip} is at ${B.mac}”, unicast to ${A.mac}`).forEach(e => snap(Object.assign({ ev: [e] }, e)));
          arp[a][B.ip] = B.mac;
          snap({ msg: `${a} stores ${B.ip} → ${B.mac} in its ARP cache.`, ev: [] });
        } else snap({ msg: `${a} already has ${B.ip} → ${B.mac} in its ARP cache: no ARP needed.`, ev: [] });
        deliver(a, B.mac, 'ping', 'icmp', `ICMP echo request to ${B.ip}, destination MAC ${B.mac}`).forEach(e => snap(Object.assign({ ev: [e] }, e)));
        if (!arp[b][A.ip]) arp[b][A.ip] = A.mac;
        deliver(b, A.mac, 'pong', 'icmp', `ICMP echo reply to ${A.ip}`).forEach(e => snap(Object.assign({ ev: [e] }, e)));
        snap({ msg: 'Ping complete. Send another one between the same hosts: no ARP, no flooding. Then try a pair the switch has not seen yet.', ev: [] });
        P.load(frames, 0);
      }
      const portPt = p => { const x = p <= 2 ? SW.x : SW.x + SW.w; const y = SW.y + (p % 2 ? 18 : SW.h - 18); return [x, y]; };
      const hostPt = x => [x.x + (x.x < 300 ? 110 : 0), x.y + 25];
      function wpts(x) { const [px, py] = portPt(x.port); const [hx, hy] = hostPt(x); const mx = x.x < 300 ? 230 : 530; return [[hx, hy], [mx, hy], [mx, py], [px, py]]; }
      function render(f) {
        const D = NET.Diagram(760, 300, { minWidth: 600 });
        D.node({ id: 'sw', x: SW.x, y: SW.y, w: SW.w, h: SW.h, icon: '🔌', label: 'Switch', sub: '4 ports', fill: '#18213a' });
        HOSTS.forEach(x => { D.node({ id: x.id, x: x.x, y: x.y, w: 110, h: 50, label: '💻 ' + x.id, sub: x.ip, subMono: true, fs: 13, help: x.mac }); D.wire({ id: 'w' + x.id, a: x.id, b: 'sw', pts: wpts(x), color: '#5a6b94', label: 'port ' + x.port, labelAt: [x.x < 300 ? 262 : 498, portPt(x.port)[1]], labelDy: -6 }); });
        HOSTS.forEach(x => { const [px, py] = portPt(x.port); D.dot(px, py); });
        const e = f.ev[0];
        if (e) {
          const col = e.kind === 'arp' ? '#4f8cff' : '#ffc145';
          e.seg.forEach(id => { const pts = wpts(H(id)); D.token(e.back ? pts.slice().reverse() : pts, { label: e.label, color: col, dur: Math.min(800, P.speed * 0.8) }); });
          D.highlight(e.back ? e.seg.concat(['sw']) : [e.seg[0], 'sw']); D.litWire(e.seg.map(x => 'w' + x));
        }
        clear(wrap).appendChild(D.svg);
        const tRows = Object.entries(f.table).map(([m, p]) => [m, p, HOSTS.find(x => x.mac === m).id]);
        clear(tbls).append(h('div', null, h('h5', { class: 'sub' }, 'Switch MAC table'), tRows.length ? NET.table(['MAC address', 'Port', '(host)'], tRows, (ri) => e && e.learn === tRows[ri][0] ? 'hi' : '') : h('p', { class: 'muted' }, 'empty: the switch knows nobody yet')),
          h('div', null, h('h5', { class: 'sub' }, 'ARP caches'), NET.table(['Host', 'Knows'], HOSTS.map(x => [x.id, Object.entries(f.arp[x.id]).map(([ip, m]) => ip + ' → ' + m.slice(-5)).join(', ') || '—']))));
        NET.msg(L.explain, e ? (e.back ? 'Switch decision' : 'Frame arrives at the switch') : 'Hosts', f.msg);
      }
      P.load(frames, 0);
      return { destroy: () => P.destroy() };
    }
  });
})();
