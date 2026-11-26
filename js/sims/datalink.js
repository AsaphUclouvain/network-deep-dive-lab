/* datalink.js — Layer 2: framing, error detection (parity/checksum/CRC), Hamming, sliding window ARQ */
(function () {
  'use strict';
  const { h, s, clear } = NET;

  // ---------- 1. Framing ----------
  NET.register({
    id: 'framing', cat: 'l2', icon: '🧱', title: 'Framing: byte & bit stuffing',
    desc: 'How does a receiver know where a frame starts and ends? Flag bytes with escape stuffing (PPP) and flag bits with bit stuffing (HDLC).',
    tags: 'framing flag byte stuffing escape bit stuffing hdlc ppp 01111110 delimiter',
    theory: '<p>The physical layer delivers a stream of bits. The data link layer must cut it into <b>frames</b>. Common methods:</p><p><b>Byte count</b>: a length field at the start. One corrupted length and the receiver loses sync for good.</p><p><b>Flag bytes with byte stuffing</b> (PPP): every frame starts and ends with a FLAG byte (0x7E). If FLAG or ESC (0x7D) appears in the data, the sender inserts an ESC before it (PPP also XORs the byte with 0x20; here we keep the simpler textbook version that only inserts ESC). The receiver removes every ESC and keeps the next byte as data.</p><p><b>Flag bits with bit stuffing</b> (HDLC, USB): the flag is 01111110. Whenever the sender has sent five 1s in a row, it inserts a 0. So six 1s in a row can only be a flag. The receiver deletes the 0 after any five 1s.</p><p>Ethernet uses yet another approach: a preamble and silence between frames (physical-layer coding violations in faster versions).</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const bytesIn = NET.input('41 7E 42 7D 43', { style: { width: '220px' } });
      const bitsIn = NET.input('0110111111111111110010', { style: { width: '260px' } });
      L.controls.append(h('div', { class: 'group' }, NET.field('Data bytes (hex)', bytesIn, 'The payload bytes in hexadecimal. 7E is the FLAG byte, 7D is ESC.')), h('div', { class: 'group' }, NET.field('Data bits', bitsIn, 'A payload as a bit string, for bit stuffing.')));
      [bytesIn, bitsIn].forEach(i => i.addEventListener('input', draw));
      const out = h('div'); L.stage.append(out);
      const cell = (t, cls, help) => h('span', { class: 'fcell ' + cls, title: help }, t);
      function draw() {
        clear(out);
        const bytes = bytesIn.value.trim().split(/[\s,]+/).filter(Boolean).map(x => parseInt(x, 16) & 255).filter(x => !isNaN(x));
        const stuffed = []; let ins = 0;
        bytes.forEach(b => { if (b === 0x7E || b === 0x7D) { stuffed.push(['7D', 'ins', 'ESC inserted by the sender']); ins++; } stuffed.push([NET.hex(b), b === 0x7E ? 'flagdata' : b === 0x7D ? 'escdata' : 'data', 'data byte']); });
        out.append(h('h5', { class: 'sub' }, 'Byte stuffing'),
          h('div', { class: 'frow' }, h('span', { class: 'flbl' }, 'Payload'), bytes.map(b => cell(NET.hex(b), b === 0x7E ? 'flagdata' : b === 0x7D ? 'escdata' : 'data'))),
          h('div', { class: 'frow' }, h('span', { class: 'flbl' }, 'On the wire'), cell('7E', 'flag', 'FLAG: start of frame'), stuffed.map(([t, c, hp]) => cell(t, c, hp)), cell('7E', 'flag', 'FLAG: end of frame')),
          h('p', { html: `The sender inserted <b>${ins}</b> ESC byte${ins === 1 ? '' : 's'} (shown in yellow). The receiver reads: FLAG = start; then for each byte, if it is ESC, drop it and take the next byte literally; a FLAG that is not preceded by ESC ends the frame. Overhead: ${2 + ins} bytes for ${bytes.length} bytes of data.` }));
        // bit stuffing
        const bits = bitsIn.value.replace(/[^01]/g, '');
        const outBits = []; let run = 0, insB = 0;
        for (const b of bits) { outBits.push([b, 'data']); run = b === '1' ? run + 1 : 0; if (run === 5) { outBits.push(['0', 'ins']); insB++; run = 0; } }
        // receiver destuffing
        const rx = []; run = 0; let skip = false;
        outBits.forEach(([b]) => { if (skip) { skip = false; run = 0; return; } rx.push(b); run = b === '1' ? run + 1 : 0; if (run === 5) skip = true; });
        out.append(h('h5', { class: 'sub' }, 'Bit stuffing (HDLC)'),
          h('div', { class: 'frow' }, h('span', { class: 'flbl' }, 'Payload'), [...bits].map(b => cell(b, 'bit'))),
          h('div', { class: 'frow' }, h('span', { class: 'flbl' }, 'On the wire'), [...'01111110'].map(b => cell(b, 'bit flag', 'flag')), outBits.map(([b, c]) => cell(b, 'bit ' + c, c === 'ins' ? 'stuffed 0: inserted after five 1s' : 'data')), [...'01111110'].map(b => cell(b, 'bit flag', 'flag'))),
          h('div', { class: 'frow' }, h('span', { class: 'flbl' }, 'Receiver gets'), [...rx.join('')].map(b => cell(b, 'bit'))),
          h('p', { html: `<b>${insB}</b> zero${insB === 1 ? '' : 's'} stuffed. Receiver output ${rx.join('') === bits ? '<span class="ok">matches the payload exactly</span>' : '<span class="bad">differs</span>'}. Inside the stuffed data, the longest run of 1s is ${Math.max(0, ...outBits.map(x => x[0]).join('').split('0').map(x => x.length))}: never six, so the flag pattern can only mean “frame boundary”.` }));
        NET.msg(L.explain, 'Try it', 'Type <code>7E</code> or <code>7D</code> in the bytes, or a long run of 1s in the bits. Hover a cell to see what it is. Yellow cells were added by the sender and are removed by the receiver.');
      }
      draw();
    }
  });

  // ---------- 2. Error detection ----------
  NET.register({
    id: 'crc', cat: 'l2', icon: '🧮', title: 'Error detection: parity, checksum, CRC',
    desc: 'Step through CRC polynomial long division bit by bit, then flip bits in the transmitted frame and see which errors parity, checksum and CRC catch.',
    tags: 'crc cyclic redundancy check polynomial generator parity checksum burst error detection xor',
    theory: '<p><b>Parity</b>: one extra bit makes the number of 1s even. It catches any odd number of flipped bits, misses any even number.</p><p><b>Internet checksum</b> (IP, TCP, UDP): add the data as 16-bit words in one\'s complement and send the complement of the sum. Cheap in software, but swapping two words is not detected.</p><p><b>CRC</b>: treat the bits as a polynomial with coefficients 0/1. With a generator G(x) of degree r, append r zero bits, divide by G using XOR (no carries), and send the remainder instead of the zeros. The receiver divides the whole frame by G: remainder 0 means “no error seen”. A good generator detects all single and double errors, every odd number of errors (if x+1 divides G), and <b>every burst of length ≤ r</b>. Ethernet and Wi-Fi use CRC-32.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const GENS = [['10011', 'x⁴+x+1 (CRC-4)'], ['1011', 'x³+x+1 (CRC-3)'], ['100000111', 'x⁸+x²+x+1 (CRC-8)']];
      const dIn = NET.input('1101011011', { style: { width: '160px' } });
      const gSel = NET.select(GENS, '10011', rebuild);
      dIn.addEventListener('change', rebuild);
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1, h('div', { class: 'group' }, NET.field('Data bits', dIn, 'The message to protect (press Enter after editing).'), NET.field('Generator', gSel, 'The CRC generator polynomial, written as bits from the highest power down.')));
      const P = NET.Player(g1, { render });
      const div = h('div'), tx = h('div');
      L.stage.append(div, tx);
      let data, gen, steps, codeword, flips = new Set();
      function rebuild() {
        data = dIn.value.replace(/[^01]/g, '') || '1'; gen = gSel.value; const r = gen.length - 1;
        let work = (data + '0'.repeat(r)).split('').map(Number); steps = [];
        steps.push({ work: work.slice(), pos: -1, msg: `Append <b>${r} zeros</b> (the degree of the generator) to the data. Now divide <b>${data}${'0'.repeat(r)}</b> by <b>${gen}</b> using XOR.` });
        for (let i = 0; i <= work.length - gen.length; i++) {
          if (work[i] === 1) { const before = work.slice(); for (let j = 0; j < gen.length; j++) work[i + j] ^= +gen[j]; steps.push({ work: work.slice(), before, pos: i, msg: `The leading bit at position ${i} is <b>1</b>: XOR the generator under it. (Like long division: the quotient gets a 1 here.)` }); }
          else steps.push({ work: work.slice(), pos: i, skip: true, msg: `Leading bit at position ${i} is <b>0</b>: the generator “does not go in”. The quotient gets a 0, nothing changes, shift right.` });
        }
        const rem = work.slice(-r).join(''); codeword = data + rem;
        steps.push({ work: work.slice(), pos: -2, rem, msg: `Done. The last ${r} bits are the <b>remainder ${rem}</b>. The sender transmits data + remainder = <b>${codeword}</b>. This codeword is exactly divisible by the generator. Now flip bits in the transmitted frame below to simulate noise.` });
        flips = new Set(); P.load(steps, 0); drawTx();
      }
      function render(st) {
        const r = gen.length - 1;
        const row = h('div', { class: 'crcrow' });
        st.work.forEach((b, i) => { let cls = 'cb'; if (i >= data.length) cls += ' rbit'; if (st.pos >= 0 && i >= st.pos && i < st.pos + gen.length) cls += st.skip ? ' gskip' : ' gon'; if (st.pos === -2 && i >= st.work.length - r) cls += ' remb'; row.appendChild(h('span', { class: cls }, b)); });
        const grow = h('div', { class: 'crcrow' });
        if (st.pos >= 0) { for (let i = 0; i < st.pos; i++) grow.appendChild(h('span', { class: 'cb ghost' }, '')); [...gen].forEach(b => grow.appendChild(h('span', { class: 'cb gen' + (st.skip ? ' gskip' : '') }, st.skip ? '0' : b))); }
        clear(div).append(h('h5', { class: 'sub' }, 'Long division by ' + gen + ' (XOR, no carries)'), st.before ? h('div', { class: 'crcrow' }, st.before.map((b, i) => h('span', { class: 'cb dim' + (i >= data.length ? ' rbit' : '') }, b))) : '', grow, row);
        NET.msg(L.explain, st.pos === -2 ? 'Remainder found' : 'Division step', st.msg);
      }
      function drawTx() {
        const recv = codeword.split('').map((b, i) => flips.has(i) ? 1 - +b : +b);
        // receiver CRC check
        const w = recv.slice(); for (let i = 0; i <= w.length - gen.length; i++) if (w[i]) for (let j = 0; j < gen.length; j++) w[i + j] ^= +gen[j];
        const remR = w.slice(-(gen.length - 1)).join(''); const crcOk = /^0+$/.test(remR);
        const parSent = [...codeword].filter(b => b === '1').length % 2; const parRecv = recv.filter(b => b).length % 2;
        const toBytes = bits => { const out = []; for (let i = 0; i < bits.length; i += 8) out.push(parseInt((bits.slice(i, i + 8).join ? bits.slice(i, i + 8).join('') : bits.slice(i, i + 8)).padEnd(8, '0'), 2)); return out; };
        const ckS = NET.inetSum(toBytes(codeword.split(''))), ckR = NET.inetSum(toBytes(recv));
        const row = h('div', { class: 'crcrow' });
        recv.forEach((b, i) => row.appendChild(h('span', { class: 'cb clickable' + (flips.has(i) ? ' flip' : '') + (i >= data.length ? ' rbit' : ''), title: 'Click to flip bit ' + i, 'data-help': 'Click to flip this bit (simulate noise on the line)', onclick: () => { flips.has(i) ? flips.delete(i) : flips.add(i); drawTx(); } }, b)));
        const n = flips.size; const span = n ? Math.max(...flips) - Math.min(...flips) + 1 : 0;
        const verdict = (ok, caught) => h('b', { class: n === 0 ? 'ok' : caught ? 'ok' : 'bad' }, n === 0 ? 'no error' : caught ? 'error detected' : 'MISSED');
        clear(tx).append(h('h5', { class: 'sub' }, 'Received frame — click bits to flip them (blue = CRC bits)'), row,
          NET.table(['Method', 'Check at receiver', 'Result'], [
            ['Parity (even)', `sent parity ${parSent}, received parity ${parRecv}`, verdict(null, parSent !== parRecv)],
            ['16-bit checksum', `0x${NET.hex(ckS, 4)} vs 0x${NET.hex(ckR, 4)}`, verdict(null, ckS !== ckR)],
            ['CRC ' + gen, 'remainder ' + remR, verdict(null, !crcOk)]]),
          h('p', { class: 'muted', html: n ? `${n} bit${n > 1 ? 's' : ''} flipped, burst length ${span}. ${span <= gen.length - 1 ? 'A burst no longer than the CRC degree (' + (gen.length - 1) + ') is always detected.' : 'Longer bursts are caught with high probability, but some patterns slip through: try flipping bits that form the generator pattern ' + gen + '.'}` : 'Flip one bit, then two, then try a burst.' }),
          NET.btn('Flip the generator pattern', 'Flip bits matching the generator pattern: an error that is itself a multiple of G is invisible to the CRC.', () => { flips = new Set(); [...gen].forEach((b, i) => { if (b === '1') flips.add(i + 1); }); drawTx(); }), ' ',
          NET.btn('Clear errors', 'Undo all flipped bits.', () => { flips = new Set(); drawTx(); }));
      }
      rebuild();
      return { destroy: () => P.destroy() };
    }
  });

  // ---------- 3. Hamming code ----------
  NET.register({
    id: 'hamming', cat: 'l2', icon: '🛠️', title: 'Hamming code: correcting errors',
    desc: 'Parity bits at positions 1, 2, 4, 8 each watch a set of positions. Flip any bit and the syndrome points straight at it.',
    tags: 'hamming code error correction fec parity syndrome distance (7,4) (15,11)',
    theory: '<p>Detecting errors means retransmitting. On noisy links (Wi-Fi, deep space, memory) it is better to <b>correct</b> them: forward error correction.</p><p>In a <b>Hamming code</b>, check bits sit at the power-of-two positions 1, 2, 4, 8… Check bit k covers every position whose binary number has bit k set (position 6 = 110 is covered by checks 2 and 4). Each check bit makes its group\'s parity even.</p><p>At the receiver, recompute every check. The failing checks, read as a binary number, form the <b>syndrome</b>: it is the position of the flipped bit. Syndrome 0 means no error.</p><p>The minimum <b>Hamming distance</b> between codewords is 3: one error can be corrected, but two errors produce a wrong “correction”. Adding an overall parity bit (SECDED) detects double errors.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const dIn = NET.input('1011', { style: { width: '140px' } });
      dIn.addEventListener('input', build);
      L.controls.append(h('div', { class: 'group' }, NET.field('Data bits (4 or 11)', dIn, 'Data to protect. 4 bits give a (7,4) code; up to 11 bits give (15,11).'), NET.btn('Clear errors', 'Remove all flipped bits.', () => { flips.clear(); draw(); })));
      const out = h('div'); L.stage.append(out);
      let code = [], flips = new Set(), m = 0;
      function build() {
        const d = (dIn.value.replace(/[^01]/g, '') || '1011').slice(0, 11);
        let r = 0; while ((1 << r) < d.length + r + 1) r++;
        m = d.length + r; code = new Array(m + 1).fill(0); let k = 0;
        for (let p = 1; p <= m; p++) if (p & (p - 1)) code[p] = +d[k++];
        for (let i = 0; i < r; i++) { const p = 1 << i; let par = 0; for (let q = 1; q <= m; q++) if ((q & p) && q !== p) par ^= code[q]; code[p] = par; }
        flips.clear(); draw();
      }
      function draw() {
        const recv = code.map((b, i) => flips.has(i) ? 1 - b : b);
        let syn = 0; const checks = [];
        for (let p = 1; p <= m; p <<= 1) { let par = 0; const cov = []; for (let q = 1; q <= m; q++) if (q & p) { par ^= recv[q]; cov.push(q); } checks.push({ p, cov, fail: par }); if (par) syn |= p; }
        const W = 60 + m * 46, svg = s('svg', { viewBox: `0 0 ${W} ${120 + checks.length * 30}`, class: 'diagram', style: { minWidth: Math.min(W, 560) + 'px', maxWidth: Math.round(W * 1.15) + 'px' } });
        for (let q = 1; q <= m; q++) {
          const x = 40 + (q - 1) * 46, isP = !(q & (q - 1));
          const g = s('g', { class: 'clickable', 'data-help': `Position ${q} (${NET.bin(q, 4)}): ${isP ? 'check bit' : 'data bit'}. Click to flip it.` });
          g.append(s('text', { x: x + 18, y: 16, 'text-anchor': 'middle', 'font-size': 10, fill: '#7d89a6' }, q), s('text', { x: x + 18, y: 28, 'text-anchor': 'middle', 'font-size': 9, fill: '#56607a', class: 'mono' }, NET.bin(q, 4)),
            s('rect', { x, y: 34, width: 36, height: 34, rx: 6, fill: flips.has(q) ? '#7a2530' : isP ? '#2a4c99' : '#1b2438', stroke: syn === q ? '#ffd166' : '#3a4a6e', 'stroke-width': syn === q ? 3 : 1.5 }),
            s('text', { x: x + 18, y: 57, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 700, fill: '#fff', class: 'mono' }, recv[q]),
            s('text', { x: x + 18, y: 82, 'text-anchor': 'middle', 'font-size': 9.5, fill: isP ? '#8fb3ff' : '#93a0bd' }, isP ? 'P' + q : 'D'));
          g.addEventListener('click', () => { flips.has(q) ? flips.delete(q) : flips.add(q); draw(); }); svg.appendChild(g);
        }
        checks.forEach((c, i) => {
          const y = 100 + i * 30;
          svg.appendChild(s('text', { x: 4, y: y + 4, 'font-size': 11, fill: c.fail ? '#ff6b6b' : '#38c793', 'font-weight': 600 }, 'P' + c.p));
          svg.appendChild(s('line', { x1: 40 + (c.cov[0] - 1) * 46 + 18, x2: 40 + (c.cov[c.cov.length - 1] - 1) * 46 + 18, y1: y, y2: y, stroke: c.fail ? '#ff6b6b55' : '#38c79355', 'stroke-width': 2 }));
          c.cov.forEach(q => svg.appendChild(s('circle', { cx: 40 + (q - 1) * 46 + 18, cy: y, r: 5, fill: c.fail ? '#ff6b6b' : '#38c793' })));
        });
        clear(out).append(svg, NET.table(['Check', 'Covers positions', 'Parity of received bits', 'Result'], checks.map(c => ['P' + c.p, c.cov.join(', '), c.fail, c.fail ? 'fails → add ' + c.p : 'ok']), (ri, ci) => ci === 3 && checks[ri].fail ? 'bad' : ''));
        const n = flips.size;
        let msg;
        if (!n) msg = `The codeword is <b>${code.slice(1).join('')}</b> (${m} bits for ${m - checks.length} data bits). All checks pass, syndrome = 0. <b>Click any bit</b> to flip it.`;
        else if (syn === 0) msg = 'Syndrome 0: the receiver thinks nothing is wrong. Several errors cancelled out: the code cannot even detect this pattern.';
        else if (n === 1) msg = `Failing checks: ${checks.filter(c => c.fail).map(c => 'P' + c.p).join(' + ')} = <b>${syn}</b>. The syndrome points at position <b>${syn}</b>, exactly the bit you flipped. The receiver flips it back and recovers the data without a retransmission.`;
        else msg = `Syndrome = <b>${syn}</b>${syn > m ? ' (no such position)' : ''}. With ${n} errors the receiver would “correct” position ${syn}${flips.has(syn) ? '' : ', which was not even damaged'}, making things worse. A Hamming code corrects only single errors.`;
        NET.msg(L.explain, n ? `${n} bit${n > 1 ? 's' : ''} flipped → syndrome ${syn}` : 'Codeword ready', msg);
      }
      build();
    }
  });

  // ---------- 4. Sliding window ARQ ----------
  function arq(proto, N, total, prop, timeout, lost) {
    const W = proto === 'sw' ? 1 : N;
    let t = 0, base = 0, next = 0, expected = 0, timer = null, ackN = 0;
    const attempts = {}, timers = {}, acked = new Set(), rbuf = new Set(), queue = [], inflight = [], snaps = [], delivered = [];
    let stats = { tx: 0, retx: 0, acks: 0 };
    while (t < 600) {
      const ev = [];
      inflight.filter(f => f.t1 === t).forEach(f => {
        if (f.lost) { ev.push(`${f.kind === 'D' ? 'Frame ' + f.seq : 'ACK ' + f.seq} is lost.`); return; }
        if (f.kind === 'D') {
          let ack = null;
          if (proto !== 'sr') {
            if (f.seq === expected) { delivered.push(f.seq); expected++; ev.push(`Receiver gets frame ${f.seq} in order: delivers it to the network layer.`); }
            else ev.push(`Receiver gets frame ${f.seq} but expects ${expected}: <b>discards</b> it${proto === 'gbn' ? ' (Go-Back-N keeps no buffer)' : ''}.`);
            if (expected > 0) ack = expected - 1;
          } else {
            if (f.seq >= expected && f.seq < expected + W) { rbuf.add(f.seq); ack = f.seq; const before = expected; while (rbuf.has(expected)) { rbuf.delete(expected); delivered.push(expected); expected++; } ev.push(expected > before ? `Receiver gets frame ${f.seq}: delivers ${before}${expected - 1 > before ? '–' + (expected - 1) : ''} in order.` : `Receiver gets frame ${f.seq} out of order: <b>buffers</b> it until ${expected} arrives.`); }
            else if (f.seq < expected) { ack = f.seq; ev.push(`Receiver gets a duplicate of frame ${f.seq}: re-acknowledges it.`); }
          }
          if (ack !== null) { const k = 'A' + (ackN++); inflight.push({ kind: 'A', seq: ack, t0: t, t1: t + prop, lost: lost.has(k), key: k }); stats.acks++; ev.push(`Receiver sends ACK ${ack}${proto === 'sr' ? '' : ' (cumulative: everything up to ' + ack + ')'}.`); }
        } else {
          if (proto !== 'sr') { if (f.seq >= base) { base = f.seq + 1; timer = base < next ? t + timeout : null; ev.push(`Sender gets ACK ${f.seq}: window slides, base = ${base}.`); } else ev.push(`Sender gets old ACK ${f.seq}: ignored.`); }
          else { acked.add(f.seq); delete timers[f.seq]; const b0 = base; while (acked.has(base)) base++; ev.push(`Sender gets ACK ${f.seq}` + (base > b0 ? `: window slides, base = ${base}.` : ': marks it, but waits for ' + base + ' before sliding.')); }
        }
      });
      if (proto !== 'sr') { if (timer !== null && t >= timer) { ev.push(`<b>Timeout</b> for frame ${base}: ${proto === 'gbn' ? 'go back and resend ' + base + '–' + (next - 1) : 'resend it'}.`); queue.length = 0; for (let q = base; q < next; q++) queue.push(q); timer = t + timeout; } }
      else Object.keys(timers).forEach(k => { if (t >= timers[k]) { ev.push(`<b>Timeout</b> for frame ${k}: resend only that frame.`); if (!queue.includes(+k)) queue.push(+k); timers[k] = t + timeout; } });
      let seq = null;
      while (queue.length && queue[0] < base) queue.shift();
      if (queue.length) seq = queue.shift();
      else if (next < base + W && next < total) seq = next++;
      if (seq !== null) {
        const a = attempts[seq] = (attempts[seq] || 0) + 1; const k = `D${seq}.${a}`;
        inflight.push({ kind: 'D', seq, t0: t, t1: t + prop, lost: lost.has(k), key: k, retx: a > 1 }); stats.tx++; if (a > 1) stats.retx++;
        if (proto !== 'sr') { if (timer === null) timer = t + timeout; } else timers[seq] = t + timeout;
        ev.push(`Sender transmits frame ${seq}${a > 1 ? ' again (retransmission)' : ''}.`);
      }
      snaps.push({ t, base, next, expected, buf: [...rbuf], delivered: delivered.length, ev, timer, timers: Object.assign({}, timers), acked: [...acked] });
      t++;
      if (base >= total && inflight.every(f => f.t1 < t)) break;
    }
    return { snaps, inflight, stats, T: t, W };
  }

  NET.register({
    id: 'arq', cat: 'l2', icon: '🪟', title: 'Sliding window: Stop-and-Wait, Go-Back-N, Selective Repeat',
    desc: 'A time-sequence diagram of frames and ACKs. Click any arrow to lose it and watch each protocol recover. Compare how much each one retransmits.',
    tags: 'arq stop and wait go back n selective repeat sliding window ack timeout retransmission pipelining bandwidth delay product',
    theory: '<p><b>Stop-and-Wait</b>: send one frame, wait for its ACK. Simple, but on a long link the sender is idle most of the time. Utilisation ≈ 1/(1 + 2·propagation/transmission time).</p><p><b>Pipelining</b>: allow up to <b>W</b> unacknowledged frames (the sending window). To keep the link busy, W must cover the round trip: W ≥ 1 + 2·(bandwidth-delay product in frames).</p><p><b>Go-Back-N</b>: the receiver only accepts frames in order and sends cumulative ACKs. On a timeout the sender resends <i>everything</i> from the lost frame on.</p><p><b>Selective Repeat</b>: the receiver buffers out-of-order frames and ACKs each one. Only the lost frames are resent. With k-bit sequence numbers, the window must be ≤ 2<sup>k−1</sup> to avoid confusing old and new frames (Go-Back-N allows 2<sup>k</sup>−1). Here frames are numbered 0, 1, 2… without wrapping to keep the picture readable.</p><p>TCP uses ideas from both: cumulative ACKs, plus selective acknowledgments (SACK) and a single retransmission timer.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let proto = 'gbn', N = 4, total = 8, prop = 4, timeout = 11; const lost = new Set(['D2.1']);
      const pSel = NET.select([['sw', 'Stop-and-Wait'], ['gbn', 'Go-Back-N'], ['sr', 'Selective Repeat']], proto, () => { proto = pSel.value; rebuild(); });
      const nS = NET.slider('Window', 1, 8, 1, N, 'Maximum number of frames sent but not yet acknowledged (ignored for Stop-and-Wait).', v => { N = v; rebuild(); });
      const dS = NET.slider('One-way delay', 1, 8, 1, prop, 'Time for a frame to reach the other side, in frame transmission times.', v => { prop = v; timeout = Math.max(timeout, 2 * v + 2); tS.value = timeout; rebuild(); });
      const tS = NET.slider('Timeout', 3, 24, 1, timeout, 'How long the sender waits for an ACK before retransmitting. Should be a bit more than the round trip (2 × delay + 1).', v => { timeout = v; rebuild(); });
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1, h('div', { class: 'group' }, NET.field('Protocol', pSel, 'Which ARQ protocol to simulate.'), nS, dS, tS,
        NET.btn('No losses', 'Remove every lost frame and ACK.', () => { lost.clear(); rebuild(); }), NET.btn('Random losses', 'Lose about 15% of frames and ACKs at random.', () => { lost.clear(); const r = NET.rand(Date.now()); for (let s2 = 0; s2 < total; s2++) { if (r() < 0.15) lost.add(`D${s2}.1`); if (r() < 0.1) lost.add('A' + s2); } rebuild(); })));
      const P = NET.Player(g1, { render }); P.setSpeed(500);
      const wrap = h('div', { class: 'dwrap' }), wbar = h('div'), stat = h('div');
      L.stage.append(wbar, wrap, stat);
      let R;
      function rebuild() { R = arq(proto, N, total, prop, timeout, lost); P.load(R.snaps, P.i && P.i < R.snaps.length ? P.i : R.snaps.length - 1); }
      function render(sn, i) {
        const dy = 15, top = 30, W = 760, SX = 140, RX = 620, H = top + (R.T + 1) * dy + 20;
        const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram', style: { minWidth: '560px' } });
        svg.append(s('text', { x: SX, y: 18, 'text-anchor': 'middle', 'font-size': 12, fill: '#cfd8ee', 'font-weight': 600 }, 'Sender'), s('text', { x: RX, y: 18, 'text-anchor': 'middle', 'font-size': 12, fill: '#cfd8ee', 'font-weight': 600 }, 'Receiver'),
          s('line', { x1: SX, x2: SX, y1: top, y2: H - 10, stroke: '#3a4a6e', 'stroke-width': 3 }), s('line', { x1: RX, x2: RX, y1: top, y2: H - 10, stroke: '#3a4a6e', 'stroke-width': 3 }));
        svg.appendChild(s('rect', { x: 0, y: top + sn.t * dy - 2, width: W, height: dy, fill: '#ffd16612' }));
        for (let tt = 0; tt <= R.T; tt += 5) svg.appendChild(s('text', { x: 8, y: top + tt * dy + 4, 'font-size': 9.5, fill: '#56607a' }, 't=' + tt));
        R.inflight.filter(f => f.t0 <= sn.t).forEach(f => {
          const D = f.kind === 'D'; const x0 = D ? SX : RX, x1 = D ? RX : SX, y0 = top + f.t0 * dy, y1 = top + f.t1 * dy;
          let frac = Math.min(1, (sn.t - f.t0 + 1) / (f.t1 - f.t0 + 1)); if (f.lost) frac = Math.min(frac, 0.55);
          const xe = x0 + (x1 - x0) * frac, ye = y0 + (y1 - y0) * frac;
          const col = D ? (f.retx ? '#ff9f43' : '#4f8cff') : '#38c793';
          const g = s('g', { class: 'clickable', 'data-help': `${D ? 'Frame ' + f.seq + (f.retx ? ' (retransmission)' : '') : 'ACK ' + f.seq}. Click to ${lost.has(f.key) ? 'let it arrive' : 'lose it'}.` });
          g.append(s('line', { x1: x0, y1: y0, x2: xe, y2: ye, stroke: 'transparent', 'stroke-width': 10 }), s('line', { x1: x0, y1: y0, x2: xe, y2: ye, stroke: col, 'stroke-width': 2, 'stroke-dasharray': f.lost ? '5 3' : null }));
          if (f.lost && frac >= 0.55) g.appendChild(s('text', { x: xe, y: ye + 5, 'text-anchor': 'middle', 'font-size': 15, fill: '#ff5d5d', 'font-weight': 700 }, '✕'));
          else if (frac >= 1) g.appendChild(s('circle', { cx: xe, cy: ye, r: 3, fill: col }));
          const lx = x0 + (x1 - x0) * 0.12, ly = y0 + (y1 - y0) * 0.12;
          g.appendChild(s('text', { x: D ? lx : lx, y: ly - 3, 'text-anchor': D ? 'start' : 'end', 'font-size': 10, fill: col, 'font-weight': 600 }, D ? 'F' + f.seq : 'A' + f.seq));
          g.addEventListener('click', () => { lost.has(f.key) ? lost.delete(f.key) : lost.add(f.key); rebuild(); });
          svg.appendChild(g);
        });
        clear(wrap).appendChild(svg);
        // window bar
        const bar = h('div', { class: 'wbar' });
        for (let q = 0; q < total; q++) {
          let cls = 'wcell'; let tip = '';
          if (q < sn.base || sn.acked.includes(q)) { cls += ' ackd'; tip = 'acknowledged'; } else if (q < sn.next) { cls += ' sent'; tip = 'sent, waiting for ACK'; } else if (q < sn.base + R.W) { cls += ' usable'; tip = 'inside the window: may be sent now'; } else tip = 'outside the window: must wait';
          if (q >= sn.base && q < sn.base + R.W) cls += ' inwin';
          bar.appendChild(h('span', { class: cls, title: 'Frame ' + q + ': ' + tip }, q));
        }
        const rbar = h('div', { class: 'wbar' });
        for (let q = 0; q < total; q++) rbar.appendChild(h('span', { class: 'wcell' + (q < sn.expected ? ' ackd' : sn.buf.includes(q) ? ' sent' : '') + (q >= sn.expected && q < sn.expected + (proto === 'sr' ? R.W : 1) ? ' inwin' : ''), title: q < sn.expected ? 'delivered' : sn.buf.includes(q) ? 'buffered out of order' : 'not received' }, q));
        clear(wbar).append(h('div', { class: 'wrows' }, h('span', { class: 'muted' }, 'Sender window'), bar, h('span', { class: 'muted' }, 'Receiver'), rbar),
          h('div', { class: 'legend' }, h('span', null, h('i', { style: { background: '#2f6f55' } }), 'acknowledged / delivered'), h('span', null, h('i', { style: { background: '#2a4c99' } }), 'sent / buffered'), h('span', null, h('i', { style: { background: 'transparent', border: '2px solid #ffd166' } }), 'window'), h('span', null, h('i', { style: { background: '#4f8cff' } }), 'frame'), h('span', null, h('i', { style: { background: '#ff9f43' } }), 'retransmission'), h('span', null, h('i', { style: { background: '#38c793' } }), 'ACK')));
        const idealT = proto === 'sw' ? total * (2 * prop + 1) : total + 2 * prop;
        clear(stat).append(NET.table(['Frames to send', 'Transmissions', 'Retransmissions', 'ACKs', 'Total time', 'Link utilisation'], [[total, R.stats.tx, R.stats.retx, R.stats.acks, R.T + ' slots', Math.round(total / R.T * 100) + '%']]),
          h('p', { class: 'muted' }, `Without losses this setup would need about ${idealT} slots. ` + (proto !== 'sw' && N < 2 * prop + 1 ? `The window (${N}) is smaller than one round trip (${2 * prop + 1} frames), so the sender stalls even without losses.` : '')));
        NET.msg(L.explain, `t = ${sn.t}`, sn.ev.length ? sn.ev.join('<br>') : 'Nothing happens in this slot: frames are in flight.');
      }
      rebuild();
      return { destroy: () => P.destroy() };
    }
  });
})();
