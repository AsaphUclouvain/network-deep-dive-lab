/* physical.js — Layer 1: line coding, bandwidth & Fourier, modulation, Wi-Fi radio */
(function () {
  'use strict';
  const { h, s, clear } = NET;
  const C1 = '#8d99ae';

  // ---------- 1. Line coding ----------
  NET.register({
    id: 'linecode', cat: 'l1', icon: '〰️', title: 'Line coding: bits → signal',
    desc: 'NRZ, NRZI, Manchester and 4B/5B side by side. Click bits to flip them and see why long runs of zeros break clock recovery.',
    tags: 'nrz nrzi manchester 4b/5b clock recovery baseline wander dc balance encoding',
    theory: '<p><b>NRZ-L</b>: high voltage for 1, low for 0. Simple, but a long run of identical bits gives a flat line: the receiver loses track of where one bit ends (<b>clock recovery</b>) and the average level drifts (<b>baseline wander</b>).</p><p><b>NRZI</b>: a 1 is a transition, a 0 is no transition. Runs of 1s are fine, runs of 0s are still flat.</p><p><b>Manchester</b> (classic 10 Mb/s Ethernet): every bit has a transition in the middle (here 0 = high→low, 1 = low→high, the IEEE 802.3 convention). Perfect clock and no DC, but it needs <b>twice the bandwidth</b>.</p><p><b>4B/5B</b> (100 Mb/s Ethernet): every 4 data bits are replaced by a 5-bit code chosen so it never has more than three 0s in a row, then sent with NRZI. Only 25% overhead.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const T45 = ['11110', '01001', '10100', '10101', '01010', '01011', '01110', '01111', '10010', '10011', '10110', '10111', '11010', '11011', '11100', '11101'];
      let bits = '0100100000000011'.split('').map(Number);
      const presets = [['0100100000000011', 'Mixed, with a long run of 0s'], ['1111111111111111', 'All ones'], ['0000000000000000', 'All zeros'], ['1010101010101010', 'Alternating']];
      const sel = NET.select(presets, presets[0][0], () => { bits = sel.value.split('').map(Number); draw(); });
      L.controls.append(h('div', { class: 'group' }, NET.field('Preset', sel, 'Load an example bit pattern. You can also click individual bits in the diagram to flip them.'),
        NET.btn('Random', 'Fill the 16 bits randomly.', () => { const r = NET.rand(Date.now()); bits = bits.map(() => r() < 0.5 ? 1 : 0); draw(); })));
      const wrap = h('div', { class: 'dwrap' }), stats = h('div');
      L.stage.append(wrap, stats);
      NET.msg(L.explain, 'How to read it', 'Each row shows the same 16 bits encoded differently. Dashed lines mark bit boundaries (the clock). <b>Click a bit</b> at the top to flip it. Watch the flat stretches: during them the receiver has nothing to synchronise on.');
      function draw() {
        const n = bits.length, X0 = 120, BW = 48, W = X0 + n * BW + 20;
        const rows = [['NRZ-L', nrz(bits)], ['NRZI', nrzi(bits)], ['Manchester', manch(bits)]];
        const code = []; for (let i = 0; i < n; i += 4) code.push(...T45[parseInt(bits.slice(i, i + 4).join(''), 2)].split('').map(Number));
        const RH = 70, H = 60 + rows.length * RH + RH + 30;
        const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram', style: { minWidth: '820px' } });
        for (let i = 0; i <= n; i++) svg.appendChild(s('line', { x1: X0 + i * BW, x2: X0 + i * BW, y1: 40, y2: H - 10, stroke: '#26324d', 'stroke-dasharray': '3 4' }));
        bits.forEach((b, i) => {
          const g = s('g', { class: 'clickable', 'data-help': 'Click to flip this bit' });
          g.append(s('rect', { x: X0 + i * BW + 6, y: 8, width: BW - 12, height: 26, rx: 6, fill: b ? '#2a4c99' : '#1b2438', stroke: '#3a4a6e' }), s('text', { x: X0 + i * BW + BW / 2, y: 26, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#fff', class: 'mono' }, b));
          g.addEventListener('click', () => { bits[i] ^= 1; draw(); }); svg.appendChild(g);
        });
        svg.appendChild(s('text', { x: 10, y: 26, 'font-size': 12, fill: '#93a0bd' }, 'Data bits'));
        const plot = (name, lv, y, per, color) => {
          svg.appendChild(s('text', { x: 10, y: y + RH / 2, 'font-size': 12, fill: '#cfd8ee', 'font-weight': 600 }, name));
          const hi = y + 14, lo = y + RH - 18, w = BW / per;
          let d = `M${X0} ${lv[0] ? hi : lo}`; let flat = 0, maxFlat = 0;
          lv.forEach((v, i) => { const yy = v ? hi : lo; d += ` V${yy} H${X0 + (i + 1) * w}`; if (i && lv[i] === lv[i - 1]) { flat++; maxFlat = Math.max(maxFlat, flat); } else flat = 0; });
          // highlight flat runs longer than 3 symbol periods
          let run = 1; for (let i = 1; i <= lv.length; i++) { if (i < lv.length && lv[i] === lv[i - 1]) run++; else { if (run * w >= BW * 3.5) svg.appendChild(s('rect', { x: X0 + (i - run) * w, y: y + 6, width: run * w, height: RH - 16, fill: '#ff5d5d18', stroke: '#ff5d5d55', rx: 4 })); run = 1; } }
          svg.appendChild(s('path', { d, fill: 'none', stroke: color, 'stroke-width': 2.5 }));
          return { trans: lv.reduce((a, v, i) => a + (i && v !== lv[i - 1] ? 1 : 0), 0), dc: lv.reduce((a, v) => a + (v ? 1 : -1), 0) / lv.length, maxRun: longest(lv) / per };
        };
        const st = rows.map(([nm, lv], k) => [nm, plot(nm, lv, 44 + k * RH, nm === 'Manchester' ? 2 : 1, NET.palette[k])]);
        const y4 = 44 + rows.length * RH;
        const lv45 = nrzi(code);
        svg.appendChild(s('text', { x: 10, y: y4 + RH / 2 + 14, 'font-size': 10, fill: '#93a0bd' }, '(5 code bits per 4)'));
        st.push(['4B/5B + NRZI', plot('4B/5B', lv45, y4, 1.25, NET.palette[3])]);
        for (let i = 0; i < n; i += 4) svg.appendChild(s('text', { x: X0 + (i + 2) * BW, y: y4 + RH - 2, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#c77dff', class: 'mono' }, bits.slice(i, i + 4).join('') + ' → ' + T45[parseInt(bits.slice(i, i + 4).join(''), 2)]));
        clear(wrap).appendChild(svg);
        clear(stats).append(h('h5', { class: 'sub' }, 'Properties (red boxes = flat for more than 3.5 bit times)'), NET.table(['Code', 'Transitions', 'Longest flat run', 'Average level (DC)', 'Signal changes per bit'],
          st.map(([nm, r]) => [nm, r.trans, r.maxRun.toFixed(r.maxRun % 1 ? 2 : 0) + ' bit times', (r.dc >= 0 ? '+' : '') + r.dc.toFixed(2), nm === 'Manchester' ? 'up to 2 (2× bandwidth)' : nm.startsWith('4B') ? '1.25 symbols per bit' : 'at most 1']),
          (ri, ci, c) => ci === 2 && parseFloat(c) > 3.5 ? 'bad' : ''));
      }
      const longest = lv => { let m = 1, r = 1; for (let i = 1; i < lv.length; i++) { r = lv[i] === lv[i - 1] ? r + 1 : 1; m = Math.max(m, r); } return m; };
      function nrz(b) { return b.slice(); }
      function nrzi(b) { let lv = 0; return b.map(x => (lv = x ? 1 - lv : lv)); }
      function manch(b) { return b.flatMap(x => x ? [0, 1] : [1, 0]); }
      draw();
    }
  });

  // ---------- 2. Bandwidth, Fourier, Nyquist, Shannon ----------
  NET.register({
    id: 'fourier', cat: 'l1', icon: '📈', title: 'Bandwidth, harmonics, Nyquist & Shannon',
    desc: 'Send the letter “b” through a channel that only passes a few harmonics. See the square wave smear, then compute the maximum data rate of a channel.',
    tags: 'fourier harmonics bandwidth nyquist shannon snr capacity db',
    theory: '<p>Any periodic signal is a sum of sine waves (a <b>Fourier series</b>). A sharp square wave needs many high-frequency <b>harmonics</b>. A real channel attenuates frequencies above its <b>bandwidth</b> B, so only the first harmonics arrive and the edges round off.</p><p><b>Nyquist</b> (noiseless channel): max rate = 2B·log₂(V) bits/s with V signal levels.</p><p><b>Shannon</b> (noisy channel): capacity C = B·log₂(1 + S/N). No coding trick can beat it. SNR in decibels is 10·log₁₀(S/N): 30 dB means S/N = 1000.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let N = 8, ch = 'b';
      const nS = NET.slider('Harmonics passed', 1, 64, 1, N, 'How many harmonics (sine components) the channel lets through. Fewer harmonics = narrower bandwidth.', v => { N = v; draw(); });
      const cIn = NET.input('b', { maxlength: 1, style: { width: '40px' } });
      cIn.addEventListener('input', () => { ch = cIn.value || ' '; draw(); });
      const rate = NET.slider('Bit rate', 300, 38400, 300, 2400, 'How many bits per second we send. A higher rate pushes each harmonic to a higher frequency.', () => draw(), ' b/s');
      const bw = NET.slider('Channel bandwidth', 500, 20000, 100, 3000, 'The highest frequency the channel passes (a phone line is about 3 kHz).', () => draw(), ' Hz');
      L.controls.append(h('div', { class: 'group' }, NET.field('Character', cIn, 'The 8-bit ASCII character we transmit, repeated forever.'), nS), h('div', { class: 'group' }, rate, bw));
      const out = h('div'), calc = h('div');
      L.stage.append(out, calc);
      function draw() {
        const code = ch.charCodeAt(0) & 255; const bits = NET.bin(code).split('').map(Number);
        const T = 8; // period in bit times
        const recon = t => { let v = 0; const a0 = bits.reduce((x, y) => x + y, 0) / 8; for (let n = 1; n <= N; n++) { let an = 0, bn = 0; bits.forEach((b, k) => { if (!b) return; an += (Math.sin(2 * Math.PI * n * (k + 1) / T) - Math.sin(2 * Math.PI * n * k / T)) / (Math.PI * n); bn += (Math.cos(2 * Math.PI * n * k / T) - Math.cos(2 * Math.PI * n * (k + 1) / T)) / (Math.PI * n); }); v += an * Math.cos(2 * Math.PI * n * t / T) + bn * Math.sin(2 * Math.PI * n * t / T); } return a0 + v; };
        const pts = [], ideal = []; for (let i = 0; i <= 800; i++) { const t = i / 100; pts.push([t, recon(t)]); }
        bits.forEach((b, k) => { ideal.push([k, b], [k + 1, b]); });
        const amps = []; for (let n = 1; n <= 64; n++) { let an = 0, bn = 0; bits.forEach((b, k) => { if (!b) return; an += (Math.sin(2 * Math.PI * n * (k + 1) / T) - Math.sin(2 * Math.PI * n * k / T)) / (Math.PI * n); bn += (Math.cos(2 * Math.PI * n * k / T) - Math.cos(2 * Math.PI * n * (k + 1) / T)) / (Math.PI * n); }); amps.push(Math.hypot(an, bn)); }
        clear(out).append(h('h5', { class: 'sub' }, `“${ch}” = ${NET.bin(code)} — received signal with ${N} harmonic${N > 1 ? 's' : ''}`),
          NET.chart({ W: 760, H: 230, x: [0, 8], y: [-0.4, 1.4], xticks: [0, 1, 2, 3, 4, 5, 6, 7, 8], xlabel: 'time (bit periods)', ylabel: 'level', series: [{ pts: ideal, color: '#4a5a80', width: 1.5, dash: '4 3', label: 'sent' }, { pts, color: '#ffc145', width: 2.5, label: 'received' }], hlines: [{ y: 0.5, color: '#ff5d8f', label: 'decision threshold' }] }));
        const bars = s('svg', { viewBox: '0 0 760 130', class: 'diagram' });
        const mx = Math.max(...amps);
        amps.forEach((a, i) => { const x = 40 + i * 11; const hh = a / mx * 90; bars.appendChild(s('rect', { x, y: 105 - hh, width: 8, height: hh, fill: i < N ? '#38c793' : '#2a3450' })); });
        bars.appendChild(s('text', { x: 40, y: 122, 'font-size': 10, fill: '#7d89a6' }, 'harmonic 1'));
        bars.appendChild(s('text', { x: 40 + 63 * 11, y: 122, 'font-size': 10, fill: '#7d89a6', 'text-anchor': 'end' }, 'harmonic 64'));
        bars.appendChild(s('text', { x: 40 + N * 11 + 4, y: 14, 'font-size': 10.5, fill: '#38c793' }, '← passed | blocked →'));
        bars.appendChild(s('line', { x1: 38 + N * 11, x2: 38 + N * 11, y1: 18, y2: 108, stroke: '#38c793', 'stroke-dasharray': '3 3' }));
        out.append(h('h5', { class: 'sub' }, 'Amplitude of each harmonic (the spectrum)'), bars);
        // channel calc
        const r = rate.value, B = bw.value; const f1 = r / 8; const passed = Math.floor(B / f1);
        clear(calc).append(h('h5', { class: 'sub' }, 'Real channel'), h('p', { html: `At <b>${r} b/s</b>, 8 bits take ${(8 / r * 1000).toFixed(2)} ms, so the first harmonic is at <b>${f1.toFixed(0)} Hz</b>. A channel of <b>${B} Hz</b> passes harmonics up to number <b>${passed}</b>. ` + (passed >= 8 ? '<span class="ok">Enough for a clean signal.</span>' : passed >= 2 ? '<span class="warn">The receiver sees rounded edges, still usable.</span>' : '<span class="bad">Practically nothing gets through: the bits cannot be recovered.</span>') }),
          NET.btn('Show this in the plot', 'Set the harmonic slider to the number this channel lets through.', () => { N = Math.max(1, Math.min(64, passed)); nS.value = N; draw(); }));
        const lv = [2, 4, 16, 64], snrs = [10, 20, 30, 40];
        calc.append(h('h5', { class: 'sub' }, `Maximum data rate for B = ${B} Hz`), NET.table(['', 'Nyquist, 2 levels', 'Nyquist, 4', 'Nyquist, 16', 'Nyquist, 64'], [['noiseless', ...lv.map(V => NET.fmtRate(2 * B * Math.log2(V)))]]),
          NET.table(['SNR', '10 dB (S/N=10)', '20 dB (100)', '30 dB (1000)', '40 dB (10000)'], [['Shannon capacity', ...snrs.map(d => NET.fmtRate(B * Math.log2(1 + Math.pow(10, d / 10))))]]));
        NET.msg(L.explain, 'What you see', `With <b>${N}</b> harmonic${N > 1 ? 's' : ''} the received signal ${N >= 8 ? 'looks close to the square wave: the receiver can easily compare each bit to the threshold.' : N >= 3 ? 'has rounded edges, but each bit is still on the right side of the threshold.' : 'is a smooth wave: several bits are on the wrong side of the threshold or ambiguous.'} The more bandwidth, the faster you can switch between levels. Noise then limits how many levels you can tell apart: that is Shannon\'s limit.`);
      }
      draw();
    }
  });

  // ---------- 3. Modulation & constellations ----------
  NET.register({
    id: 'modulation', cat: 'l1', icon: '📡', title: 'Modulation & QAM constellations',
    desc: 'Put bits on a carrier wave with ASK, FSK and PSK, then pack more bits per symbol with QAM. Add noise and watch symbols land in the wrong box.',
    tags: 'ask fsk psk bpsk qpsk qam 16-qam 64-qam 256-qam constellation symbol noise snr ber carrier',
    theory: '<p>Radio and fibre cannot carry a raw square wave. We change a <b>carrier</b> sine wave: its amplitude (<b>ASK</b>), frequency (<b>FSK</b>) or phase (<b>PSK</b>).</p><p>A <b>symbol</b> is one carrier state held for one symbol time. With M possible states, a symbol carries log₂(M) bits. <b>QAM</b> combines amplitude and phase: the states form a grid in the I/Q plane, the <b>constellation</b>. Wi-Fi 6 uses up to 1024-QAM (10 bits per symbol).</p><p>Noise moves each received point. If it crosses into a neighbouring box, the receiver decodes the wrong symbol. Denser constellations need a higher SNR, which is why Wi-Fi slows down as you walk away from the router.</p><p>Neighbouring points differ in one bit only (<b>Gray code</b>), so a small error costs one bit, not several.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let M = 16, snr = 22, seed = 7;
      const ms = NET.select([['2', 'BPSK (1 bit/symbol)'], ['4', 'QPSK (2 bits)'], ['16', '16-QAM (4 bits)'], ['64', '64-QAM (6 bits)'], ['256', '256-QAM (8 bits)']], '16', () => { M = +ms.value; draw(); });
      const sn = NET.slider('SNR', 0, 40, 1, snr, 'Signal-to-noise ratio in decibels. Lower = more noise, points spread more.', v => { snr = v; draw(); }, ' dB');
      const bitsIn = NET.input('1011', { style: { width: '90px' } });
      bitsIn.addEventListener('input', () => drawWave());
      L.controls.append(h('div', { class: 'group' }, NET.field('Constellation', ms, 'How many distinct symbols the modulation uses.'), sn, NET.btn('New noise', 'Draw a new random set of 400 noisy symbols.', () => { seed++; draw(); })),
        h('div', { class: 'group' }, NET.field('Bits for ASK/FSK/PSK', bitsIn, 'Type a few bits to see them on a carrier wave below.')));
      const top = h('div', { class: 'row2' }), waves = h('div');
      L.stage.append(top, waves);
      const gauss = r => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
      function grid(M) {
        if (M === 2) return [[-1, 0, '0'], [1, 0, '1']];
        const k = Math.sqrt(M), bpa = Math.log2(k); const gray = i => (i ^ (i >> 1));
        const pts = []; for (let i = 0; i < k; i++) for (let q = 0; q < k; q++) pts.push([(2 * i - k + 1), (2 * q - k + 1), NET.bin(gray(i), bpa) + NET.bin(gray(q), bpa)]);
        return pts;
      }
      function draw() {
        const pts = grid(M); const scale = Math.sqrt(pts.reduce((a, p) => a + p[0] * p[0] + p[1] * p[1], 0) / pts.length);
        const sigma = Math.sqrt(1 / Math.pow(10, snr / 10) / 2) * scale;
        const r = NET.rand(seed * 977 + M); let err = 0; const rx = [];
        for (let i = 0; i < 400; i++) { const p = pts[Math.floor(r() * pts.length)]; const x = p[0] + gauss(r) * sigma, y = p[1] + gauss(r) * sigma; let best = pts[0], bd = 1e9; pts.forEach(q => { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; best = q; } }); const ok = best === p; if (!ok) err++; rx.push([x, y, ok]); }
        const ext = M === 2 ? 2.2 : Math.sqrt(M) + 0.2; const S = 360, sc = (S / 2 - 20) / ext;
        const svg = s('svg', { viewBox: `0 0 ${S} ${S}`, class: 'diagram', style: { maxWidth: '400px' } });
        const X = v => S / 2 + v * sc, Y = v => S / 2 - v * sc;
        // decision boxes
        if (M > 2) { const k = Math.sqrt(M); for (let i = 1; i < k; i++) { const v = 2 * i - k; svg.appendChild(s('line', { x1: X(v), x2: X(v), y1: Y(ext), y2: Y(-ext), stroke: '#26324d' })); svg.appendChild(s('line', { y1: Y(v), y2: Y(v), x1: X(-ext), x2: X(ext), stroke: '#26324d' })); } }
        else svg.appendChild(s('line', { x1: X(0), x2: X(0), y1: Y(ext), y2: Y(-ext), stroke: '#26324d' }));
        svg.appendChild(s('line', { x1: X(-ext), x2: X(ext), y1: Y(0), y2: Y(0), stroke: '#3a4a6e' }));
        svg.appendChild(s('line', { x1: X(0), x2: X(0), y1: Y(-ext), y2: Y(ext), stroke: '#3a4a6e' }));
        svg.appendChild(s('text', { x: S - 8, y: Y(0) - 5, 'text-anchor': 'end', 'font-size': 10, fill: '#7d89a6' }, 'I (in-phase)'));
        svg.appendChild(s('text', { x: X(0) + 5, y: 12, 'font-size': 10, fill: '#7d89a6' }, 'Q (quadrature)'));
        rx.forEach(([x, y, ok]) => svg.appendChild(s('circle', { cx: X(x), cy: Y(y), r: 1.8, fill: ok ? '#4f8cff' : '#ff5d5d', opacity: 0.75 })));
        pts.forEach(p => { svg.appendChild(s('circle', { cx: X(p[0]), cy: Y(p[1]), r: 3.5, fill: '#ffc145' })); if (M <= 16) svg.appendChild(s('text', { x: X(p[0]), y: Y(p[1]) - 7, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#ffd98a', class: 'mono' }, p[2])); });
        const bps = Math.log2(M), ser = err / 400;
        clear(top).append(svg, h('div', null, h('div', { class: 'kv' }, h('span', null, 'Bits per symbol'), h('b', null, bps), h('span', null, 'Symbols in error'), h('b', { class: ser > 0.01 ? 'bad' : 'ok' }, `${err} / 400 (${(ser * 100).toFixed(1)}%)`),
          h('span', null, 'Throughput at 1 Msymbol/s'), h('b', null, NET.fmtRate(bps * 1e6 * (1 - ser))), h('span', null, 'Shannon limit at this SNR'), h('b', null, (Math.log2(1 + Math.pow(10, snr / 10))).toFixed(2) + ' bits/symbol')),
          h('p', { class: 'muted', html: 'Yellow: ideal points. Blue: received symbols decoded correctly. <span class="bad">Red</span>: decoded as the wrong symbol (they crossed a grid line).' })));
        NET.msg(L.explain, `${ms.selectedOptions[0].text} at ${snr} dB`, ser === 0 ? `Every symbol stays inside its own box: the receiver decodes all ${bps * 400} bits correctly. Try lowering the SNR or picking a denser constellation.` : ser < 0.02 ? 'A few symbols cross into a neighbour. Error-correcting codes (layer 2 and in the radio itself) can fix this many.' : `Too many errors: ${(ser * 100).toFixed(0)}% of symbols are wrong. A real Wi-Fi or 4G radio would switch to a sparser constellation (fewer bits per symbol) to stay reliable.`);
        drawWave();
      }
      function drawWave() {
        const bits = (bitsIn.value.replace(/[^01]/g, '') || '1011').slice(0, 10).split('').map(Number);
        const n = bits.length, mk = f => { const out = []; for (let i = 0; i <= n * 100; i++) { const t = i / 100, b = bits[Math.min(n - 1, Math.floor(t))]; out.push([t, f(t, b)]); } return out; };
        const series = [['ASK (amplitude)', (t, b) => (b ? 1 : 0.25) * Math.sin(2 * Math.PI * 3 * t)], ['FSK (frequency)', (t, b) => Math.sin(2 * Math.PI * (b ? 5 : 2) * t)], ['PSK (phase)', (t, b) => Math.sin(2 * Math.PI * 3 * t + (b ? 0 : Math.PI))]];
        clear(waves).append(h('h5', { class: 'sub' }, 'The same bits on a carrier: ' + bits.join(' ')));
        series.forEach(([nm, f], k) => waves.append(NET.chart({ W: 760, H: 110, x: [0, n], y: [-1.2, 1.2], xticks: bits.map((_, i) => i), yticks: [-1, 0, 1], series: [{ pts: mk(f), color: NET.palette[k + 1], width: 1.8, label: nm }], bands: bits.map((b, i) => ({ x0: i, x1: i + 1, color: b ? '#ffffff08' : 'transparent' })) })));
      }
      draw();
    }
  });

  // ---------- 4. Wi-Fi radio ----------
  NET.register({
    id: 'wifi-radio', cat: 'l1', icon: '📶', title: 'Wi-Fi radio: distance, walls & speed',
    desc: 'Drag your phone away from the router. See signal strength fall, the SNR drop, and Wi-Fi pick a slower modulation (MCS) to stay reliable.',
    tags: 'wifi 802.11 rssi dbm path loss fspl mcs 2.4 ghz 5 ghz channel width ofdm',
    theory: '<p>Radio power spreads out: in free space the <b>path loss</b> in dB is 20·log₁₀(d) + 20·log₁₀(f) − 147.55 (d in metres, f in Hz). Doubling the distance costs 6 dB. Walls add more loss, and higher frequencies (5 GHz) lose more than 2.4 GHz.</p><p>Received power is measured in <b>dBm</b> (decibels relative to 1 mW): −30 dBm is excellent, −67 dBm good, −80 dBm barely usable. <b>SNR</b> = received power − noise floor.</p><p>Wi-Fi picks a <b>Modulation and Coding Scheme (MCS)</b> from the SNR: denser QAM and less error-correction overhead when the signal is strong. Wider channels (80 MHz) carry more sub-carriers, so more bits per second, but the noise floor rises by 3 dB per doubling of width. Rates below are for one spatial stream of Wi-Fi 6 (802.11ax, 0.8 µs guard interval); the SNR thresholds are typical values, not standard ones.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let d = 8, walls = 1, band = 5;
      const ds = NET.slider('Distance', 1, 60, 1, d, 'Distance between your phone and the router.', v => { d = v; draw(); }, ' m');
      const ws = NET.slider('Walls', 0, 4, 1, walls, 'How many interior walls are between the phone and the router.', v => { walls = v; draw(); });
      const bs = NET.select([['2.4', '2.4 GHz, 20 MHz channel'], ['5', '5 GHz, 80 MHz channel']], '5', () => { band = +bs.value; draw(); });
      L.controls.append(h('div', { class: 'group' }, ds, ws, NET.field('Band', bs, 'Frequency band and channel width.')));
      const out = h('div');
      L.stage.append(out);
      const MCS = [[0, 'BPSK', '1/2', 2, 8.6], [1, 'QPSK', '1/2', 5, 17.2], [2, 'QPSK', '3/4', 9, 25.8], [3, '16-QAM', '1/2', 11, 34.4], [4, '16-QAM', '3/4', 15, 51.6], [5, '64-QAM', '2/3', 18, 68.8], [6, '64-QAM', '3/4', 20, 77.4], [7, '64-QAM', '5/6', 25, 86.0], [8, '256-QAM', '3/4', 29, 103.2], [9, '256-QAM', '5/6', 31, 114.7], [10, '1024-QAM', '3/4', 34, 129.0], [11, '1024-QAM', '5/6', 37, 143.4]];
      function draw() {
        const f = band * 1e9, tx = 20, wallLoss = band === 5 ? 6 : 4, width = band === 5 ? 80 : 20;
        const fspl = 20 * Math.log10(d) + 20 * Math.log10(f) - 147.55;
        const rssi = tx - fspl - walls * wallLoss; const noise = -101 + 10 * Math.log10(width / 20); const snr = rssi - noise;
        let mcs = null; MCS.forEach(m => { if (snr >= m[3]) mcs = m; });
        const mult = width === 80 ? 4.1876 : 1; // 80 MHz: 980 data sub-carriers vs 234 at 20 MHz
        const rate = mcs ? mcs[4] * mult : 0;
        // map
        const W = 760, H = 210, sc = 11;
        const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram' });
        const ax = 50, ay = 110, px = ax + d * sc;
        for (let r = 1; r <= 6; r++) svg.appendChild(s('circle', { cx: ax, cy: ay, r: r * 60, fill: 'none', stroke: '#8ecae6', opacity: 0.25 - r * 0.03 }));
        for (let i = 0; i < walls; i++) { const wx = ax + (i + 1) * (d * sc) / (walls + 1); svg.appendChild(s('rect', { x: wx - 4, y: 62, width: 8, height: 118, fill: '#6b5b4b', rx: 2 })); }
        svg.appendChild(s('text', { x: ax, y: ay + 8, 'text-anchor': 'middle', 'font-size': 28 }, '📶'));
        svg.appendChild(s('text', { x: ax, y: ay + 34, 'text-anchor': 'middle', 'font-size': 11, fill: '#93a0bd' }, 'router (20 dBm)'));
        svg.appendChild(s('line', { x1: ax + 20, x2: px - 14, y1: ay - 62, y2: ay - 62, stroke: '#5a6b94' }));
        svg.appendChild(s('text', { x: (ax + px) / 2, y: ay - 68, 'text-anchor': 'middle', 'font-size': 11, fill: '#cfd8ee' }, d + ' m'));
        svg.appendChild(s('text', { x: px, y: ay + 8, 'text-anchor': 'middle', 'font-size': 26 }, '📱'));
        svg.appendChild(s('text', { x: px, y: ay + 34, 'text-anchor': 'middle', 'font-size': 11, fill: rssi > -67 ? '#38c793' : rssi > -80 ? '#ffc145' : '#ff5d5d' }, rssi.toFixed(0) + ' dBm'));
        // budget bar
        const bud = [['Transmit power', tx, '+'], ['Free-space path loss', -fspl, ''], ['Walls (' + walls + ' × ' + wallLoss + ' dB)', -walls * wallLoss, '']];
        clear(out).append(svg, h('div', { class: 'row2' },
          h('div', null, h('h5', { class: 'sub' }, 'Link budget'), NET.table(['', 'dB'], [...bud.map(b => [b[0], (b[1] >= 0 ? '+' : '') + b[1].toFixed(1)]), ['Received power (RSSI)', rssi.toFixed(1) + ' dBm'], ['Noise floor (' + width + ' MHz)', noise.toFixed(0) + ' dBm'], ['SNR', snr.toFixed(1) + ' dB']], (ri, ci) => ri >= 3 && ci === 1 ? 'hi' : ''),
            h('div', { class: 'big ' + (mcs ? 'ok' : 'bad') }, mcs ? `MCS ${mcs[0]} → ${rate.toFixed(0)} Mb/s` : 'No connection'),
            h('p', { class: 'muted' }, 'Rate is the PHY rate of one spatial stream. Real throughput (TCP) is typically 60–70% of it because of headers, acknowledgments and waiting for the medium.')),
          h('div', null, h('h5', { class: 'sub' }, 'MCS table (one stream)'), NET.table(['MCS', 'Modulation', 'Coding', 'SNR needed', 'Rate'], MCS.map(m => [m[0], m[1], m[2], '≥ ' + m[3] + ' dB', (m[4] * mult).toFixed(0) + ' Mb/s']), (ri) => mcs && MCS[ri][0] === mcs[0] ? 'hi' : (snr < MCS[ri][3] ? 'dim' : '')))));
        NET.msg(L.explain, mcs ? `${mcs[1]}, code rate ${mcs[2]}` : 'Out of range', mcs ? `At ${d} m with ${walls} wall${walls === 1 ? '' : 's'}, the SNR is <b>${snr.toFixed(1)} dB</b>. The router and phone agree on <b>MCS ${mcs[0]}</b>: ${mcs[1]} carries ${Math.log2({ BPSK: 2, QPSK: 4, '16-QAM': 16, '64-QAM': 64, '256-QAM': 256, '1024-QAM': 1024 }[mcs[1]])} bits per sub-carrier per symbol, and code rate ${mcs[2]} means that fraction of the bits are data, the rest is error-correction. ` + (band === 5 && d > 25 ? 'Try the 2.4 GHz band: lower frequencies lose less energy over distance and through walls, but the channel is narrower.' : '') : 'The signal is below the noise needed even for the most robust modulation (BPSK 1/2). The phone would roam to another access point or fall back to mobile data.');
      }
      draw();
    }
  });
})();
