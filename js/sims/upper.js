/* upper.js — Layers 5–7: session (keep-alive, cookies/sessions, checkpointing), presentation (encoding, compression, crypto, TLS), application (DNS, HTTP, e-mail) */
(function () {
  'use strict';
  const { h, s, clear } = NET;
  const seq = (...a) => NET.seqDiagram(...a);

  // ======================= LAYER 5 =======================
  NET.register({
    id: 'session', cat: 'l5', icon: '🔁', title: 'Sessions: one connection or many, and staying logged in',
    desc: 'HTTP/1.0 (a new TCP connection per object), keep-alive, and HTTP/2 multiplexing on a timeline. Then see how a session cookie makes a stateless protocol remember you.',
    tags: 'session layer keep-alive persistent connection http/1.0 http/1.1 http/2 multiplexing cookie session id stateless login dialogue control',
    theory: '<p>The OSI <b>session layer</b> was meant to manage dialogues: who talks when, grouping exchanges, and resuming after a failure. In the Internet these jobs are done by applications and libraries. Two important examples:</p><p><b>Connection reuse</b>: HTTP/1.0 opened a new TCP connection for every object (paying the handshake and slow start each time). HTTP/1.1 <b>keep-alive</b> reuses one connection for many requests, one after the other. HTTP/2 <b>multiplexes</b> many requests as interleaved streams over one connection.</p><p><b>Application sessions</b>: HTTP is stateless. After you log in, the server creates a <b>session</b> (an entry in its store) and gives your browser a random <b>session ID</b> in a cookie. The browser sends it back with every request, so the server knows it is you. TLS also has sessions: <b>session resumption</b> skips most of the handshake on reconnect.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let mode = 'h10', objs = 4;
      const mS = NET.select([['h10', 'HTTP/1.0: new connection per object'], ['h11', 'HTTP/1.1 keep-alive'], ['h2', 'HTTP/2 multiplexing']], mode, () => { mode = mS.value; draw(); });
      const oS = NET.slider('Objects on the page', 1, 8, 1, objs, 'How many files the page needs (HTML, images, CSS…).', v => { objs = v; draw(); });
      L.controls.append(h('div', { class: 'group' }, NET.field('Connection use', mS, 'How the browser uses TCP connections.'), oS));
      const out = h('div'), ck = h('div');
      L.stage.append(out, ck);
      function draw() {
        const M = []; let t = 0; const C = { syn: '#ffc145', req: '#4f8cff', resp: '#38c793' };
        const hs = () => { M.push({ from: 'C', t0: t, t1: t + 1, label: 'SYN', color: C.syn }, { from: 'S', t0: t + 1, t1: t + 2, label: 'SYN-ACK', color: C.syn }); t += 2; };
        if (mode === 'h10') for (let i = 0; i < objs; i++) { hs(); M.push({ from: 'C', t0: t, t1: t + 1, label: `ACK + GET obj${i}`, color: C.req }, { from: 'S', t0: t + 1, t1: t + 2, label: `200 obj${i}, FIN`, color: C.resp }); t += 2.3; }
        else if (mode === 'h11') { hs(); for (let i = 0; i < objs; i++) { M.push({ from: 'C', t0: t, t1: t + 1, label: `GET obj${i}`, color: C.req }, { from: 'S', t0: t + 1, t1: t + 2, label: `200 obj${i}`, color: C.resp }); t += 2; } }
        else { hs(); M.push({ from: 'C', t0: t, t1: t + 1, label: 'GET obj0 (stream 1)', color: C.req }, { from: 'S', t0: t + 1, t1: t + 2, label: '200 obj0', color: C.resp }); t += 2; for (let i = 1; i < objs; i++) M.push({ from: 'C', t0: t + (i - 1) * 0.25, t1: t + 1 + (i - 1) * 0.25, label: i === 1 ? `GET obj1…${objs - 1} (streams)` : '', color: C.req }); t += 1 + (objs - 2) * 0.25; for (let i = 1; i < objs; i++) M.push({ from: 'S', t0: t + (i - 1) * 0.25, t1: t + 1 + (i - 1) * 0.25, label: i === 1 ? 'frames of obj1… interleaved' : '', color: C.resp }); t += 1 + (objs - 2) * 0.25; }
        M.forEach(m => { if (!m.label) m.label = ' '; });
        const rtts = Math.max(...M.map(m => m.t1)) / 2;
        clear(out).append(seq(M, { dy: 22 }), NET.table(['Mode', 'TCP handshakes', 'Time until the last object (RTTs)'], [['HTTP/1.0', objs, (objs * 2 + 0.15 * (objs - 1)).toFixed(1)], ['HTTP/1.1 keep-alive', 1, (1 + objs).toFixed(1)], ['HTTP/2', 1, (objs > 1 ? 3 + (objs - 2) * 0.125 : 2).toFixed(1)]], ri => ['h10', 'h11', 'h2'][ri] === mode ? 'hi' : ''));
        NET.msg(L.explain, mS.selectedOptions[0].text, mode === 'h10' ? `Every object pays a full TCP handshake (1 RTT) plus the request (1 RTT): ${objs} objects ≈ ${objs * 2} RTTs. Browsers used to open 6 parallel connections to hide this.` : mode === 'h11' ? 'One handshake, then requests one after the other on the same connection. Faster, but each request waits for the previous response (head-of-line blocking at the HTTP level).' : 'After the HTML, the browser sends all remaining requests at once as separate <b>streams</b>; the server interleaves their frames on one connection. The page needs about 3 RTTs whatever the number of objects.');
        // cookie demo
        clear(ck).append(h('h5', { class: 'sub' }, 'How a session survives across requests (cookies)'), seq([
          { from: 'C', t0: 0, t1: 1, label: 'POST /login user=swampi&pass=•••', color: '#4f8cff' },
          { from: 'S', t0: 1, t1: 2, label: '200 OK  Set-Cookie: sid=9f3a…; HttpOnly; Secure', color: '#38c793' },
          { from: 'C', t0: 2.4, t1: 3.4, label: 'GET /account  Cookie: sid=9f3a…', color: '#4f8cff' },
          { from: 'S', t0: 3.4, t1: 4.4, label: '200 OK  (sessions[9f3a] = swampi)', color: '#38c793' },
          { from: 'C', t0: 4.8, t1: 5.8, label: 'POST /logout  Cookie: sid=9f3a…', color: '#4f8cff' },
          { from: 'S', t0: 5.8, t1: 6.8, label: 'delete sessions[9f3a]; Set-Cookie: sid=; Max-Age=0', color: '#ff5d8f' }], { left: 'Browser', right: 'Web server', dy: 26 }),
          h('p', { class: 'muted' }, 'Each HTTP request is independent; the session ID in the cookie is what links them. HttpOnly hides it from JavaScript, Secure sends it only over HTTPS. Steal the cookie and you steal the session, which is why it must be long and random.'));
      }
      draw();
    }
  });

  NET.register({
    id: 'checkpoint', cat: 'l5', icon: '📌', title: 'Checkpoints & resuming a transfer',
    desc: 'Download a large file over a flaky connection. Without checkpoints a drop restarts from zero; with synchronisation points (or HTTP Range requests) it resumes where it stopped.',
    tags: 'session layer synchronization point checkpoint resume range request 206 partial content dialogue',
    theory: '<p>A classic OSI session-layer service is <b>synchronisation</b>: insert checkpoints into a long transfer so that after a crash, both sides roll back only to the last confirmed checkpoint instead of starting over.</p><p>On the Web the same idea appears as <b>HTTP range requests</b>: the client asks <code>Range: bytes=600000-</code> and the server replies <code>206 Partial Content</code> with only the missing part. Download managers, video players and software updaters all depend on it.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let interval = 200, seed = 2;
      const iS = NET.slider('Checkpoint every', 0, 500, 50, interval, 'Kilobytes between checkpoints. 0 = no checkpoints at all.', v => { interval = v; draw(); }, ' kB');
      L.controls.append(h('div', { class: 'group' }, iS, NET.btn('New random failures', 'Place the connection drops at different moments.', () => { seed++; draw(); })));
      const out = h('div'); L.stage.append(out);
      function draw() {
        const SIZE = 1000, r = NET.rand(seed * 13); const fails = [0.27, 0.58, 0.83].map(f => Math.round((f + (r() - 0.5) * 0.1) * SIZE));
        let pos = 0, sent = 0, ck = 0, fi = 0; const segs = [];
        while (pos < SIZE && sent < 6000) {
          const nextFail = fi < fails.length ? fails[fi] : Infinity;
          if (nextFail > pos && nextFail < SIZE) { segs.push([pos, nextFail, 'ok']); sent += nextFail - pos; const back = interval ? Math.floor(nextFail / interval) * interval : 0; segs.push([back, nextFail, 'lost']); pos = back; fi++; }
          else { segs.push([pos, SIZE, 'ok']); sent += SIZE - pos; pos = SIZE; }
        }
        const W = 760, svg = s('svg', { viewBox: `0 0 ${W} ${40 + segs.length * 24}`, class: 'diagram' });
        const X = v => 80 + v / SIZE * 660;
        if (interval) for (let c = interval; c < SIZE; c += interval) svg.appendChild(s('line', { x1: X(c), x2: X(c), y1: 10, y2: 30 + segs.length * 24, stroke: '#c77dff55', 'stroke-dasharray': '3 3' }));
        let row = 0; segs.forEach(([a, b, k]) => { if (k === 'ok') { svg.append(s('text', { x: 6, y: 30 + row * 24, 'font-size': 10.5, fill: '#93a0bd' }, 'attempt ' + (Math.floor(row / 1) + 1)), s('rect', { x: X(a), y: 18 + row * 24, width: X(b) - X(a), height: 16, rx: 3, fill: '#38c793' })); } else { svg.append(s('rect', { x: X(a), y: 18 + (row - 1) * 24, width: X(b) - X(a), height: 16, rx: 3, fill: '#ff5d5d88' }), s('text', { x: X(b) + 4, y: 30 + (row - 1) * 24, 'font-size': 12, fill: '#ff5d5d' }, '⚡')); row--; } row++; });
        clear(out).append(h('h5', { class: 'sub' }, '1000 kB download, connection drops 3 times (red = data that must be sent again)'), svg, NET.table(['Checkpoint interval', 'kB sent in total', 'Wasted'], [[interval ? interval + ' kB' : 'none', sent, (sent - SIZE) + ' kB (' + Math.round((sent - SIZE) / SIZE * 100) + '%)']]),
          h('p', { class: 'muted', html: 'Resuming with HTTP: <code>GET /file.iso</code> + <code>Range: bytes=' + (interval ? Math.floor(fails[0] / interval) * interval * 1000 : 0) + '-</code> → <code>206 Partial Content</code>.' }));
        NET.msg(L.explain, interval ? `Checkpoints every ${interval} kB` : 'No checkpoints', interval ? `After each drop, both sides agree to restart from the last checkpoint (purple lines), so at most ${interval} kB is resent per failure. Smaller intervals waste less on failure, but each checkpoint costs an exchange.` : 'Every drop throws away everything received so far: the transfer restarts from byte 0 each time.');
      }
      draw();
    }
  });

  // ======================= LAYER 6 =======================
  NET.register({
    id: 'encoding', cat: 'l6', icon: '🔤', title: 'Data representation: encodings, byte order, Base64',
    desc: 'Type text and see it as ASCII, UTF-8 and UTF-16 bytes, a number in big-endian vs little-endian, Base64, and the same record as JSON vs a compact binary format.',
    tags: 'presentation layer encoding ascii utf-8 utf-16 unicode endianness network byte order base64 json serialization asn.1 protobuf',
    theory: '<p>Two computers may represent data differently. The <b>presentation layer</b>\'s job is to agree on a common representation on the wire.</p><p><b>Text</b>: ASCII uses 7 bits for English. <b>UTF-8</b> encodes any Unicode character in 1–4 bytes and is backwards compatible with ASCII; it is the encoding of the Web.</p><p><b>Byte order</b>: x86 and ARM store integers <b>little-endian</b> (lowest byte first). Network protocols use <b>big-endian</b> (“network byte order”), hence <code>htons()</code> / <code>ntohl()</code> in C.</p><p><b>Base64</b> turns arbitrary bytes into 64 safe characters (6 bits each), so binary data can travel inside text formats like e-mail or JSON. It costs 33% more space.</p><p><b>Serialization</b>: JSON is readable but verbose; binary formats (ASN.1, Protocol Buffers) are compact and need a shared schema.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const tIn = NET.input('Café €5 🚀', { style: { width: '200px' } }), nIn = NET.input('443', { style: { width: '100px' } });
      tIn.addEventListener('input', draw); nIn.addEventListener('input', draw);
      L.controls.append(h('div', { class: 'group' }, NET.field('Text', tIn, 'Any text, including accents and emoji.'), NET.field('Integer (32-bit)', nIn, 'A number to show in both byte orders.')));
      const out = h('div'); L.stage.append(out);
      function draw() {
        const t = tIn.value; const u8 = NET.utf8(t);
        const chars = [...t];
        const rows = chars.map(c => { const cp = c.codePointAt(0); const b = NET.utf8(c); const u16 = []; for (let i = 0; i < c.length; i++) { const x = c.charCodeAt(i); u16.push(NET.hex(x >> 8), NET.hex(x & 255)); } return [c, 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'), cp < 128 ? NET.hex(cp) : '— (not ASCII)', b.map(x => NET.hex(x)).join(' '), b.map(x => NET.bin(x)).join(' '), u16.join(' ')]; });
        const n = (+nIn.value >>> 0); const be = NET.u32(n);
        const b64 = btoa(String.fromCharCode(...u8));
        const rec = { id: 1234, name: 'Swampi', online: true };
        const json = JSON.stringify(rec); const bin = [0x08, 0xd2, 0x09, 0x12, 0x06, ...NET.utf8('Swampi'), 0x18, 0x01];
        clear(out).append(h('h5', { class: 'sub' }, 'Character by character'), NET.table(['Char', 'Unicode', 'ASCII', 'UTF-8 bytes', 'UTF-8 bits', 'UTF-16 (big-endian)'], rows, (ri, ci) => ci === 4 ? 'mono' : ''),
          h('p', { class: 'muted', html: `UTF-8 total: <b>${u8.length} bytes</b> for ${chars.length} characters. Leading bits tell the length: 0xxxxxxx = 1 byte, 110xxxxx = start of 2, 1110xxxx = 3, 11110xxx = 4; continuation bytes start with 10.` }),
          h('h5', { class: 'sub' }, `The integer ${n} in memory`), NET.table(['Order', 'Byte 0', 'Byte 1', 'Byte 2', 'Byte 3', 'Used by'], [['Big-endian (network order)', ...be.map(x => NET.hex(x)), 'TCP/IP headers, Java'], ['Little-endian', ...be.slice().reverse().map(x => NET.hex(x)), 'x86, ARM CPUs']]),
          h('h5', { class: 'sub' }, 'Base64 of the UTF-8 bytes'), h('div', { class: 'bits' }, b64), h('p', { class: 'muted' }, `${u8.length} bytes → ${b64.length} characters. Every 3 bytes (24 bits) become 4 characters of 6 bits; '=' pads the end.`),
          h('h5', { class: 'sub' }, 'Same record, two serializations'), NET.table(['Format', 'Bytes on the wire', 'Size'], [['JSON (text)', json, json.length + ' B'], ['Protocol Buffers (binary)', bin.map(x => NET.hex(x)).join(' '), bin.length + ' B']]));
        NET.msg(L.explain, 'Same data, different bytes', `“${t}” is ${chars.length} characters but ${u8.length} bytes in UTF-8. Both ends must agree on the encoding, or “é” arrives as “Ã©” (UTF-8 read as Latin-1, a classic bug). HTTP announces it with <code>Content-Type: text/html; charset=UTF-8</code>.`);
      }
      draw();
    }
  });

  NET.register({
    id: 'huffman', cat: 'l6', icon: '🗜️', title: 'Compression: Huffman coding',
    desc: 'Build a Huffman tree from your text step by step. Frequent symbols get short codes, rare ones long codes. Compare the result with 8 bits per character.',
    tags: 'presentation compression huffman entropy prefix code gzip deflate brotli lossless',
    theory: '<p>Compression makes data smaller before it is sent: HTTP announces <code>Content-Encoding: gzip</code> or <code>br</code>. <b>Lossless</b> compression (gzip, Brotli) returns the exact original; <b>lossy</b> (JPEG, video codecs) throws away details the eye or ear won\'t miss.</p><p><b>Huffman coding</b> gives each symbol a bit string whose length depends on its frequency. Repeatedly merge the two least frequent nodes into a parent until one tree remains; left = 0, right = 1. No code is the prefix of another, so the receiver can decode without separators.</p><p>The <b>entropy</b> H = −Σ p·log₂ p is the theoretical minimum average bits per symbol; Huffman is always within 1 bit of it. DEFLATE (gzip, PNG) combines Huffman with LZ77, which replaces repeated strings by back-references.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const tIn = NET.input('abracadabra alakazam', { style: { width: '260px' } });
      tIn.addEventListener('change', build);
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1, h('div', { class: 'group' }, NET.field('Text', tIn, 'Text to compress (press Enter to rebuild).')));
      const P = NET.Player(g1, { render }); P.setSpeed(900);
      const wrap = h('div', { class: 'dwrap' }), tb = h('div');
      L.stage.append(wrap, tb);
      let steps = [], text = '';
      function build() {
        text = tIn.value || 'a'; const f = {}; [...text].forEach(c => f[c] = (f[c] || 0) + 1);
        let id = 0; let nodes = Object.entries(f).map(([c, n]) => ({ c, n, id: id++ })).sort((a, b) => a.n - b.n || (a.c < b.c ? -1 : 1));
        steps = [{ forest: nodes.slice(), msg: `Count each symbol: ${nodes.length} distinct symbols in ${text.length} characters. Each starts as its own one-node tree, sorted by frequency.` }];
        while (nodes.length > 1) { const [a, b] = nodes.splice(0, 2); const p = { n: a.n + b.n, l: a, r: b, id: id++ }; nodes.push(p); nodes.sort((x, y) => x.n - y.n || x.id - y.id); steps.push({ forest: nodes.slice(), merged: p.id, msg: `Take the two least frequent trees (${lab(a)}: ${a.n}, ${lab(b)}: ${b.n}) and join them under a new node of weight <b>${p.n}</b>.` }); }
        steps.push({ forest: nodes.slice(), done: true, msg: 'One tree remains. Reading the path from the root, left = 0, right = 1, gives each symbol its code. Frequent symbols sit near the root.' });
        P.load(steps, 0);
      }
      const lab = n => n.c != null ? `“${n.c === ' ' ? '␣' : n.c}”` : 'subtree';
      function render(st) {
        // layout each tree
        const trees = st.forest; let x = 0; const placed = []; const edges = [];
        const depth = n => n.l ? 1 + Math.max(depth(n.l), depth(n.r)) : 0;
        const md = Math.max(...trees.map(depth));
        function place(n, d) { if (!n.l) { n._x = x++; n._d = d; placed.push(n); return; } place(n.l, d + 1); place(n.r, d + 1); n._x = (n.l._x + n.r._x) / 2; n._d = d; placed.push(n); edges.push([n, n.l, '0'], [n, n.r, '1']); }
        trees.forEach(t => { place(t, 0); x += 0.6; });
        const W = Math.max(760, x * 46 + 40), H = 60 + md * 62 + 40;
        const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram', style: { minWidth: Math.min(W, 900) + 'px' } });
        const sc = (W - 40) / Math.max(1, x); const P2 = n => [20 + n._x * sc + sc / 2, 30 + n._d * 62];
        edges.forEach(([a, b, l]) => { const [x1, y1] = P2(a), [x2, y2] = P2(b); svg.append(s('line', { x1, y1, x2, y2, stroke: '#4a5a80', 'stroke-width': 2 }), s('text', { x: (x1 + x2) / 2 + (l === '0' ? -8 : 8), y: (y1 + y2) / 2, 'text-anchor': 'middle', 'font-size': 11, fill: '#ffd98a', 'font-weight': 700 }, l)); });
        placed.forEach(n => { const [cx, cy] = P2(n); svg.append(s('circle', { cx, cy, r: 17, fill: n.id === st.merged ? '#5c4a12' : n.c != null ? '#2a4c99' : '#1b2438', stroke: n.id === st.merged ? '#ffd166' : '#3a4a6e', 'stroke-width': 2 }), s('text', { x: cx, y: cy + (n.c != null ? -1 : 4), 'text-anchor': 'middle', 'font-size': 12, fill: '#fff', 'font-weight': 700 }, n.c != null ? (n.c === ' ' ? '␣' : n.c) : n.n)); if (n.c != null) svg.appendChild(s('text', { x: cx, y: cy + 11, 'text-anchor': 'middle', 'font-size': 9, fill: '#cfd8ee' }, n.n)); });
        clear(wrap).appendChild(svg);
        clear(tb);
        if (st.done) {
          const codes = {}; (function walk(n, p) { if (!n.l) { codes[n.c] = p || '0'; return; } walk(n.l, p + '0'); walk(n.r, p + '1'); })(trees[0], '');
          const f = {}; [...text].forEach(c => f[c] = (f[c] || 0) + 1);
          const bits = [...text].reduce((a, c) => a + codes[c].length, 0); const H = -Object.values(f).reduce((a, n) => a + n / text.length * Math.log2(n / text.length), 0);
          tb.append(NET.table(['Symbol', 'Count', 'Code', 'Bits'], Object.entries(codes).sort((a, b) => f[b[0]] - f[a[0]]).map(([c, code]) => [c === ' ' ? '␣ (space)' : c, f[c], code, f[c] * code.length])),
            h('div', { class: 'kv' }, h('span', null, 'Original (8 bits/char)'), h('b', null, text.length * 8 + ' bits'), h('span', null, 'Huffman'), h('b', { class: 'ok' }, bits + ' bits (' + (bits / text.length).toFixed(2) + ' bits/char, ' + Math.round(100 - bits / text.length / 8 * 100) + '% smaller)'), h('span', null, 'Entropy limit'), h('b', null, H.toFixed(2) + ' bits/char')),
            h('h5', { class: 'sub' }, 'Encoded bit stream'), h('div', { class: 'bits' }, [...text].map(c => codes[c]).join(' ')));
        }
        NET.msg(L.explain, st.done ? 'Codes assigned' : 'Building the tree', st.msg);
      }
      build();
      return { destroy: () => P.destroy() };
    }
  });

  // --- tiny RSA / DH with small numbers ---
  const modpow = (b, e, m) => { let r = 1n; b = BigInt(b) % BigInt(m); e = BigInt(e); m = BigInt(m); while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return Number(r); };
  NET.register({
    id: 'crypto', cat: 'l6', icon: '🔑', title: 'Cryptography basics: symmetric, RSA, Diffie-Hellman',
    desc: 'Encrypt with a shared key, then see why public-key crypto is needed: toy RSA with small primes, and two parties agreeing on a secret over a public channel with Diffie-Hellman.',
    tags: 'presentation encryption symmetric aes asymmetric public key rsa diffie-hellman key exchange modular exponentiation eavesdropper',
    theory: '<p><b>Symmetric</b> ciphers (AES, ChaCha20) use the same key to encrypt and decrypt. They are fast, but both sides must already share the key.</p><p><b>Public-key</b> crypto solves that. <b>RSA</b>: pick primes p, q; n = p·q; choose e; compute d with e·d ≡ 1 mod (p−1)(q−1). Public key (e, n), private key d. Encrypt c = m<sup>e</sup> mod n, decrypt m = c<sup>d</sup> mod n. Security rests on the difficulty of factoring n (real keys: 2048+ bits).</p><p><b>Diffie-Hellman</b>: public g and p. Alice picks secret a, sends A = g<sup>a</sup> mod p; Bob picks b, sends B = g<sup>b</sup> mod p. Both compute g<sup>ab</sup> mod p. An eavesdropper sees g, p, A, B but cannot compute the secret (discrete logarithm problem). TLS 1.3 uses DH (on elliptic curves) to agree on the symmetric key, and signatures to authenticate. <i>The numbers here are tiny on purpose; they are trivially breakable.</i></p>',
    mount(el) {
      const L = NET.layout(el, this);
      let a = 6, b = 15; const p = 23, g = 5;
      const aS = NET.slider('Alice’s secret a', 2, 22, 1, a, 'Alice’s private number, never sent.', v => { a = v; draw(); });
      const bS = NET.slider('Bob’s secret b', 2, 22, 1, b, 'Bob’s private number, never sent.', v => { b = v; draw(); });
      const mIn = NET.input('HI', { style: { width: '80px' } }); mIn.addEventListener('input', draw);
      L.controls.append(h('div', { class: 'group' }, aS, bS), h('div', { class: 'group' }, NET.field('Message for RSA', mIn, 'A short message; each character is encrypted separately with toy RSA.')));
      const out = h('div'); L.stage.append(out);
      function draw() {
        const A = modpow(g, a, p), B = modpow(g, b, p), sA = modpow(B, a, p), sB = modpow(A, b, p);
        const D = NET.Diagram(760, 210, { minWidth: 620 });
        D.node({ id: 'al', x: 20, y: 60, w: 170, h: 110, icon: '👩', label: 'Alice', sub: `secret a = ${a}` });
        D.node({ id: 'bo', x: 570, y: 60, w: 170, h: 110, icon: '🧑', label: 'Bob', sub: `secret b = ${b}` });
        D.node({ id: 'ev', x: 305, y: 8, w: 150, h: 54, label: '🕵️ Eve listens', sub: `sees p=${p}, g=${g}, A=${A}, B=${B}`, subfs: 9.5 });
        D.wire({ id: 'ab', a: 'al', b: 'bo', pts: [[190, 100], [570, 100]], color: '#4f8cff', label: `A = ${g}^${a} mod ${p} = ${A}  →`, labelDy: -8 });
        D.wire({ id: 'ba', a: 'bo', b: 'al', pts: [[570, 140], [190, 140]], color: '#38c793', label: `←  B = ${g}^${b} mod ${p} = ${B}`, labelDy: 18 });
        D.wire({ id: 'tap', a: 'ev', b: 'ab', pts: [[380, 62], [380, 100]], color: '#ff5d5d', dash: '3 4' }); D.dot(380, 100, '#ff5d5d');
        D.text(105, 192, `B^a mod p = ${B}^${a} mod ${p} = ${sA}`, { 'text-anchor': 'middle', fill: '#ffd98a', 'font-size': 11.5 });
        D.text(655, 192, `A^b mod p = ${A}^${b} mod ${p} = ${sB}`, { 'text-anchor': 'middle', fill: '#ffd98a', 'font-size': 11.5 });
        // brute force by Eve
        let found = []; for (let x = 1; x < p; x++) if (modpow(g, x, p) === A) found.push(x);
        // RSA toy: p=61 q=53 n=3233 e=17 d=2753
        const n = 3233, e = 17, d = 2753; const msg = (mIn.value || 'HI').slice(0, 8);
        const rows = [...msg].map(c => { const m = c.charCodeAt(0) % n; const cc = modpow(m, e, n); return [c, m, `${m}^${e} mod ${n} = ${cc}`, `${cc}^${d} mod ${n} = ${modpow(cc, d, n)}`, String.fromCharCode(modpow(cc, d, n))]; });
        const key = sA; const sym = [...msg].map(c => NET.hex(c.charCodeAt(0) ^ (key * 7 & 255))).join(' ');
        clear(out).append(h('h5', { class: 'sub' }, `Diffie-Hellman with p = ${p}, g = ${g}`), D.svg, h('p', { html: `Both get <b>${sA}</b> without ever sending it. Eve sees A = ${A}; to find a she must solve ${g}<sup>x</sup> mod ${p} = ${A}. With p = ${p} she just tries every x (answers: ${found.join(', ')}). With a 2048-bit p, or a 256-bit elliptic curve, that search is hopeless.` }),
          h('h5', { class: 'sub' }, 'Use the shared secret as a symmetric key'), h('p', { html: `XOR each byte of “${msg}” with a key derived from ${sA}: <code>${sym}</code>. Bob XORs again with the same key to decrypt. (Real TLS feeds the DH secret into a key-derivation function and uses AES-GCM.)` }),
          h('h5', { class: 'sub' }, 'Toy RSA: p = 61, q = 53, n = 3233, e = 17, d = 2753'), NET.table(['Char', 'm', 'Encrypt with public (e, n)', 'Decrypt with private d', 'Result'], rows),
          h('p', { class: 'muted' }, 'Anyone can encrypt with the public key; only the holder of d can decrypt. Reversed (“encrypt” with d), it becomes a signature anyone can verify with e: that is how a server proves its identity in TLS.'));
        NET.msg(L.explain, 'Shared secret: ' + sA, `Alice computes ${B}<sup>${a}</sup> mod ${p} and Bob computes ${A}<sup>${b}</sup> mod ${p}: both equal g<sup>ab</sup> mod p = <b>${sA}</b>. Move the sliders: the public values change, and the two sides always agree.`);
      }
      draw();
    }
  });

  NET.register({
    id: 'tls', cat: 'l6', icon: '🔒', title: 'TLS 1.3 handshake',
    desc: 'The full TLS 1.3 handshake message by message: key shares, certificate, signature, Finished. See what an eavesdropper can read at each point, and compare with TLS 1.2 and 0-RTT resumption.',
    tags: 'tls 1.3 https handshake clienthello serverhello certificate certificateverify finished ecdhe x25519 sni alpn 0-rtt resumption pki ca',
    theory: '<p><b>TLS</b> provides confidentiality, integrity and server authentication on top of TCP. HTTPS = HTTP inside TLS.</p><p><b>TLS 1.3</b> takes one round trip: the <b>ClientHello</b> already carries an ECDHE <b>key share</b>; the <b>ServerHello</b> carries the server\'s share, so both compute the handshake keys immediately. Everything after ServerHello is encrypted: the <b>certificate</b> (the server\'s public key signed by a <b>certificate authority</b> your device trusts), <b>CertificateVerify</b> (a signature over the handshake with the server\'s private key, proving it owns the certificate), and <b>Finished</b> (a MAC over the whole transcript, detecting tampering).</p><p>TLS 1.2 needed two round trips. With a resumption ticket, TLS 1.3 can even send data in the very first flight (<b>0-RTT</b>), at the price of possible replay. The server name (<b>SNI</b>) in the ClientHello is still visible to the network, unless Encrypted ClientHello is used.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let ver = '13';
      const vS = NET.select([['13', 'TLS 1.3 (1-RTT)'], ['12', 'TLS 1.2 (2-RTT)'], ['0rtt', 'TLS 1.3 resumption with 0-RTT']], ver, () => { ver = vS.value; rebuild(); });
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1, h('div', { class: 'group' }, NET.field('Version', vS, 'Which handshake to show.')));
      const P = NET.Player(g1, { render }); P.setSpeed(1300);
      const wrap = h('div', { class: 'dwrap' }), tb = h('div');
      L.stage.append(wrap, tb);
      let M = [];
      const K = { c: '#4f8cff', s: '#38c793', e: '#ff5d8f', a: '#c77dff' };
      function rebuild() {
        if (ver === '13') M = [
          { from: 'C', t0: 0, t1: 1, label: 'ClientHello + key_share', color: K.c, enc: 'plain', see: 'SNI = www.example.org, supported ciphers, client X25519 public key, ALPN', msg: 'The client sends random bytes, the cipher suites it supports, the server name (SNI) and, already, its <b>Diffie-Hellman key share</b> for X25519. It guesses which group the server will choose to save a round trip.' },
          { from: 'S', t0: 1, t1: 2, label: 'ServerHello + key_share', color: K.s, enc: 'plain', see: 'chosen cipher TLS_AES_128_GCM_SHA256, server X25519 public key', msg: 'The server picks the cipher suite and sends its own key share. Now <b>both sides compute the same shared secret</b> and derive the handshake keys. From the next message on, everything is encrypted.' },
          { from: 'S', t0: 1.25, t1: 2.25, label: '{EncryptedExtensions}', color: K.e, enc: 'hs', see: 'ciphertext only', msg: 'Extra parameters (e.g. ALPN = h2), now encrypted with the handshake key.' },
          { from: 'S', t0: 1.5, t1: 2.5, label: '{Certificate}', color: K.e, enc: 'hs', see: 'ciphertext only (in TLS 1.2 this was visible)', msg: 'The server\'s <b>certificate chain</b>: “this public key belongs to www.example.org”, signed by an intermediate CA, itself signed by a root CA stored in your phone. The client checks the signatures, the name and the validity dates.' },
          { from: 'S', t0: 1.75, t1: 2.75, label: '{CertificateVerify}', color: K.e, enc: 'hs', see: 'ciphertext only', msg: 'A <b>signature</b> over the whole handshake so far, made with the private key of the certificate. Only the real server has that key, so this proves the key shares were not swapped by a man in the middle.' },
          { from: 'S', t0: 2, t1: 3, label: '{Finished}', color: K.e, enc: 'hs', see: 'ciphertext only', msg: 'A MAC over the transcript. If anyone modified any earlier message, the client\'s computation will not match and it aborts.' },
          { from: 'C', t0: 2, t1: 3, label: '{Finished} + [GET /]', color: K.a, enc: 'app', see: 'ciphertext only', msg: 'The client verifies everything, sends its own Finished and, in the <b>same flight</b>, its first HTTP request encrypted with the application traffic key. One round trip of handshake.' },
          { from: 'S', t0: 3, t1: 4, label: '[HTTP 200 OK]', color: K.a, enc: 'app', see: 'ciphertext only; length and timing still visible', msg: 'Application data flows encrypted with AES-GCM. Each record has an authentication tag: any modified byte is detected.' }];
        else if (ver === '12') M = [
          { from: 'C', t0: 0, t1: 1, label: 'ClientHello', color: K.c, enc: 'plain', see: 'SNI, cipher list', msg: 'TLS 1.2: the ClientHello has no key share yet.' },
          { from: 'S', t0: 1, t1: 2, label: 'ServerHello, Certificate,', color: K.s, enc: 'plain', see: 'certificate in clear text: anyone sees which site', msg: 'The server answers with its choice, its <b>certificate (unencrypted)</b>, its ECDHE parameters signed with its key, and ServerHelloDone.' },
          { from: 'S', t0: 1.3, t1: 2.3, label: 'ServerKeyExchange, Done', color: K.s, enc: 'plain', see: 'server DH share', msg: 'Second part of the server\'s first flight.' },
          { from: 'C', t0: 2.3, t1: 3.3, label: 'ClientKeyExchange, CCS, Finished', color: K.c, enc: 'plain', see: 'client DH share; Finished encrypted', msg: 'Only now does the client send its key share. ChangeCipherSpec switches to encryption.' },
          { from: 'S', t0: 3.3, t1: 4.3, label: 'CCS, Finished', color: K.e, enc: 'hs', see: 'ciphertext', msg: 'The server confirms.' },
          { from: 'C', t0: 4.3, t1: 5.3, label: '[GET /]', color: K.a, enc: 'app', see: 'ciphertext', msg: 'Data only after <b>two round trips</b>. TLS 1.3 removed one by sending the key share in the first message.' }];
        else M = [
          { from: 'C', t0: 0, t1: 1, label: 'ClientHello + PSK + key_share', color: K.c, enc: 'plain', see: 'SNI, ticket identity', msg: 'The client has a <b>session ticket</b> from an earlier visit (a pre-shared key). It offers it in the ClientHello…' },
          { from: 'C', t0: 0.3, t1: 1.3, label: '(early data) [GET /]', color: K.a, enc: 'app', see: 'ciphertext', msg: '…and sends its HTTP request immediately, encrypted with a key derived from the ticket: <b>0-RTT</b>. Danger: an attacker can replay this flight, so only safe, idempotent requests should go here.' },
          { from: 'S', t0: 1, t1: 2, label: 'ServerHello + {Finished}', color: K.s, enc: 'hs', see: 'mostly ciphertext', msg: 'The server accepts the ticket; no certificate is needed (it was checked last time). A fresh DH exchange still gives forward secrecy for later data.' },
          { from: 'S', t0: 1.3, t1: 2.3, label: '[HTTP 200 OK]', color: K.a, enc: 'app', see: 'ciphertext', msg: 'The response arrives after one round trip in total, as fast as unencrypted HTTP over TCP.' }];
        P.load([{ cur: -1, msg: 'The TCP connection is established. Now the client starts TLS. Press <b>Step</b>.' }].concat(M.map((m, i) => Object.assign({ cur: i }, m))), 0);
      }
      function render(f) {
        clear(wrap).appendChild(NET.seqDiagram(M, { cur: f.cur, left: 'Browser', right: 'www.example.org', tmax: 5, dy: 52 }));
        clear(tb).append(h('div', { class: 'legend' }, h('span', null, h('i', { style: { background: K.c } }), 'client, clear text'), h('span', null, h('i', { style: { background: K.s } }), 'server, clear text'), h('span', null, h('i', { style: { background: K.e } }), '{ } encrypted with handshake keys'), h('span', null, h('i', { style: { background: K.a } }), '[ ] encrypted application data')));
        if (f.see) tb.append(h('div', { class: 'kv', style: { marginTop: '8px' } }, h('span', null, 'What an eavesdropper sees'), h('b', { class: f.enc === 'plain' ? 'warn' : 'ok' }, f.see)));
        NET.msg(L.explain, f.label || 'Before TLS', f.msg);
      }
      rebuild();
      return { destroy: () => P.destroy() };
    }
  });

  // ======================= LAYER 7 =======================
  NET.register({
    id: 'dns', cat: 'l7', icon: '📖', title: 'DNS resolution: recursive and iterative',
    desc: 'Resolve a name through the stub resolver, the recursive resolver, root, TLD and authoritative servers. Toggle caches and see which queries disappear. Inspect each DNS message.',
    tags: 'dns domain name system resolver recursive iterative root tld authoritative cache ttl a aaaa cname mx ns record udp 53',
    theory: '<p><b>DNS</b> maps names to records: A (IPv4), AAAA (IPv6), CNAME (alias), MX (mail server), NS (name server for a zone), TXT… The namespace is a tree split into <b>zones</b>, each served by <b>authoritative</b> name servers.</p><p>Your device runs a tiny <b>stub resolver</b> that asks one <b>recursive resolver</b> (your ISP\'s, or 1.1.1.1, 8.8.8.8). The recursive resolver does the work <b>iteratively</b>: it asks a root server, which refers it to the TLD servers, which refer it to the domain\'s authoritative servers, which answer.</p><p>Every answer carries a <b>TTL</b>: how long it may be cached. Caching at every level is what makes DNS fast and scalable: most lookups are answered from a cache. Queries normally use UDP port 53 (TCP for large answers; DNS over HTTPS/TLS for privacy).</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let name = 'www.example.org', osCache = false, resCache = false, tldCache = true;
      const nS = NET.select([['www.example.org', 'www.example.org (A)'], ['mail.uclouvain.be', 'mail.uclouvain.be (A)'], ['shop.example.com', 'shop.example.com (CNAME)']], name, () => { name = nS.value; rebuild(); });
      const c1 = h('input', { type: 'checkbox' }), c2 = h('input', { type: 'checkbox' }), c3 = h('input', { type: 'checkbox' }); c3.checked = true;
      c1.addEventListener('change', () => { osCache = c1.checked; rebuild(); }); c2.addEventListener('change', () => { resCache = c2.checked; rebuild(); }); c3.addEventListener('change', () => { tldCache = c3.checked; rebuild(); });
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1, h('div', { class: 'group' }, NET.field('Name', nS, 'Which name to resolve.'), h('label', { class: 'field', 'data-help': 'The phone itself already has the answer cached.' }, c1, 'Phone cache'), h('label', { class: 'field', 'data-help': 'The recursive resolver already has the final answer cached.' }, c2, 'Resolver: answer cached'), h('label', { class: 'field', 'data-help': 'The resolver knows the TLD servers already (very common: they have long TTLs), so it can skip the root.' }, c3, 'Resolver: TLD servers cached')));
      const P = NET.Player(g1, { render }); P.setSpeed(1100);
      const wrap = h('div', { class: 'dwrap' }), tb = h('div');
      L.stage.append(wrap, tb);
      const POS = { app: [20, 150], stub: [180, 150], res: [360, 150], root: [580, 34], tld: [580, 138], auth: [580, 250] };
      const LAB = { app: ['🌐 Browser', 'application'], stub: ['📱 Stub resolver', 'in the phone’s OS'], res: ['📒 Recursive resolver', '198.51.100.53'], root: ['🌳 Root server', 'a.root-servers.net'], tld: ['📚 TLD server', '.org / .be / .com'], auth: ['📜 Authoritative', 'ns1 of the domain'] };
      let F = [];
      function rebuild() {
        const tld = name.split('.').pop(), dom = name.split('.').slice(-2).join('.');
        const ip = { 'www.example.org': '203.0.113.10', 'mail.uclouvain.be': '192.0.2.25', 'shop.example.com': '198.51.100.140' }[name];
        const cn = name === 'shop.example.com';
        F = [{ msg: `The browser needs the address of <b>${name}</b>. It calls the operating system (<code>getaddrinfo()</code>).`, edge: ['app', 'stub'], label: name + '?' }];
        const q = (who, id) => ({ hdr: [['ID', id], ['Flags', who === 'stub' ? 'query, RD=1 (recursion desired)' : 'query, RD=0 (iterative)'], ['Question', `${name}  IN  A`]] });
        if (osCache) { F.push({ msg: `The stub resolver finds ${name} in the OS cache (TTL not expired) and answers immediately. <b>Zero network traffic.</b>`, edge: ['stub', 'app'], label: ip, back: true }); P.load(F, 0); return; }
        F.push(Object.assign({ msg: 'The stub sends one UDP query to the recursive resolver configured by DHCP, asking it to do the whole job (recursion desired).', edge: ['stub', 'res'], label: 'A ' + name + '?' }, q('stub', '0x4f2a')));
        if (!resCache) {
          if (!tldCache) { F.push(Object.assign({ msg: 'The resolver starts at the top. It knows the root servers\' addresses from a built-in “root hints” file.', edge: ['res', 'root'], label: 'A ' + name + '?' }, q('res', '0x1001')));
            F.push({ msg: `The root does not know ${name} but answers with a <b>referral</b> to the .${tld} servers (NS records plus their addresses, the “glue”).`, edge: ['root', 'res'], label: 'NS .' + tld, back: true, hdr: [['Flags', 'response, AA=0'], ['Answer', '(empty)'], ['Authority', `${tld}.  172800  IN  NS  a.nic.${tld}.`], ['Additional', `a.nic.${tld}.  IN  A  192.0.2.30`]] }); }
          F.push(Object.assign({ msg: tldCache ? `The resolver already has the .${tld} servers in cache (TTL 2 days), so it skips the root and asks the TLD server directly.` : `It asks the .${tld} TLD server.`, edge: ['res', 'tld'], label: 'A ' + name + '?' }, q('res', '0x1002')));
          F.push({ msg: `Another referral: “${dom} is served by ns1.${dom}”.`, edge: ['tld', 'res'], label: 'NS ' + dom, back: true, hdr: [['Flags', 'response, AA=0'], ['Authority', `${dom}.  86400  IN  NS  ns1.${dom}.`], ['Additional', `ns1.${dom}.  IN  A  192.0.2.53`]] });
          F.push(Object.assign({ msg: `It asks the authoritative server ns1.${dom}.`, edge: ['res', 'auth'], label: 'A ' + name + '?' }, q('res', '0x1003')));
          F.push({ msg: cn ? `The authoritative server answers that ${name} is an <b>alias</b> (CNAME) of shop-lb.example.com, and since it is authoritative for that name too, includes its A record.` : `The <b>authoritative answer</b> (AA flag set): ${name} has address ${ip}, TTL 3600 s.`, edge: ['auth', 'res'], label: 'A ' + ip, back: true, hdr: [['Flags', 'response, AA=1 (authoritative)'], ['Answer', cn ? `${name}. 300 IN CNAME shop-lb.example.com.  /  shop-lb.example.com. 60 IN A ${ip}` : `${name}.  3600  IN  A  ${ip}`]] });
        } else F.push({ msg: `The resolver has a cached answer for ${name} (cached ${Math.floor(Math.random() * 40) + 5} minutes ago, TTL not yet expired). No other server is contacted.`, edge: null });
        F.push({ msg: `The resolver returns the answer to the stub ${resCache ? 'from its cache (the remaining TTL counts down)' : 'and caches it for the TTL'}.`, edge: ['res', 'stub'], label: 'A ' + ip, back: true, hdr: [['ID', '0x4f2a (matches the query)'], ['Flags', 'response, RA=1 (recursion available)'], ['Answer', `${name}.  ${resCache ? 2911 : 3600}  IN  A  ${ip}`]] });
        F.push({ msg: `The OS caches it too and gives <b>${ip}</b> to the browser, which can now open a TCP connection. Total: ${F.filter(f => f.edge && !['app'].includes(f.edge[0]) && f.edge[1] !== 'app').length} DNS messages on the network.`, edge: ['stub', 'app'], label: ip, back: true });
        P.load(F, 0);
      }
      const box = id => ({ x: POS[id][0], y: POS[id][1], w: 150, h: 54 });
      function epts(a, b) {
        const A = box(a), B = box(b);
        if (A.y === B.y) return A.x < B.x ? [[A.x + A.w, A.y + 27], [B.x, B.y + 27]] : [[A.x, A.y + 27], [B.x + B.w, B.y + 27]];
        const res = a === 'res' ? A : B, o = a === 'res' ? B : A; const yo = o.y + 27; const xr = res.x + res.w; const mid = 545; const ys = res.y + 27 + (o.y < res.y ? -12 : o.y > res.y ? 12 : 0);
        const p = [[xr, ys], [mid, ys], [mid, yo], [o.x, yo]]; return a === 'res' ? p : p.reverse();
      }
      function render(f, i) {
        const D = NET.Diagram(760, 318, { minWidth: 640 });
        D.zone(565, 6, 185, 306, 'DNS hierarchy (iterative)', '#ff9f43');
        Object.keys(POS).forEach(id => D.node(Object.assign({ id, label: LAB[id][0], sub: LAB[id][1], fs: 12 }, box(id))));
        [['app', 'stub'], ['stub', 'res'], ['res', 'tld']].forEach(([a, b]) => D.wire({ id: a + b, a, b, pts: epts(a, b), color: '#4a5a80' }));
        D.wire({ id: 'resroot', a: 'res', b: 'root', pts: epts('res', 'root'), color: '#4a5a80' });
        D.wire({ id: 'resauth', a: 'res', b: 'auth', pts: epts('res', 'auth'), color: '#4a5a80' });
        D.dot(545, 165, '#9fb3dd');
        if (f.edge) { const pts = epts(f.edge[0], f.edge[1]); D.token(pts, { label: f.label, color: f.back ? '#38c793' : '#ffc145', dur: Math.min(900, P.speed * 0.8) }); D.highlight(f.edge); const key = [f.edge[0], f.edge[1]]; D.litWire([key.join(''), key.slice().reverse().join('')]); }
        else D.highlight(['res']);
        clear(wrap).appendChild(D.svg);
        clear(tb); if (f.hdr) tb.append(h('h5', { class: 'sub' }, 'DNS message (UDP port 53)'), NET.table(['Field', 'Value'], f.hdr));
        NET.msg(L.explain, 'Step ' + (i + 1) + ' of ' + F.length, f.msg);
      }
      rebuild();
      return { destroy: () => P.destroy() };
    }
  });

  NET.register({
    id: 'http', cat: 'l7', icon: '📄', title: 'HTTP: requests, responses, status codes',
    desc: 'Build an HTTP request (method, path, headers, body) and see the exact text on the wire and the server’s response, including redirects, caching with ETag, and errors.',
    tags: 'http request response method get post put delete status code 200 301 304 404 500 headers etag cache-control content-type rest',
    theory: '<p><b>HTTP</b> is a request/response protocol. A request has a <b>method</b> (GET reads, POST submits, PUT replaces, DELETE removes), a <b>path</b>, <b>headers</b> (Host, Accept, Cookie…) and an optional body. The response has a <b>status code</b>: 1xx info, 2xx success, 3xx redirect, 4xx client error, 5xx server error.</p><p>HTTP/1.1 is plain text, with lines ending in CRLF and an empty line before the body. HTTP/2 and HTTP/3 send the same semantics as binary frames.</p><p><b>Caching</b>: Cache-Control: max-age tells how long a copy is fresh. Afterwards the client can revalidate with <code>If-None-Match: "etag"</code>; if unchanged, the server answers <b>304 Not Modified</b> with no body.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const SC = [['ok', 'GET /index.html → 200'], ['post', 'POST /api/login (JSON) → 200'], ['redir', 'GET http://… → 301 to https'], ['cache', 'Revalidate with ETag → 304'], ['nf', 'GET /missing → 404'], ['err', 'GET /api/report → 500'], ['del', 'DELETE /api/notes/7 → 204']];
      const sS = NET.select(SC, 'ok', draw);
      L.controls.append(h('div', { class: 'group' }, NET.field('Scenario', sS, 'Choose a request to see on the wire.')));
      const out = h('div'); L.stage.append(out);
      const D = {
        ok: [['GET /index.html HTTP/1.1', 'Host: www.example.org', 'User-Agent: Mozilla/5.0', 'Accept: text/html', 'Accept-Encoding: gzip, br', '', ''], ['HTTP/1.1 200 OK', 'Content-Type: text/html; charset=UTF-8', 'Content-Length: 1256', 'Cache-Control: max-age=600', 'ETag: "5e1f-a3"', '', '<!doctype html><html>…'], 'The basic exchange. <b>Host</b> is mandatory in HTTP/1.1 because one IP can host many sites. The server says the body is HTML in UTF-8, 1256 bytes, and may be cached for 10 minutes.'],
        post: [['POST /api/login HTTP/1.1', 'Host: www.example.org', 'Content-Type: application/json', 'Content-Length: 41', '', '{"user":"swampi","password":"••••••"}'], ['HTTP/1.1 200 OK', 'Set-Cookie: sid=9f3a71c2; HttpOnly; Secure; SameSite=Lax', 'Content-Type: application/json', '', '{"ok":true}'], 'POST sends data in the <b>body</b>; Content-Type tells the server how to parse it. Over plain HTTP the password would be readable by anyone on the path: this must only ever run over HTTPS. The response sets a session cookie.'],
        redir: [['GET / HTTP/1.1', 'Host: example.org', '', ''], ['HTTP/1.1 301 Moved Permanently', 'Location: https://www.example.org/', 'Strict-Transport-Security: max-age=31536000', '', ''], '<b>3xx</b> = go elsewhere. The browser follows Location automatically. 301 is permanent (cached), 302/307 temporary. HSTS tells the browser to use HTTPS directly next time.'],
        cache: [['GET /logo.png HTTP/1.1', 'Host: www.example.org', 'If-None-Match: "77aa-1"', '', ''], ['HTTP/1.1 304 Not Modified', 'ETag: "77aa-1"', 'Cache-Control: max-age=86400', '', ''], 'The browser\'s cached copy expired, so it asks: “still version 77aa-1?” The server says <b>304</b>: yes, reuse it. No body is sent: a few hundred bytes instead of the whole image.'],
        nf: [['GET /missing HTTP/1.1', 'Host: www.example.org', '', ''], ['HTTP/1.1 404 Not Found', 'Content-Type: text/html', '', '<h1>Not found</h1>'], '<b>4xx</b> = the client asked for something wrong: 400 bad syntax, 401 not authenticated, 403 forbidden, 404 no such resource, 429 too many requests.'],
        err: [['GET /api/report HTTP/1.1', 'Host: www.example.org', 'Cookie: sid=9f3a71c2', '', ''], ['HTTP/1.1 500 Internal Server Error', 'Content-Type: application/json', '', '{"error":"database timeout"}'], '<b>5xx</b> = the server failed: 500 bug, 502 bad gateway (a proxy got an invalid answer from the backend), 503 overloaded, 504 gateway timeout.'],
        del: [['DELETE /api/notes/7 HTTP/1.1', 'Host: www.example.org', 'Cookie: sid=9f3a71c2', '', ''], ['HTTP/1.1 204 No Content', '', ''], 'In a REST API, methods map to actions on resources. <b>204</b> = success, nothing to return. DELETE and PUT are <b>idempotent</b>: repeating them has the same effect as doing it once; POST is not.']
      };
      function draw() {
        const [rq, rs, msg] = D[sS.value];
        const show = lines => h('pre', { class: 'wire' }, lines.map((l, i) => h('div', null, h('span', { class: i === 0 ? 'w0' : l.includes(':') && !l.startsWith('{') && !l.startsWith('<') ? 'wh' : 'wb' }, l), h('span', { class: 'crlf' }, i < lines.length - 1 || l === '' ? '↵' : ''))));
        const code = +rs[0].split(' ')[1];
        clear(out).append(h('div', { class: 'row2' }, h('div', null, h('h5', { class: 'sub' }, 'Request (client → server)'), show(rq)), h('div', null, h('h5', { class: 'sub' }, 'Response (server → client)'), show(rs))),
          h('p', { class: 'muted' }, '↵ = CRLF line ending. Blue: start line, purple: headers, white: body. The empty line separates headers from body.'),
          h('div', { class: 'kv' }, h('span', null, 'Status class'), h('b', { class: code < 300 ? 'ok' : code < 400 ? 'warn' : 'bad' }, { 2: '2xx success', 3: '3xx redirection', 4: '4xx client error', 5: '5xx server error' }[Math.floor(code / 100)])));
        NET.msg(L.explain, rs[0].replace('HTTP/1.1 ', ''), msg);
      }
      draw();
    }
  });

  NET.register({
    id: 'email', cat: 'l7', icon: '✉️', title: 'E-mail: SMTP, MX records and IMAP',
    desc: 'Follow an e-mail from your mail app to your friend’s inbox: submission, the MX lookup, the SMTP dialogue line by line between servers, and retrieval with IMAP.',
    tags: 'email smtp imap pop3 mx record mail transfer agent user agent submission 587 25 helo mail from rcpt to data spf dkim',
    theory: '<p>E-mail has three kinds of actors: the <b>user agent</b> (your mail app), <b>mail transfer agents</b> (servers that relay mail), and mailboxes.</p><p><b>SMTP</b> pushes mail: from your app to your provider (submission, port 587 with login), then from your provider to the recipient\'s server (port 25). The sender finds that server with a DNS <b>MX</b> lookup on the recipient\'s domain. SMTP is a text dialogue: HELO/EHLO, MAIL FROM, RCPT TO, DATA, a line with a single dot, QUIT.</p><p>The recipient <b>pulls</b> mail with <b>IMAP</b> (port 993, mail stays on the server, synced across devices) or POP3. <b>SPF</b> and <b>DKIM</b> let the receiver check that the sending server is allowed to send for that domain.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const g1 = h('div', { class: 'group' }); L.controls.append(g1);
      const P = NET.Player(g1, { render }); P.setSpeed(1100);
      const wrap = h('div', { class: 'dwrap' }), tb = h('div');
      L.stage.append(wrap, tb);
      const N = { ua: [20, 120, '📱 Your mail app', 'swampi@student.be'], ms: [210, 120, '📮 student.be server', 'MTA (outgoing)'], dns: [210, 10, '📖 DNS', 'MX lookup'], mx: [410, 120, '📬 mail.example.org', 'MTA (incoming, MX)'], box: [410, 230, '🗃️ Mailbox', 'friend@example.org'], ua2: [600, 120, '💻 Friend’s app', 'IMAP client'] };
      const st = [
        { e: ['ua', 'ms'], lab: 'SMTP 587', msg: 'Your app connects to your provider on port <b>587</b>, starts TLS, logs in (AUTH), and submits the message with SMTP.', lines: ['C: EHLO phone', 'S: 250-smtp.student.be  250-STARTTLS  250 AUTH PLAIN', 'C: STARTTLS … AUTH PLAIN ••••', 'S: 235 Authentication successful'] },
        { e: ['ms', 'dns'], lab: 'MX?', msg: 'Your server needs to know who accepts mail for <b>example.org</b>. It asks DNS for the domain\'s MX records.', lines: ['Q: example.org  IN  MX'] },
        { e: ['dns', 'ms'], lab: 'MX 10 mail', back: true, msg: 'DNS answers: mail.example.org with preference 10 (lower = preferred; backups have higher numbers), and its A record.', lines: ['A: example.org.  3600  IN  MX  10 mail.example.org.', 'A: mail.example.org.  IN  A  203.0.113.25'] },
        { e: ['ms', 'mx'], lab: 'SMTP 25', msg: 'Server-to-server delivery over SMTP on port 25. This is the classic dialogue (here with S = receiving server):', lines: ['S: 220 mail.example.org ESMTP ready', 'C: EHLO smtp.student.be', 'S: 250 mail.example.org', 'C: MAIL FROM:<swampi@student.be>', 'S: 250 OK', 'C: RCPT TO:<friend@example.org>', 'S: 250 OK', 'C: DATA', 'S: 354 End data with <CR><LF>.<CR><LF>', 'C: From: Swampi <swampi@student.be>', 'C: To: friend@example.org', 'C: Subject: Networks exam', 'C:', 'C: Shall we revise TCP together?', 'C: .', 'S: 250 OK queued as 7F3A2', 'C: QUIT', 'S: 221 Bye'] },
        { e: ['mx', 'box'], lab: 'store', msg: 'The receiving server checks SPF (is smtp.student.be allowed to send for student.be?) and the DKIM signature, runs spam filters, and stores the message in the friend\'s mailbox.', lines: ['Received-SPF: pass', 'DKIM-Signature verified: d=student.be'] },
        { e: ['ua2', 'mx'], lab: 'IMAP 993', msg: 'Your friend\'s app connects with <b>IMAP</b> over TLS (port 993). Mail is <b>pulled</b>, and stays on the server so phone and laptop stay in sync.', lines: ['C: a1 LOGIN friend ••••', 'S: a1 OK', 'C: a2 SELECT INBOX', 'S: * 1 EXISTS', 'C: a3 FETCH 1 (BODY[HEADER.FIELDS (FROM SUBJECT)])', 'S: * 1 FETCH … Subject: Networks exam'] }
      ];
      const B = id => ({ x: N[id][0], y: N[id][1], w: 150, h: 54 });
      function pts(a, b) {
        const k = [a, b].sort().join(); const m = { 'ms,ua': [[170, 147], [210, 147]], 'dns,ms': [[285, 64], [285, 120]], 'ms,mx': [[360, 147], [410, 147]], 'box,mx': [[485, 174], [485, 230]], 'mx,ua2': [[560, 147], [600, 147]] }[k];
        return [a, b].sort()[0] === a ? m : m.slice().reverse();
      }
      function render(f) {
        const D = NET.Diagram(760, 300, { minWidth: 620 });
        Object.keys(N).forEach(id => D.node(Object.assign({ id, label: N[id][2], sub: N[id][3], fs: 11.5 }, B(id))));
        [['ua', 'ms'], ['ms', 'dns'], ['ms', 'mx'], ['mx', 'box'], ['ua2', 'mx']].forEach(([a, b]) => D.wire({ id: [a, b].sort().join(), a, b, pts: pts(a, b), color: '#4a5a80' }));
        D.token(pts(f.e[0], f.e[1]), { label: f.lab, color: f.back ? '#38c793' : '#ffc145', dur: Math.min(900, P.speed * 0.8) });
        D.highlight(f.e); D.litWire([f.e.slice().sort().join()]);
        clear(wrap).appendChild(D.svg);
        clear(tb).append(h('pre', { class: 'wire' }, f.lines.map(l => h('div', { class: l.startsWith('S:') || l.startsWith('A:') ? 'srv' : 'cli' }, l))));
        NET.msg(L.explain, f.lab, f.msg);
      }
      P.load(st, 0);
      return { destroy: () => P.destroy() };
    }
  });
})();
