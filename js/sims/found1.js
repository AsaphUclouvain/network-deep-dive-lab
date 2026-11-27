/* found1.js — Foundations 1–4: what a network is, layering, packet anatomy, the three kinds of addresses */
(function () {
  'use strict';
  const { h, s, T, LL } = NET;
  const svgEl = (W, H, minW) => { const e = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram', preserveAspectRatio: 'xMidYMid meet' }); if (minW) e.style.minWidth = minW + 'px'; return e; };
  const txt = (x, y, t, a) => s('text', Object.assign({ x, y, 'font-size': 11, fill: '#93a0bd' }, a || {}), t);

  // =====================================================================
  // 1. What a network is
  // =====================================================================
  NET.register({
    id: 'f-network', cat: 'found', icon: '🕸️', title: 'What a network is: hosts, links, packets',
    desc: 'Why the Internet cuts data into packets and lets them share every link, compared with the reserved circuits of the old telephone network. Includes the four kinds of delay.',
    tags: 'basics fundamentals packet switching circuit switching store and forward delay transmission propagation queueing host link',
    theory: `<p>A network is made of three kinds of things: ${T('host', 'hosts')} at the edge that run applications, <b>links</b> that carry bits (copper, fibre, radio), and <b>packet switches</b> in the middle (${T('router', 'routers')} and ${T('switch', 'switches')}) that pass data along.</p>
      <p><b>Transmission delay</b> = packet size ÷ link rate: a 1500-byte packet (12,000 bits) on a 100 Mb/s link takes 120 µs to push onto the wire.</p>
      <p><b>Propagation delay</b> = distance ÷ signal speed. In fibre light travels at about 200,000 km/s, two thirds of its speed in vacuum, so 5,900 km (roughly Brussels to New York in a straight line) takes about 30 ms however fast the link is.</p>
      <p><b>Queueing delay</b> is the time spent waiting behind other packets in a router's buffer; it depends on the traffic of everybody else. <b>Processing delay</b> is the time to check the header and look up the next hop, usually microseconds.</p>
      <p>Book reference: Tanenbaum & Wetherall, <i>Computer Networks</i>, 5th ed., sections 1.2–1.3 (network hardware, layering) and 2.7.5 (circuit vs packet switching).</p>`,
    mount(el) {
      const L = NET.lesson(el, this, {
        intro: `<h3>The three ingredients</h3>
          <p>Every network, from two laptops on a cable to the whole Internet, has the same ingredients. <b>Hosts</b> (also called end systems) are the machines people use: your phone, a laptop, the server of a website. <b>Links</b> carry bits from one machine to the next: a Wi-Fi radio channel, an Ethernet cable, an optical fibre. In the middle sit <b>packet switches</b>, boxes whose only job is to take data in on one link and send it out on another. On the Internet these are mostly ${T('router', 'routers')}.</p>
          <p>The hosts are where the intelligence lives. A router does not know what a web page is; it only knows how to move a ${T('packet')} one step closer to the address written on it.</p>
          <h3>Why cut data into packets?</h3>
          <p>A video, a page or an e-mail is cut into small pieces of at most about 1500 bytes. Each piece gets a ${T('header')} with the destination address, like an envelope, and travels on its own. Three things follow from this one decision:</p>
          <ul><li><b>Links are shared.</b> Packets from thousands of conversations take turns on the same fibre. Nobody owns a fixed slice of it, so nothing is wasted when you stop talking.</li>
          <li><b>Routers store, then forward.</b> A router receives a whole packet, checks it, then sends it on. If the outgoing link is busy, the packet waits in a queue. If the queue is full, the packet is dropped. Losing packets is normal, and the hosts fix it (that is TCP's job, later).</li>
          <li><b>There is no fixed path.</b> If a link breaks, routers send the next packets another way. This is why the Internet survives failures that would cut a telephone call.</li></ul>
          <div class="keyidea"><b>Key idea.</b> The Internet is ${T('pswitch', 'packet-switched')}: capacity is shared on demand, packet by packet. The classic telephone network was ${T('cswitch', 'circuit-switched')}: capacity was reserved for the whole call before you said a word.</div>
          <p>Below, the first view puts both methods on the same link with the same traffic so you can see the difference. The second view shows what store-and-forward costs, and why cutting a message into several packets makes it arrive sooner.</p>`,
        quiz: [
          { q: 'Four people share one link. Only one of them is sending right now. With packet switching, what rate does that person get?', opts: ['A quarter of the link, reserved for them', 'The whole link, because nobody else is using it', 'Nothing until a circuit is set up'], a: 1, why: 'Packet switching gives capacity on demand. With nobody else sending there is no queue, so every slot goes to the one active sender. A reserved quarter is what circuit switching would give.' },
          { q: 'A 1500-byte packet crosses three routers on 10 Mb/s links (four links in all). Ignoring distance and queues, how long until it is fully received?', opts: ['1.2 ms', '4.8 ms', '0.3 ms'], a: 1, why: '1500 bytes = 12,000 bits, which takes 1.2 ms per link at 10 Mb/s. Store-and-forward means each of the four links adds a full 1.2 ms, so 4.8 ms.' },
          { q: 'Why does a call from Brussels to Sydney always take at least tens of milliseconds, even on a 100 Gb/s fibre?', opts: ['Transmission delay', 'Propagation delay: the signal must physically cover the distance', 'Processing in routers'], a: 1, why: 'A faster link pushes bits onto the fibre sooner, but each bit still has to travel the distance at about 200,000 km/s. Distance sets a floor that bandwidth cannot remove.' }
        ],
        see: [['f-layers', 'what the packet\'s headers are and why there are several of them'], ['cong', 'what TCP does when router queues overflow'], ['journey', 'real packets crossing real links']]
      });
      const view = NET.select([['share', 'View 1 · Sharing one link'], ['sf', 'View 2 · Store-and-forward']], 'share', () => draw());
      const mode = NET.select([['packet', 'Packet switching'], ['circuit', 'Circuit switching (3 circuits)']], 'packet', () => draw());
      const kSel = NET.select([['1', '1 packet (whole message)'], ['2', '2 packets'], ['4', '4 packets'], ['8', '8 packets'], ['40', '40 packets (1500 B each)'], ['200', '200 packets (300 B each)']], '1', () => draw());
      const hops = NET.select([['1', '1 link (direct)'], ['2', '2 links (1 router)'], ['3', '3 links (2 routers)'], ['4', '4 links (3 routers)']], '3', () => draw());
      const g1 = h('div', { class: 'group' }, NET.field('Method', mode, 'How the link is shared between the four senders'));
      const g2 = h('div', { class: 'group' }, NET.field('Message cut into', kSel, 'A 60,000-byte message cut into this many packets, each with a 40-byte header'), NET.field('Path', hops, 'How many links between sender and receiver; every router in between stores and forwards'));
      const pbox = h('div', { class: 'group' });
      L.controls.append(h('div', { class: 'group' }, NET.field('View', view, 'Choose what to explore')), g1, g2, pbox);
      let P = null;

      // ---------- view 1: share a link ----------
      const SENDERS = [
        { id: 'A', col: '#4f8cff', arr: [0, 0, 1, 1, 2, 2], who: 'A (big download burst)' },
        { id: 'B', col: '#ff7a59', arr: [3, 4, 5], who: 'B (short burst)' },
        { id: 'C', col: '#38c793', arr: [11, 12], who: 'C (rarely sends)' },
        { id: 'D', col: '#c77dff', arr: [7, 8], who: 'D (a fourth user arrives)' }
      ];
      function simulate(m) {
        const N = 24, q = [], sent = [], fin = {}, link = [], blocked = m === 'circuit' ? ['D'] : [];
        const pend = { A: [], B: [], C: [], D: [] };
        let served = 0; const total = SENDERS.filter(x => !blocked.includes(x.id)).reduce((a, x) => a + x.arr.length, 0);
        const frames = [];
        for (let t = 0; t < N; t++) {
          SENDERS.forEach(x => x.arr.forEach((a, i) => { if (a === t && !blocked.includes(x.id)) { q.push({ s: x.id, n: i + 1 }); pend[x.id].push(i + 1); } }));
          let pick = null;
          if (m === 'packet') { if (q.length) pick = q.shift(); }
          else { const owner = ['A', 'B', 'C'][t % 3]; const i = q.findIndex(p => p.s === owner); if (i >= 0) pick = q.splice(i, 1)[0]; }
          link.push(pick ? pick.s : (m === 'circuit' ? '-' + ['A', 'B', 'C'][t % 3] : null));
          if (pick) { served++; pend[pick.s].shift(); if (!pend[pick.s].length && SENDERS.find(x => x.id === pick.s).arr.length === sent.filter(z => z === pick.s).length + 1) fin[pick.s] = t + 1; sent.push(pick.s); }
          let msg;
          if (pick) msg = `Tick ${t}: the link carries packet ${pick.s}${pick.n}` + (m === 'circuit' ? ` in slot ${t % 3 + 1}, which belongs to circuit ${['A', 'B', 'C'][t % 3]}.` : ', the oldest packet in the queue (first come, first served).');
          else if (m === 'circuit') msg = `Tick ${t}: slot ${t % 3 + 1} belongs to circuit ${['A', 'B', 'C'][t % 3]}, which has nothing to send. The slot goes <b>unused</b>, even if others are waiting.`;
          else msg = `Tick ${t}: nobody has anything queued, so the link is idle.`;
          if (q.length) msg += ` Waiting: ${q.map(p => p.s + p.n).join(', ')}.`;
          if (m === 'circuit' && t === 7) msg += ' <b>D tries to call but all 3 circuits are taken: D gets a busy signal and sends nothing.</b>';
          frames.push({ t, link: link.slice(), q: q.map(p => p.s + p.n), msg, fin: Object.assign({}, fin), done: served === total });
        }
        return frames;
      }
      function drawShare(f) {
        const m = mode.value, N = 24, X0 = 120, cw = 30, W = X0 + N * cw + 20, H = 330;
        const svg = svgEl(W, H, 640);
        svg.append(txt(10, 18, 'Arrivals (each square is one packet)', { fill: '#cfe0ff', 'font-weight': 600 }));
        SENDERS.forEach((x, r) => {
          const y = 30 + r * 28;
          svg.append(txt(10, y + 15, x.who, { 'font-size': 10.5, fill: x.col }));
          x.arr.forEach((a, i) => { const dup = x.arr.slice(0, i).filter(b => b === a).length; svg.append(s('rect', { x: X0 + a * cw + 3 + dup * 12, y: y + 3, width: 11, height: 16, rx: 3, fill: a <= f.t ? x.col : x.col + '44' })); });
          if (m === 'circuit' && x.id === 'D') svg.append(txt(X0 + 9 * cw + 8, y + 15, 'busy: no free circuit', { fill: '#ff8a96', 'font-size': 10.5 }));
        });
        const ly = 160;
        svg.append(txt(10, ly - 8, m === 'circuit' ? 'The shared link, cut into 3 reserved slots (A, B, C, A, B, C…)' : 'The shared link (one packet per tick, any sender)', { fill: '#cfe0ff', 'font-weight': 600 }));
        for (let t = 0; t < N; t++) {
          const v = f.link[t];
          const x = X0 + t * cw;
          let fill = '#141c2e', label = '';
          if (t <= f.t) {
            if (v && v[0] !== '-') { fill = SENDERS.find(z => z.id === v).col; label = v; }
            else if (v) { fill = '#2a2f3f'; label = 'idle'; }
          } else if (m === 'circuit') label = ['A', 'B', 'C'][t % 3];
          svg.append(s('rect', { x: x + 1, y: ly, width: cw - 2, height: 34, rx: 4, fill, stroke: t === f.t ? '#fff' : '#2c3856', 'stroke-width': t === f.t ? 2 : 1 }));
          svg.append(txt(x + cw / 2, ly + 21, label, { 'text-anchor': 'middle', 'font-size': label === 'idle' ? 8.5 : 11, fill: label === 'idle' ? '#8b93ad' : (t <= f.t ? '#0f1420' : '#56627f'), 'font-weight': 700 }));
          if (t % 2 === 0) svg.append(txt(x + cw / 2, ly + 50, String(t), { 'text-anchor': 'middle', 'font-size': 9.5 }));
        }
        svg.append(txt(X0 - 8, ly + 50, 'tick', { 'text-anchor': 'end', 'font-size': 9.5 }));
        svg.append(txt(10, ly + 82, 'Router queue now:', { fill: '#cfe0ff', 'font-weight': 600 }));
        f.q.forEach((p, i) => { const col = SENDERS.find(z => z.id === p[0]).col; svg.append(s('rect', { x: X0 + 8 + i * 34, y: ly + 68, width: 30, height: 20, rx: 4, fill: col })); svg.append(txt(X0 + 23 + i * 34, ly + 82, p, { 'text-anchor': 'middle', fill: '#0f1420', 'font-weight': 700 })); });
        if (!f.q.length) svg.append(txt(X0 + 8, ly + 82, 'empty'));
        const busy = f.link.slice(0, f.t + 1).filter(v => v && v[0] !== '-').length;
        const idleRes = f.link.slice(0, f.t + 1).filter(v => v && v[0] === '-').length;
        svg.append(txt(10, ly + 120, `So far: ${busy} slots carried data, ${idleRes} reserved slots were wasted.` + (Object.keys(f.fin).length ? '  Finished: ' + Object.entries(f.fin).map(([k, v]) => k + ' at tick ' + v).join(', ') : ''), { fill: '#e6ebf5', 'font-size': 11.5 }));
        return svg;
      }
      // ---------- view 2: store-and-forward ----------
      function drawSF() {
        const k = +kSel.value, n = +hops.value, MSG = 60000, HDR = 40, R = 10e6;
        const pkt = MSG / k + HDR, tp = pkt * 8 / R; // seconds per packet per link
        const total = (n + k - 1) * tp, totalMs = total * 1000;
        const one = (MSG + HDR) * 8 / R * n * 1000;
        const W = 860, rowH = 34, H = 70 + n * rowH + 60;
        const svg = svgEl(W, H, 620);
        const X0 = 120, span = W - X0 - 20, maxT = Math.max(total, one / 1000);
        const X = t => X0 + t / maxT * span;
        svg.append(txt(10, 18, `A 60,000-byte message, ${k} packet${k > 1 ? 's' : ''} of ${(MSG / k).toLocaleString('en')} B + 40 B header, over ${n} link${n > 1 ? 's' : ''} at 10 Mb/s`, { fill: '#cfe0ff', 'font-weight': 600 }));
        for (let j = 0; j < n; j++) {
          const y = 36 + j * rowH;
          svg.append(txt(10, y + 20, j === 0 ? 'Link 1 (sender)' : 'Link ' + (j + 1) + ' (router ' + j + ')', { 'font-size': 10.5 }));
          svg.append(s('rect', { x: X0, y: y + 4, width: span, height: rowH - 8, fill: '#121a2b', stroke: '#2c3856' }));
          const draw = Math.min(k, 60);
          for (let i = 0; i < k; i++) {
            if (k > 60 && i % Math.ceil(k / 60)) continue;
            const t0 = (i + j) * tp, t1 = t0 + tp;
            svg.append(s('rect', { x: X(t0), y: y + 6, width: Math.max(1.2, X(t1) - X(t0) - (k <= 60 ? 1 : 0)), height: rowH - 12, fill: NET.palette[i % 12], opacity: .9 }));
          }
          void draw;
        }
        const yb = 40 + n * rowH;
        svg.append(s('line', { x1: X(total), y1: 30, x2: X(total), y2: yb + 4, stroke: '#ffc145', 'stroke-dasharray': '4 3' }));
        svg.append(txt(Math.min(X(total) + 4, W - 160), yb + 18, `last bit arrives: ${totalMs.toFixed(1)} ms`, { fill: '#ffc145', 'font-weight': 700 }));
        svg.append(txt(X0, yb + 40, `Time axis 0 → ${(maxT * 1000).toFixed(1)} ms.  Sending the message as one piece would take ${one.toFixed(1)} ms.`, { 'font-size': 10.5 }));
        const ex = k === 1 ? `With one big packet every router must wait for all ${(MSG + HDR).toLocaleString('en')} bytes before it can start forwarding, so the times simply add up: ${n} × ${(tp * 1000).toFixed(2)} ms = <b>${totalMs.toFixed(1)} ms</b>.`
          : `Each packet takes ${(tp * 1000).toFixed(3)} ms per link. While router 1 forwards packet 1, the sender is already transmitting packet 2: the links work in parallel like an assembly line. Total = (links + packets − 1) × per-packet time = (${n} + ${k} − 1) × ${(tp * 1000).toFixed(3)} = <b>${totalMs.toFixed(1)} ms</b>, versus ${one.toFixed(1)} ms in one piece.`;
        const over = (k * HDR / (MSG + k * HDR) * 100).toFixed(1);
        NET.msg(L.explain, 'Store-and-forward pipelining', ex + ` Headers are ${over}% of the bytes sent.` + (k >= 200 ? ' With very small packets the header overhead starts to eat the gain: every packet repeats its 40 header bytes.' : ''));
        return svg;
      }
      function draw() {
        if (P) { P.destroy(); P = null; }
        NET.clear(pbox); NET.clear(L.stage);
        const v = view.value; g1.style.display = v === 'share' ? '' : 'none'; g2.style.display = v === 'sf' ? '' : 'none'; pbox.style.display = v === 'share' ? '' : 'none';
        if (v === 'sf') { L.stage.append(h('div', { class: 'scroll-x' }, drawSF()), h('p', { class: 'cap' }, 'Each coloured block is one packet being transmitted on one link. Distance (propagation) and queues are left out so only the store-and-forward effect is visible.')); return; }
        const host = h('div', { class: 'scroll-x' });
        L.stage.append(host, h('p', { class: 'cap' }, 'Same four users, same arrivals, same link speed. Switch the method and replay.'));
        P = NET.Player(pbox, { render: f => { NET.clear(host); host.append(drawShare(f)); NET.msg(L.explain, (mode.value === 'packet' ? 'Packet switching' : 'Circuit switching') + ' · tick ' + f.t, f.msg + (f.t === 23 ? summary() : '')); } });
        P.load(simulate(mode.value));
      }
      function summary() {
        return mode.value === 'packet' ? '<br><br><b>Result:</b> every user was served, including D, and the link was never idle while someone waited. The price: packets sometimes queue, so delay varies with other people\'s traffic.'
          : '<br><br><b>Result:</b> A finished much later than with packet switching because it could use only every third slot, many reserved slots went unused, and D could not get on at all. The benefit: each circuit has a guaranteed, steady rate.';
      }
      draw();
      return { destroy() { if (P) P.destroy(); } };
    }
  });

  // =====================================================================
  // 2. Layers and protocols
  // =====================================================================
  NET.register({
    id: 'f-layers', cat: 'found', icon: '🥞', title: 'Protocols and layers: why a stack?',
    desc: 'What a protocol is, why networks are built as a stack of layers, and how each layer wraps the data of the one above. Wrap and unwrap a real HTTPS request yourself.',
    tags: 'basics fundamentals protocol layer stack service interface encapsulation peer tcp ip ethernet osi tcp/ip connection-oriented connectionless',
    theory: `<p><b>Service, interface, protocol.</b> A layer's <i>service</i> is what it promises the layer above ("I deliver bytes in order"). The <i>interface</i> is how the layer above asks for it (a function call such as <code>send()</code>). The <i>protocol</i> is how the layer keeps the promise by exchanging messages with its peer on the other machine. You can change a protocol without the layers above noticing, as long as the service stays the same.</p>
      <p><b>Connection-oriented vs connectionless.</b> TCP sets up a connection first (like a phone call) and then delivers a reliable, ordered stream. UDP and IP are connectionless: each message is sent on its own (like a letter) with no promise that it arrives.</p>
      <p><b>OSI vs TCP/IP.</b> The OSI model names seven layers and is useful for talking about functions. The protocols actually used on the Internet follow the simpler TCP/IP model (link, internet, transport, application). Session and presentation duties, such as encryption, live inside applications or in TLS.</p>
      <p>Book reference: sections 1.3 (protocol hierarchies, design issues, connection-oriented vs connectionless service) and 1.4 (OSI and TCP/IP reference models).</p>`,
    mount(el) {
      const L = NET.lesson(el, this, {
        intro: `<h3>What is a protocol?</h3>
          <p>A ${T('protocol')} is an agreement between two programs on what messages they send, what each part of a message means, and in what order they are exchanged. When your browser sends <code>GET /index.html</code> and the server answers <code>200 OK</code>, both follow the HTTP protocol. Neither needs to know how the other is built, only the agreement.</p>
          <h3>Why not one big protocol?</h3>
          <p>Getting a page from a server involves many separate problems: finding the right program on the server, recovering lost data, finding a path across dozens of networks, and getting bits across one Wi-Fi hop. Solving them all at once would give one enormous, fragile program. Networks instead split the job into <b>layers</b>. Each layer solves one problem, offers a <i>service</i> to the layer above, and uses the service of the layer below.</p>
          <table class="tbl" style="margin:6px 0 10px;font-family:var(--font);font-size:13px"><tr><th>Layer (TCP/IP)</th><th>Its one job</th><th>Example</th><th>Unit</th><th>Address it uses</th></tr>
          <tr><td>Application</td><td style="text-align:left">What the programs say to each other</td><td>HTTP, DNS</td><td>message</td><td>names (www.example.org)</td></tr>
          <tr><td>Transport</td><td style="text-align:left">Deliver to the right program; reliability</td><td>TCP, UDP</td><td>segment / datagram</td><td>port number</td></tr>
          <tr><td>Internet</td><td style="text-align:left">Cross many networks to the right host</td><td>IP</td><td>packet</td><td>IP address</td></tr>
          <tr><td>Link</td><td style="text-align:left">Cross one link to the next box</td><td>Ethernet, Wi-Fi</td><td>frame</td><td>MAC address</td></tr></table>
          <div class="keyidea"><b>Key idea.</b> Each layer talks only to its <b>peer</b>: the same layer on the other machine. TCP on your phone talks to TCP on the server. IP talks to IP in every router along the way. Ethernet or Wi-Fi only talks to the next box on the same link. That is why the link header is rebuilt at every hop while the TCP header travels untouched from end to end.</div>
          <h3>Encapsulation: envelopes inside envelopes</h3>
          <p>On the way down, each layer puts the data it got from above inside its own envelope: it adds a ${T('header')} in front (and Ethernet also adds a trailer behind). On the way up at the receiver, each layer reads its own header, acts on it, removes it and hands the rest up. No layer reads the inside of the envelope that belongs to the layer above. This is ${T('encap', 'encapsulation')}.</p>
          <p>Try it below: press <b>Step</b> to build the frame for one HTTPS request on your phone, then watch the server take it apart.</p>`,
        quiz: [
          { q: 'A router in Frankfurt forwards your packet. Which headers does it need to read to do its job?', opts: ['Only the HTTP header', 'The link header to receive the frame, and the IP header to choose the next hop', 'All headers, including TCP and HTTP'], a: 1, why: 'A router works up to layer 3. It receives the frame (layer 2), reads the IP destination (layer 3) and builds a new frame for the next link. TCP and HTTP are for the two ends only.' },
          { q: 'Why does TCP not need to change when you switch from Wi-Fi to 5G?', opts: ['Because TCP only uses the service of IP below it, not the details of the link', 'Because Wi-Fi and 5G use the same frames', 'It does need to change'], a: 0, why: 'Layering hides the details. TCP hands segments to IP and does not care whether IP sends them over radio, copper or fibre.' },
          { q: 'Which unit is the right name for data at the internet layer?', opts: ['Frame', 'Packet', 'Segment'], a: 1, why: 'Frame = link layer, packet = internet (network) layer, segment = TCP at the transport layer.' }
        ],
        see: [['f-packet', 'what is inside each header, byte by byte'], ['encap', 'the same wrapping with real bytes and a hex dump'], ['models', 'OSI and TCP/IP side by side']]
      });
      const LY = [
        { k: 'app', n: 7, name: 'Application · HTTP', hdr: 'GET / HTTP/1.1  Host: www.example.org', short: 'HTTP request', who: 'browser' },
        { k: 'tls', n: 6, name: 'TLS (encryption)', hdr: 'TLS record: type 23, length, encrypted data + tag', short: 'TLS', who: 'TLS library' },
        { k: 'tr', n: 4, name: 'Transport · TCP', hdr: 'src port 50112 → dst port 443, seq, ack, flags, window, checksum', short: 'TCP', who: 'operating system' },
        { k: 'net', n: 3, name: 'Internet · IP', hdr: '192.168.1.23 → 203.0.113.10, TTL 64, protocol 6 (TCP), checksum', short: 'IP', who: 'operating system' },
        { k: 'link', n: 2, name: 'Link · Wi-Fi', hdr: 'to router MAC, from phone MAC, type IPv4 … FCS trailer', short: 'Wi-Fi', who: 'Wi-Fi chip' }
      ];
      const frames = [];
      frames.push({ side: 'tx', d: 0, msg: 'The browser wants the home page. It writes an <b>HTTP request</b>: plain text saying which page (<code>GET /</code>) on which site (<code>Host:</code>). It hands it down to TLS and does not care what happens below.' });
      frames.push({ side: 'tx', d: 1, msg: '<b>TLS</b> encrypts the HTTP request and adds a small record header (type, version, length) plus an authentication tag. From now on, nobody in the middle can read the HTTP text.' });
      frames.push({ side: 'tx', d: 2, msg: '<b>TCP</b> adds its header: the <b>port numbers</b> (50112 on the phone, 443 for HTTPS on the server) pick the programs, the sequence number lets the server put bytes back in order, and the checksum detects damage. The result is a <b>segment</b>.' });
      frames.push({ side: 'tx', d: 3, msg: '<b>IP</b> adds the source and destination <b>IP addresses</b>, the TTL, and a protocol number (6 means "the payload is TCP"). The result is a <b>packet</b>. This header is what every router on the way will read.' });
      frames.push({ side: 'tx', d: 4, msg: '<b>Wi-Fi</b> adds a link header with <b>MAC addresses</b> for this one hop (phone → home router) and a trailer with a frame check sequence. The result is a <b>frame</b>, sent as radio signals.' });
      frames.push({ side: 'mid', d: 4, msg: 'In between, every router removes the old link header, reads the IP header, lowers the TTL, and wraps the same packet in a <b>new</b> link header for the next link. The TCP, TLS and HTTP parts pass through untouched. The lessons on routers and on headers hop by hop show this in detail.' });
      frames.push({ side: 'rx', d: 4, msg: 'At the server, the network card checks the frame trailer, sees type IPv4 and removes the link header.' });
      frames.push({ side: 'rx', d: 3, msg: 'IP checks that the destination address is its own, sees protocol 6 and hands the payload to TCP.' });
      frames.push({ side: 'rx', d: 2, msg: 'TCP checks the checksum and sequence number, acknowledges the data, and uses destination port 443 to hand the bytes to the web server program.' });
      frames.push({ side: 'rx', d: 1, msg: 'TLS checks the authentication tag and decrypts. Only now does the request become readable again.' });
      frames.push({ side: 'rx', d: 0, msg: 'The web server reads <code>GET /</code> with <code>Host: www.example.org</code>: exactly the bytes the browser wrote. Each layer saw only its own header; this is the peer-to-peer view of layering.' });
      function render(f) {
        const W = 860, H = 380, svg = svgEl(W, H, 640);
        const colX = { tx: 20, rx: 500 }, cw = 340;
        svg.append(txt(colX.tx, 18, '📱 Your phone (sending)', { fill: '#cfe0ff', 'font-weight': 700, 'font-size': 12.5 }), txt(colX.rx, 18, '🗄️ Server (receiving)', { fill: '#cfe0ff', 'font-weight': 700, 'font-size': 12.5 }));
        ['tx', 'rx'].forEach(side => {
          LY.forEach((ly, i) => {
            const y = 30 + i * 46, x = colX[side];
            const col = NET.L(ly.n).color;
            const active = f.side === side && f.d === i;
            svg.append(s('rect', { x, y, width: cw, height: 38, rx: 7, fill: active ? col + '33' : '#151d30', stroke: active ? col : '#2c3856', 'stroke-width': active ? 2 : 1 }));
            svg.append(txt(x + 10, y + 16, ly.name, { fill: col, 'font-weight': 700, 'font-size': 11.5 }), txt(x + 10, y + 30, 'run by: ' + ly.who, { 'font-size': 10 }));
          });
        });
        // peer arrows
        LY.forEach((ly, i) => { const y = 49 + i * 46; svg.append(s('line', { x1: colX.tx + cw + 6, y1: y, x2: colX.rx - 6, y2: y, stroke: NET.L(ly.n).color + '66', 'stroke-dasharray': '5 5' })); });
        svg.append(txt(W / 2, 274 - 12, 'dashed = peers that understand each other', { 'text-anchor': 'middle', 'font-size': 10 }));
        // the PDU being built
        const depth = f.side === 'tx' ? f.d : f.side === 'mid' ? 4 : f.d;
        const shown = LY.slice(0, depth + 1).reverse(); // outermost first
        const y0 = 290; let x = 20;
        svg.append(txt(20, y0 - 6, f.side === 'rx' ? 'What is left as it goes up:' : 'The data unit now (outermost header on the left):', { fill: '#cfe0ff', 'font-weight': 600 }));
        const unitW = Math.min(150, 820 / (shown.length + 1));
        shown.forEach((ly, i) => {
          const col = NET.L(ly.n).color, w = i === shown.length - 1 ? unitW * 1.4 : unitW;
          svg.append(s('rect', { x, y: y0, width: w - 3, height: 40, rx: 5, fill: col + (i === 0 ? '55' : '2a'), stroke: col }));
          svg.append(txt(x + (w - 3) / 2, y0 + 17, i === shown.length - 1 ? (shown.length > 1 && f.d >= 1 && ly.k === 'app' ? 'HTTP (encrypted)' : 'HTTP data') : ly.short + ' header', { 'text-anchor': 'middle', fill: '#e6ebf5', 'font-weight': 700, 'font-size': 11 }));
          svg.append(txt(x + (w - 3) / 2, y0 + 32, ly.k === 'link' ? 'rebuilt every hop' : ly.k === 'net' ? 'read by every router' : 'end to end', { 'text-anchor': 'middle', 'font-size': 9.5 }));
          x += w;
        });
        if (depth === 4) { svg.append(s('rect', { x, y: y0, width: 50, height: 40, rx: 5, fill: '#4f8cff2a', stroke: '#4f8cff' })); svg.append(txt(x + 25, y0 + 24, 'FCS', { 'text-anchor': 'middle', fill: '#e6ebf5', 'font-size': 11, 'font-weight': 700 })); }
        return svg;
      }
      const P = NET.Player(L.controls, { render: (f, i) => { NET.clear(L.stage); L.stage.append(h('div', { class: 'scroll-x' }, render(f))); const ly = LY[f.d]; NET.msg(L.explain, (f.side === 'tx' ? 'Going down: ' : f.side === 'rx' ? 'Going up: ' : 'In the network: ') + (f.side === 'mid' ? 'routers' : ly.name), f.msg + (f.side !== 'mid' ? `<br><br><span class="muted">Header added here: ${ly.hdr}</span>` : '')); void i; } });
      P.load(frames);
      return { destroy: P.destroy };
    }
  });
  // =====================================================================
  // 3. Anatomy of a packet
  // =====================================================================
  NET.register({
    id: 'f-packet', cat: 'found', icon: '🧬', title: 'Anatomy of a packet: how information is organised',
    desc: 'Bits, bytes and fixed-position fields. Build a real IPv4 header field by field, watch its checksum being computed, then play the router: lower the TTL, or corrupt one bit and see the packet rejected.',
    tags: 'basics fundamentals packet header ipv4 fields bytes bits hex checksum ttl protocol ihl total length big endian network byte order demultiplexing ethertype mtu',
    theory: `<p><b>Binary headers vs text headers.</b> Ethernet, IP, TCP and UDP headers are binary: every field sits at a fixed bit position with a fixed size, so hardware can read them in nanoseconds. HTTP/1.1 headers are text lines (<code>Host: www.example.org</code>) ended by a blank line; they are easy for humans but slower to parse, which is one reason HTTP/2 and HTTP/3 switched to binary framing.</p>
      <p><b>Network byte order.</b> Multi-byte numbers are sent most significant byte first (big-endian). Port 443 = 0x01BB is sent as 01 then BB.</p>
      <p><b>The Internet checksum</b> (RFC 1071) adds the header as 16-bit words with one's-complement arithmetic (any carry out of the top bit is added back at the bottom) and stores the complement of the sum. The receiver adds all words including the checksum; an undamaged header gives 0xFFFF. It catches every single-bit error but not, for example, two 16-bit words swapped.</p>
      <p><b>Demultiplexing chain.</b> Each header says what is inside it: EtherType 0x0800 → IPv4; IP protocol 6 → TCP (17 → UDP, 1 → ICMP); TCP destination port 443 → the HTTPS server. That is how a receiver knows how to read the next header.</p>
      <p>Book reference: section 5.6.1 (the IPv4 header) and 3.2.2 (error-detecting codes, including the Internet checksum).</p>`,
    mount(el) {
      const L = NET.lesson(el, this, {
        intro: `<h3>Everything is bytes</h3>
          <p>On the wire a packet is just a row of bits. To make sense of them, both sides agree on a layout: "the first 4 bits are the version, the next 4 bits are the header length, then 8 bits of service type…". Because every field has a <b>fixed position and size</b>, a router can find the destination address without searching: it is always bytes 16 to 19 of the IPv4 header.</p>
          <p>We usually write bytes in hexadecimal (base 16): one hex digit is 4 bits, so one byte is two digits, from <code>00</code> to <code>FF</code> (0 to 255). The IP address 192.168.1.23 is the four bytes <code>C0 A8 01 17</code>.</p>
          <h3>What a header must say</h3>
          <p>Look at the fields below and you will see they answer a handful of questions any delivery system must answer:</p>
          <ul><li><b>Where to?</b> Destination address. <b>From whom?</b> Source address, so replies can come back.</li>
          <li><b>How big?</b> Header length and total length, so the receiver knows where the data starts and ends.</li>
          <li><b>What is inside?</b> The protocol number (6 = TCP, 17 = UDP, 1 = ICMP), so the receiver knows which program reads the payload.</li>
          <li><b>Is it damaged?</b> A ${T('checksum')} computed from the header bytes.</li>
          <li><b>Is it lost in a loop?</b> ${T('ttl', 'TTL')}, a counter every router lowers by one.</li>
          <li><b>Was it cut up?</b> Identification, flags and fragment offset, used when a packet is larger than a link's ${T('mtu', 'MTU')}.</li></ul>
          <div class="keyidea"><b>Key idea.</b> Each header tells the receiver how to read the next one. The Ethernet header says "IPv4 inside" (type 0x0800), the IP header says "TCP inside" (protocol 6), and the TCP header says "for the program on port 443". Reading a packet is following this chain from the outside in.</div>
          <p>Click any field in the diagram to see its bits and who changes it. Edit the values, then use the router buttons.</p>`,
        quiz: [
          { q: 'A router lowers the TTL from 64 to 63. What else in the IPv4 header must it change?', opts: ['Nothing', 'The header checksum, because a header byte changed', 'The total length'], a: 1, why: 'The checksum covers the whole IPv4 header, TTL included. Changing any header byte means the checksum must be recomputed (or adjusted incrementally), at every router.' },
          { q: 'Where does a receiver learn that the IP payload is a UDP datagram?', opts: ['From the destination port', 'From the IP protocol field (17)', 'From the Ethernet type field'], a: 1, why: 'The Ethernet type only says "IPv4". Inside the IPv4 header, protocol 17 means UDP. Ports come after that, inside the UDP header.' },
          { q: 'The Header length field is 5. How many bytes is the header?', opts: ['5 bytes', '20 bytes', '40 bytes'], a: 1, why: 'The field counts 32-bit words: 5 × 4 = 20 bytes, the size of an IPv4 header without options.' }
        ],
        see: [['f-addresses', 'the address fields, and why some change on the way while others do not'], ['f-router', 'what a router does with each field'], ['encap', 'Ethernet, IP and TCP headers with a full hex dump'], ['frag', 'what Identification and Fragment offset are for']]
      });
      const st = { ver: 4, ihl: 5, dscp: 0, len: 60, id: 0x3c01, df: 1, mf: 0, off: 0, ttl: 64, proto: 6, src: '192.168.1.23', dst: '203.0.113.10', corrupt: -1, sel: 'ttl', log: [] };
      const ip4 = a => a.split('.').map(Number);
      const valid = a => /^\d{1,3}(\.\d{1,3}){3}$/.test(a) && ip4(a).every(x => x <= 255);
      function bytes(withSum) {
        const b = [st.ver << 4 | st.ihl, st.dscp << 2, st.len >> 8, st.len & 255, st.id >> 8, st.id & 255, (st.df << 6 | st.mf << 5 | st.off >> 8), st.off & 255, st.ttl, st.proto, 0, 0, ...ip4(st.src), ...ip4(st.dst)];
        if (withSum != null) { b[10] = withSum >> 8; b[11] = withSum & 255; }
        return b;
      }
      function csum(b) { let sum = 0; const steps = []; for (let i = 0; i < 20; i += 2) { const w = b[i] << 8 | b[i + 1]; sum += w; steps.push(w); } let folded = sum; while (folded > 0xffff) folded = (folded & 0xffff) + (folded >> 16); return { sum, folded, cs: (~folded) & 0xffff, steps }; }
      const F = [
        { k: 'ver', name: 'Version', bits: 4, row: 0, start: 0, val: () => st.ver, txt: 'Always 4 for IPv4 (IPv6 packets start with 6). The receiver checks it first.', who: 'Set by the sender. Never changes.' },
        { k: 'ihl', name: 'Header length', bits: 4, row: 0, start: 4, val: () => st.ihl, txt: 'Length of this header in 32-bit words. 5 means 20 bytes, no options. It tells the receiver where the payload begins.', who: 'Sender. Never changes.' },
        { k: 'dscp', name: 'Service type (DSCP / ECN)', bits: 8, row: 0, start: 8, val: () => st.dscp, txt: 'Marks for priority (for example voice) and for explicit congestion notification. Usually 0 on home traffic.', who: 'Sender; networks may re-mark it, and routers may set the ECN bits instead of dropping.' },
        { k: 'len', name: 'Total length', bits: 16, row: 0, start: 16, val: () => st.len, txt: 'Header plus payload, in bytes. A TCP SYN with options is often 60 bytes; a full-size packet is 1500.', who: 'Sender. Changes only if the packet is fragmented.', edit: 'num', min: 20, max: 65535 },
        { k: 'id', name: 'Identification', bits: 16, row: 1, start: 0, val: () => '0x' + NET.hex(st.id, 4), txt: 'A number that ties fragments of the same original packet together.', who: 'Sender (and NAT boxes sometimes rewrite it).' },
        { k: 'flags', name: 'Flags (DF, MF)', bits: 3, row: 1, start: 16, val: () => (st.df ? 'DF ' : '') + (st.mf ? 'MF' : '') || '0', txt: 'DF = do not fragment: drop and report instead (used for path-MTU discovery). MF = more fragments follow.', who: 'Sender; fragmentation sets MF.' },
        { k: 'off', name: 'Fragment offset', bits: 13, row: 1, start: 19, val: () => st.off, txt: 'Where this fragment\'s data belongs in the original packet, in units of 8 bytes.', who: 'Set when a packet is fragmented.' },
        { k: 'ttl', name: 'Time to live', bits: 8, row: 2, start: 0, val: () => st.ttl, txt: 'Hop counter. Every router subtracts 1; at 0 the packet is dropped and an ICMP "time exceeded" goes back to the source. Traceroute uses exactly this.', who: '<b>Changed by every router.</b> Linux starts at 64, Windows at 128.', edit: 'num', min: 0, max: 255 },
        { k: 'proto', name: 'Protocol', bits: 8, row: 2, start: 8, val: () => st.proto + ({ 6: ' TCP', 17: ' UDP', 1: ' ICMP' }[st.proto] || ''), txt: 'What the payload is: 6 = TCP, 17 = UDP, 1 = ICMP. This is the link to the next header in the chain.', who: 'Sender. Never changes.', edit: 'proto' },
        { k: 'cs', name: 'Header checksum', bits: 16, row: 2, start: 16, val: () => '0x' + NET.hex(csum(bytes(0)).cs, 4), txt: 'Protects the header only (not the data). Recomputed whenever a header field changes.', who: '<b>Recomputed by every router</b> (because TTL changed) and by NAT (because an address changed).' },
        { k: 'src', name: 'Source address', bits: 32, row: 3, start: 0, val: () => st.src, txt: 'Who sent the packet, so the reply can come back.', who: 'Sender. <b>Rewritten by NAT</b> on the way out of a home network.', edit: 'ip' },
        { k: 'dst', name: 'Destination address', bits: 32, row: 4, start: 0, val: () => st.dst, txt: 'Where the packet must go. Every router looks this up in its forwarding table.', who: 'Sender. Rewritten only by NAT on replies coming back in, or by load balancers.', edit: 'ip' }
      ];
      const btnTTL = NET.btn('🔀 Pass through a router', 'Do what a router does: verify the checksum, lower the TTL by one, recompute the checksum', () => router());
      const btnBit = NET.btn('⚡ Flip one random bit', 'Simulate noise on a link: one bit of the header changes but the checksum is not updated', () => { st.corrupt = Math.floor(Math.random() * 160); st.log.unshift('A bit was flipped by noise: bit ' + (st.corrupt % 8) + ' of byte ' + (st.corrupt >> 3) + '.'); draw(); });
      const btnReset = NET.btn('↺ Reset', 'Back to the original packet', () => { Object.assign(st, { ttl: 64, corrupt: -1, src: '192.168.1.23', dst: '203.0.113.10', len: 60, proto: 6, log: [] }); draw(); });
      L.controls.append(h('div', { class: 'group' }, btnTTL, btnBit, btnReset));
      function wire() { const sum = csum(bytes(0)).cs; const b = bytes(sum); if (st.corrupt >= 0) b[st.corrupt >> 3] ^= 1 << (7 - st.corrupt % 8); return b; }
      function router() {
        const b = wire(); const check = csum(b);
        if (check.folded !== 0xffff) { st.log.unshift('Router: the checksum does not match (sum = 0x' + NET.hex(check.folded, 4) + ', expected 0xFFFF). <b>Packet dropped silently.</b> If it was TCP, the sender will notice the missing acknowledgement and send it again.'); st.corrupt = -1; st.dropped = true; draw(); return; }
        if (st.ttl <= 1) { st.log.unshift('Router: TTL is ' + st.ttl + ', it would become 0. <b>Packet dropped</b>, and an ICMP "time exceeded" message goes back to ' + st.src + '.'); draw(); return; }
        const old = csum(bytes(0)).cs; st.ttl--; const nw = csum(bytes(0)).cs;
        st.log.unshift(`Router: checksum OK. TTL ${st.ttl + 1} → ${st.ttl}, checksum 0x${NET.hex(old, 4)} → 0x${NET.hex(nw, 4)}. Everything else is unchanged.`);
        draw();
      }
      const svgHost = h('div', { class: 'scroll-x' }), dumpHost = h('div'), sumHost = h('div', { class: 'devcard', style: { marginTop: '10px' } });
      L.stage.append(svgHost, h('p', { class: 'cap' }, 'The 20-byte IPv4 header, drawn 32 bits (4 bytes) per row as in the standard. Click a field.'), dumpHost, sumHost);
      function draw() {
        st.dropped = false;
        const W = 820, rowH = 52, X0 = 40, bw = (W - X0 - 10) / 32;
        const svg = svgEl(W, 30 + 5 * rowH + 6, 620);
        for (let i = 0; i < 32; i += 4) svg.append(txt(X0 + i * bw + 2, 14, String(i), { 'font-size': 9.5 }));
        svg.append(txt(X0 + 31 * bw, 14, '31', { 'font-size': 9.5 }));
        for (let r = 0; r < 5; r++) svg.append(txt(4, 30 + r * rowH + 30, 'byte ' + r * 4, { 'font-size': 8.5 }));
        const wb = wire();
        F.forEach(f => {
          const x = X0 + f.start * bw, y = 22 + f.row * rowH, w = Math.min(f.bits, 32) * bw;
          const firstByte = f.row * 4 + (f.start >> 3), nB = Math.max(1, Math.ceil(f.bits / 8));
          const hit = st.corrupt >= 0 && (st.corrupt >> 3) >= firstByte && (st.corrupt >> 3) < firstByte + nB && !(f.k === 'flags' || f.k === 'off') || (st.corrupt >= 0 && (f.k === 'flags' || f.k === 'off') && (st.corrupt >> 3) >= 6 && (st.corrupt >> 3) <= 7);
          const g = s('g', { class: 'clickable', style: { cursor: 'pointer' } });
          const col = ['ttl', 'cs'].includes(f.k) ? '#ffc145' : ['src', 'dst'].includes(f.k) ? '#ff9f43' : f.k === 'proto' ? '#c77dff' : '#4f8cff';
          g.append(s('rect', { x: x + 1, y, width: w - 2, height: rowH - 6, rx: 6, fill: (st.sel === f.k ? col + '44' : col + '1a'), stroke: hit ? '#ff5d6c' : (st.sel === f.k ? col : col + '88'), 'stroke-width': st.sel === f.k || hit ? 2.2 : 1 }));
          g.append(txt(x + w / 2, y + 17, f.bits >= 8 ? f.name : f.name.split(' ')[0], { 'text-anchor': 'middle', fill: '#e6ebf5', 'font-size': f.bits >= 8 ? 11 : 10, 'font-weight': 600 }));
          g.append(txt(x + w / 2, y + 34, String(f.val()), { 'text-anchor': 'middle', fill: col, 'font-size': 12, 'font-weight': 700, class: 'mono' }));
          g.addEventListener('click', () => { st.sel = f.k; draw(); });
          svg.append(g);
        });
        NET.clear(svgHost); svgHost.append(svg);
        // hex dump coloured by field
        const regions = [[0, 1, '#4f8cff', 'Version + header length'], [1, 1, '#4f8cff', 'Service type'], [2, 2, '#4f8cff', 'Total length'], [4, 2, '#4f8cff', 'Identification'], [6, 2, '#4f8cff', 'Flags + fragment offset'], [8, 1, '#ffc145', 'TTL'], [9, 1, '#c77dff', 'Protocol'], [10, 2, '#ffc145', 'Checksum'], [12, 4, '#ff9f43', 'Source address'], [16, 4, '#ff9f43', 'Destination address']];
        NET.clear(dumpHost);
        dumpHost.append(h('div', { class: 'byterow', style: { margin: '8px 0 2px' } }, wb.map((v, i) => { const r = regions.find(z => i >= z[0] && i < z[0] + z[1]); const bad = st.corrupt >= 0 && (st.corrupt >> 3) === i; return h('span', { class: 'hxb', title: r[3] + ' — byte ' + i + ' = ' + NET.bin(v), style: { background: (bad ? '#ff5d6c' : r[2]) + '33', color: bad ? '#ff9aa4' : r[2], padding: '2px 4px', borderRadius: '3px' } }, NET.hex(v)); })),
          h('p', { class: 'cap' }, 'The same header as the 20 bytes actually sent, in hexadecimal. Hover a byte to see its bits.'));
        // checksum walk-through
        const c = csum(bytes(0)); const rx = csum(wb);
        NET.clear(sumHost);
        sumHost.append(h('h5', null, 'How the checksum is computed'),
          h('div', { class: 'mono', style: { fontSize: '11.5px', lineHeight: '1.6' }, html:
            'Add the ten 16-bit words (checksum field taken as 0000):<br>' + c.steps.map(w => NET.hex(w, 4)).join(' + ') + '<br>= 0x' + NET.hex(c.sum, 5) + (c.sum > 0xffff ? ' → fold the carry back in: 0x' + NET.hex(c.sum & 0xffff, 4) + ' + 0x' + NET.hex(c.sum >> 16, 1) + ' = 0x' + NET.hex(c.folded, 4) : '') + '<br>checksum = NOT 0x' + NET.hex(c.folded, 4) + ' = <b style="color:#ffc145">0x' + NET.hex(c.cs, 4) + '</b><br>' +
            'Receiver adds all ten words of what arrived, checksum included: 0x' + NET.hex(rx.folded, 4) + (rx.folded === 0xffff ? ' = FFFF ✔ header intact' : ' ≠ FFFF ✘ <b style="color:#ff5d6c">header damaged</b>') }));
        const f = F.find(z => z.k === st.sel);
        const ed = h('div', { style: { marginTop: '8px' } });
        if (f.edit === 'num') { const inp = NET.input(st[f.k], { type: 'number', min: f.min, max: f.max, style: { width: '90px' } }); inp.addEventListener('change', () => { const v = Math.max(f.min, Math.min(f.max, Math.round(+inp.value || 0))); st[f.k] = v; st.corrupt = -1; draw(); }); ed.append(NET.field('Set ' + f.name, inp, 'Change this field and watch the bytes and checksum update')); }
        if (f.edit === 'ip') { const inp = NET.input(st[f.k], { type: 'text', style: { width: '130px' } }); inp.addEventListener('change', () => { if (valid(inp.value.trim())) { st[f.k] = inp.value.trim(); st.corrupt = -1; } draw(); }); ed.append(NET.field('Set ' + f.name, inp, 'Type an IPv4 address such as 10.0.0.5')); }
        if (f.edit === 'proto') ed.append(NET.field('Set protocol', NET.select([['6', '6 · TCP'], ['17', '17 · UDP'], ['1', '1 · ICMP']], String(st.proto), e => { st.proto = +e.target.value; draw(); }), 'What the payload of this packet is'));
        const bitsOf = () => { const by = wb; const startBit = f.row * 32 + f.start; let out = ''; for (let i = 0; i < f.bits; i++) { const bi = startBit + i; out += (by[bi >> 3] >> (7 - bi % 8)) & 1; if (i % 8 === 7 && i < f.bits - 1) out += ' '; } return out; };
        NET.msg(L.explain, f.name + ' · ' + f.bits + ' bits', f.txt + '<br><br><b>Who changes it:</b> ' + f.who + `<br><br><span class="mono" style="font-size:11.5px">bits: ${bitsOf()}</span>`, h('div', null, ed, st.log.length ? h('div', { class: 'devcard', style: { marginTop: '8px' } }, h('h5', null, 'What happened'), h('div', { html: st.log.slice(0, 4).map((l, i) => '<p style="margin:0 0 6px;' + (i ? 'opacity:.6' : '') + '">' + l + '</p>').join('') })) : null));
      }
      draw();
    }
  });

  // =====================================================================
  // 4. Three kinds of address
  // =====================================================================
  NET.register({
    id: 'f-addresses', cat: 'found', icon: '🏷️', title: 'Names, IP addresses, ports and MAC addresses',
    desc: 'Four labels on every request and what each one is for. Follow one packet hop by hop and see which labels change (the MAC addresses, every hop) and which stay (IP and port, unless NAT steps in). Then decide: same network, or via the router?',
    tags: 'basics fundamentals mac address ip address port name hop by hop arp default gateway subnet same network nat socket 5-tuple interface',
    theory: `<p><b>Why two addresses at all (MAC and IP)?</b> A MAC address is burned into the interface by the manufacturer and says nothing about where the device is, so it cannot be used to find a path across the world: a router would need an entry for every device on Earth. An IP address is given by the network the device is attached to, and its first bits (the prefix) name that network, so one routing entry covers millions of hosts. MAC addresses are used only for the last step on each link.</p>
      <p><b>ARP</b> connects the two: before sending a frame to the next box, a host broadcasts "who has 192.168.1.1?" and the owner replies with its MAC. The answer is cached for a few minutes.</p>
      <p><b>Ports:</b> 0–1023 are well-known (80 HTTP, 443 HTTPS, 53 DNS, 22 SSH, 25 SMTP); a client picks a temporary (ephemeral) source port, typically 49152–65535 or 32768–60999 on Linux.</p>
      <p>Book reference: sections 5.6.2 (IP addresses), 5.6.4 (ARP and its use with a default gateway), 6.5.2 (TCP ports).</p>`,
    mount(el) {
      const L = NET.lesson(el, this, {
        intro: `<h3>Four labels, four jobs</h3>
          <p>When you open <code>https://www.example.org</code>, your phone ends up putting four kinds of label on the data. Each one answers a different question, at a different layer:</p>
          <table class="tbl" style="margin:6px 0 10px;font-family:var(--font);font-size:13px"><tr><th>Label</th><th>Example</th><th>Answers</th><th>Scope</th><th>Who assigns it</th></tr>
          <tr><td><b>Name</b></td><td class="mono">www.example.org</td><td style="text-align:left">Which service do people mean?</td><td>global, for humans</td><td>the domain owner, via ${T('dns', 'DNS')}</td></tr>
          <tr><td><b>IP address</b></td><td class="mono">203.0.113.10</td><td style="text-align:left">Which machine, on which network?</td><td>end to end</td><td>the network you join (DHCP, or set by hand)</td></tr>
          <tr><td><b>Port</b></td><td class="mono">443</td><td style="text-align:left">Which program on that machine?</td><td>end to end</td><td>the program (servers use fixed ports, clients random ones)</td></tr>
          <tr><td><b>MAC address</b></td><td class="mono">3c:a6:2f:5e:00:01</td><td style="text-align:left">Which box on this one link?</td><td><b>one hop only</b></td><td>the manufacturer of the interface</td></tr></table>
          <p>An analogy that holds up well: the IP address is the street address of a building, the port is the apartment number, and the MAC address is like the label a courier writes for the next leg of the trip ("from depot A to depot B"). The label is replaced at every depot; the street address on the parcel never changes.</p>
          <div class="pitfall"><b>A common confusion.</b> An IP address belongs to an <b>interface</b>, not to a person or a whole device. Your phone has one address on Wi-Fi and a different one on 4G. A router has one address per link it connects. And ports are not part of IP at all: they live in the TCP or UDP header.</div>
          <h3>Two questions every sender asks</h3>
          <p>Before sending, a host asks: <b>1. Is the destination on my own network?</b> It compares the destination IP address with its own address and ${T('subnet')} mask. If yes, it delivers directly. If not, it sends the frame to its ${T('gateway', 'default gateway')}, the home router. <b>2. What is the MAC address of the box I am handing it to?</b> It asks with ${T('arp', 'ARP')}. Note that for a far-away server, the frame is addressed to the <i>router's</i> MAC while the packet inside still carries the <i>server's</i> IP address.</p>
          <p>View 1 below follows one packet across five links. View 2 lets you play the sender's decision.</p>`,
        quiz: [
          { q: 'Your phone sends a packet to a server in Japan. What is the destination MAC address of the frame leaving your phone?', opts: ['The server\'s MAC address', 'Your home router\'s MAC address', 'ff:ff:ff:ff:ff:ff'], a: 1, why: 'MAC addresses only work on one link. The server is not on your Wi-Fi, so the frame goes to the next box on the way, the default gateway. The IP destination inside is still the server.' },
          { q: 'Which labels are the same on the first link (Wi-Fi) and on the last link (datacenter), with a home NAT on the way?', opts: ['All of them', 'Destination IP and destination port', 'Only the MAC addresses'], a: 1, why: 'NAT rewrote the source IP and source port. MAC addresses were replaced on every link. The destination IP and port that the phone chose arrive unchanged.' },
          { q: 'Laptop 192.168.1.40/24 sends to the printer 192.168.1.80. Does the packet go through the router?', opts: ['Yes, everything goes through the router', 'No: same /24 network, so the laptop ARPs for the printer and sends directly (through the switch)', 'Only if NAT is enabled'], a: 1, why: 'The first 24 bits (192.168.1) match, so both are on the same subnet. The router is only needed to leave the subnet.' }
        ],
        see: [['f-devices', 'how a switch uses MAC addresses and a router uses IP addresses'], ['arp', 'ARP requests and replies step by step'], ['f-ipaddr', 'how IP addresses and subnets are handed out'], ['journey', 'the same labels changing in the full journey']]
      });
      const view = NET.select([['hops', 'View 1 · Hop by hop'], ['decide', 'View 2 · Same network or via the router?']], 'hops', () => draw());
      const natSel = NET.select([['on', 'Home IPv4 with NAT (usual)'], ['off', 'No NAT (as with IPv6, or a public address)']], 'on', () => draw());
      const dirSel = NET.select([['out', 'Request (phone → server)'], ['back', 'Reply (server → phone)']], 'out', () => draw());
      const g1 = h('div', { class: 'group' }, NET.field('Case', natSel, 'Does the home router translate addresses?'), NET.field('Direction', dirSel, 'Follow the request or its reply'));
      const g2 = h('div', { class: 'group' });
      const pb = h('div', { class: 'group' }); g1.append(pb);
      L.controls.append(h('div', { class: 'group' }, NET.field('View', view, 'Choose what to explore')), g1, g2);
      const BOX = [
        { k: 'phone', icon: '📱', l: 'Phone', sub: '192.168.1.23' }, { k: 'router', icon: '📶', l: 'Home router', sub: 'NAT · 198.51.100.77' },
        { k: 'isp', icon: '🔀', l: 'ISP router', sub: '' }, { k: 'core', icon: '🔀', l: 'Backbone router', sub: '' },
        { k: 'dc', icon: '🏢', l: 'Datacenter router', sub: '' }, { k: 'server', icon: '🖥️', l: 'Server', sub: '203.0.113.10' }
      ];
      const MACS = ['a4:83:e7:12:34:56', '3c:a6:2f:5e:00:01', '3c:a6:2f:5e:00:02', '00:1b:21:aa:01:01', '00:1b:21:aa:01:02', '00:1b:21:aa:02:01', '00:1b:21:aa:02:02', '0c:42:a1:00:00:01', '0c:42:a1:00:00:02', '0c:42:a1:00:00:10'];
      // link i joins BOX[i] and BOX[i+1]; macs: [left interface, right interface]
      const LINKMAC = [[MACS[0], MACS[1]], [MACS[2], MACS[3]], [MACS[4], MACS[5]], [MACS[6], MACS[7]], [MACS[8], MACS[9]]];
      const LINKNAME = ['Wi-Fi', 'fibre (access)', '100G fibre', '100G fibre', 'Ethernet'];
      let P = null;
      function hopFrames() {
        const nat = natSel.value === 'on', back = dirSel.value === 'back';
        const fr = [];
        for (let j = 0; j < 5; j++) {
          const i = back ? 4 - j : j; // link index
          const [lm, rm] = LINKMAC[i];
          const inside = i === 0; // link before the NAT
          let sip = '192.168.1.23', sp = 50112; if (nat && !inside) { sip = '198.51.100.77'; sp = 40001; }
          const pkt = back ? { smac: rm, dmac: lm, sip: '203.0.113.10', sp: 443, dip: sip, dp: sp } : { smac: lm, dmac: rm, sip, sp, dip: '203.0.113.10', dp: 443 };
          pkt.ttl = back ? 64 - (4 - i) : 64 - i; pkt.link = i;
          fr.push(pkt);
        }
        fr.forEach((f, j) => {
          const p = fr[j - 1];
          f.chg = p ? Object.keys(f).filter(k => ['smac', 'dmac', 'sip', 'sp', 'dip', 'dp', 'ttl'].includes(k) && f[k] !== p[k]) : [];
          const from = back ? BOX[f.link + 1] : BOX[f.link], to = back ? BOX[f.link] : BOX[f.link + 1];
          let m = `On the <b>${LINKNAME[f.link]}</b> link, ${from.l} → ${to.l}. `;
          if (!p) m += back ? 'The server answers: it swaps source and destination of what it received. The frame goes to its own router, the next box on the link.' : 'The phone puts the server\'s IP address and port 443 in the packet, but addresses the frame to the <b>home router</b>, its default gateway, because the server is not on the Wi-Fi network. It learned the router\'s MAC with ARP.';
          else {
            const parts = [];
            if (f.chg.includes('smac') || f.chg.includes('dmac')) parts.push('<b>both MAC addresses are new</b>: the previous frame ended at ' + from.l + ', which built a new frame for this link');
            if (f.chg.includes('ttl')) parts.push('TTL went down by one');
            if (f.chg.includes('sip') || f.chg.includes('dip')) parts.push('<b>NAT rewrote ' + (back ? 'the destination' : 'the source') + ' IP address and port</b> (' + (back ? '198.51.100.77:40001 → 192.168.1.23:50112, using its translation table' : '192.168.1.23:50112 → 198.51.100.77:40001, and it noted this in its table') + ')');
            m += 'Compared with the previous link: ' + parts.join('; ') + '.';
            if (!(f.chg.includes('sip') || f.chg.includes('dip'))) m += ' The IP addresses and ports are exactly as before.';
          }
          f.msg = m;
        });
        return fr;
      }
      function drawHops(f) {
        const W = 900, H = 330, svg = svgEl(W, H, 700), bx = 18, gap = (W - 2 * bx - 6 * 112) / 5;
        const X = i => bx + i * (112 + gap);
        BOX.forEach((b, i) => {
          const active = f.link === i || f.link + 1 === i;
          svg.append(s('rect', { x: X(i), y: 18, width: 112, height: 64, rx: 9, fill: active ? '#22325a' : '#1b2438', stroke: active ? '#6d93ec' : '#3a4a6e', 'stroke-width': 1.5 }));
          svg.append(txt(X(i) + 56, 42, b.icon, { 'text-anchor': 'middle', 'font-size': 18 }), txt(X(i) + 56, 60, b.l, { 'text-anchor': 'middle', fill: '#e6ebf5', 'font-size': 11, 'font-weight': 600 }), txt(X(i) + 56, 74, b.k === 'router' && natSel.value === 'off' ? 'router' : b.sub, { 'text-anchor': 'middle', 'font-size': 9, class: 'mono' }));
          if (i < 5) {
            const on = f.link === i;
            svg.append(s('line', { x1: X(i) + 112, y1: 50, x2: X(i + 1), y2: 50, stroke: on ? '#ffc145' : '#4a5a80', 'stroke-width': on ? 4 : 2.5 }));
            svg.append(txt((X(i) + 112 + X(i + 1)) / 2, 100, LINKNAME[i], { 'text-anchor': 'middle', 'font-size': 9.5 }));
            // MACs at each interface
            svg.append(txt(X(i) + 112, 116 + 0, '', {}));
          }
        });
        // frame card
        const y0 = 130, rows = [['Link header (layer 2)', '#4f8cff', [['dst MAC', 'dmac'], ['src MAC', 'smac']]], ['IP header (layer 3)', '#38c793', [['src IP', 'sip'], ['dst IP', 'dip'], ['TTL', 'ttl']]], ['TCP header (layer 4)', '#ffc145', [['src port', 'sp'], ['dst port', 'dp']]]];
        svg.append(txt(20, y0 - 6, 'The frame on the highlighted link (yellow = changed since the previous link):', { fill: '#cfe0ff', 'font-weight': 600 }));
        let y = y0;
        rows.forEach(([name, col, fl]) => {
          svg.append(s('rect', { x: 20, y, width: W - 40, height: 52, rx: 8, fill: col + '14', stroke: col + '88' }));
          svg.append(txt(30, y + 18, name, { fill: col, 'font-weight': 700, 'font-size': 11.5 }));
          const cw = (W - 230) / fl.length;
          fl.forEach(([lab, k], j) => {
            const x = 200 + j * cw, ch = f.chg.includes(k);
            svg.append(s('rect', { x, y: 8 + y, width: cw - 10, height: 36, rx: 6, fill: ch ? '#ffc14533' : '#0f1626', stroke: ch ? '#ffc145' : '#2c3856' }));
            svg.append(txt(x + 8, y + 22, lab, { 'font-size': 9.5 }), txt(x + 8, y + 37, String(f[k]), { 'font-size': 11.5, fill: ch ? '#ffe39a' : '#e6ebf5', class: 'mono', 'font-weight': 600 }));
          });
          y += 60;
        });
        svg.append(txt(20, y + 6, 'Inside: the encrypted HTTP request (TLS). No device on the way reads or changes it.', { 'font-size': 10.5 }));
        return svg;
      }
      // ---------- view 2 ----------
      const D2 = { me: '192.168.1.23', mask: 24, dst: '192.168.1.80' };
      const toInt = a => a.split('.').reduce((x, y) => (x * 256) + (+y), 0) >>> 0;
      const okIP = a => /^\d{1,3}(\.\d{1,3}){3}$/.test(a) && a.split('.').every(x => +x <= 255);
      function drawDecide() {
        NET.clear(g2);
        const me = NET.input(D2.me, { type: 'text', style: { width: '120px' } }), mk = NET.select([8, 16, 20, 24, 26, 28].map(n => [String(n), '/' + n]), String(D2.mask), null), ds = NET.input(D2.dst, { type: 'text', style: { width: '120px' } });
        const go = () => { if (okIP(me.value.trim())) D2.me = me.value.trim(); if (okIP(ds.value.trim())) D2.dst = ds.value.trim(); D2.mask = +mk.value; renderDecide(); };
        [me, ds].forEach(x => x.addEventListener('change', go)); mk.addEventListener('change', go);
        g2.append(NET.field('My address', me, 'The sender\'s own IPv4 address'), NET.field('Mask', mk, 'Prefix length of the sender\'s subnet'), NET.field('Destination', ds, 'Where the packet must go'));
        const ex = h('div', { class: 'group' }, ...[['192.168.1.80', 'printer'], ['192.168.2.5', 'neighbour subnet'], ['203.0.113.10', 'web server'], ['8.8.8.8', 'public DNS']].map(([a, n]) => NET.btn(n, 'Try destination ' + a, () => { D2.dst = a; ds.value = a; renderDecide(); })));
        g2.append(ex);
        renderDecide();
      }
      function renderDecide() {
        const m = D2.mask, maskInt = m ? (0xffffffff << (32 - m)) >>> 0 : 0;
        const a = toInt(D2.me), b = toInt(D2.dst), same = ((a & maskInt) >>> 0) === ((b & maskInt) >>> 0);
        const bits = x => NET.bin(x, 32).replace(/(.{8})(?!$)/g, '$1.');
        const W = 860, H = 250, svg = svgEl(W, H, 640);
        const rows = [['my address', a], ['destination', b], ['mask /' + m, maskInt]];
        rows.forEach(([lab, v], r) => {
          const y = 26 + r * 30;
          svg.append(txt(10, y + 4, lab, { 'font-size': 11 }));
          const str = bits(v);
          [...str].forEach((c, i) => {
            const bitIndex = i - Math.floor(i / 9); if (c === '.') return;
            const inNet = bitIndex < m;
            svg.append(txt(130 + i * 13, y + 4, c, { class: 'mono', 'font-size': 12, fill: r === 2 ? (c === '1' ? '#9fc0ff' : '#56627f') : inNet ? '#ffc145' : '#8592ad', 'font-weight': inNet && r < 2 ? 700 : 400 }));
          });
        });
        svg.append(s('line', { x1: 130 + m * 13 + Math.floor((m - 1) / 8) * 13 + 9, y1: 8, x2: 130 + m * 13 + Math.floor((m - 1) / 8) * 13 + 9, y2: 100, stroke: '#ff9f43', 'stroke-dasharray': '4 3' }));
        svg.append(txt(130, 118, 'network part (first ' + m + ' bits, yellow) ← | → host part', { 'font-size': 10.5 }));
        // outcome diagram
        const y = 140;
        svg.append(s('rect', { x: 20, y, width: 120, height: 60, rx: 8, fill: '#1b2438', stroke: '#3a4a6e' }), txt(80, y + 26, '💻 sender', { 'text-anchor': 'middle', fill: '#e6ebf5' }), txt(80, y + 44, D2.me, { 'text-anchor': 'middle', 'font-size': 10, class: 'mono' }));
        if (same) {
          svg.append(s('rect', { x: 330, y, width: 120, height: 60, rx: 8, fill: '#1b2438', stroke: '#3a4a6e' }), txt(390, y + 26, '🔀 switch', { 'text-anchor': 'middle', fill: '#e6ebf5' }));
          svg.append(s('rect', { x: 640, y, width: 140, height: 60, rx: 8, fill: '#1d3a30', stroke: '#38c793' }), txt(710, y + 26, '🎯 destination', { 'text-anchor': 'middle', fill: '#e6ebf5' }), txt(710, y + 44, D2.dst, { 'text-anchor': 'middle', 'font-size': 10, class: 'mono' }));
          svg.append(s('line', { x1: 140, y1: y + 30, x2: 330, y2: y + 30, stroke: '#38c793', 'stroke-width': 3 }), s('line', { x1: 450, y1: y + 30, x2: 640, y2: y + 30, stroke: '#38c793', 'stroke-width': 3 }));
          svg.append(txt(150, y + 82, 'ARP: "who has ' + D2.dst + '?"  → frame to the destination\'s own MAC. No router involved.', { fill: '#bdf0db', 'font-size': 11 }));
        } else {
          svg.append(s('rect', { x: 330, y, width: 140, height: 60, rx: 8, fill: '#3a2f14', stroke: '#ffc145' }), txt(400, y + 26, '📶 default gateway', { 'text-anchor': 'middle', fill: '#e6ebf5' }), txt(400, y + 44, 'the router', { 'text-anchor': 'middle', 'font-size': 10 }));
          svg.append(s('rect', { x: 640, y, width: 140, height: 60, rx: 8, fill: '#1b2438', stroke: '#3a4a6e' }), txt(710, y + 26, '☁️ other networks', { 'text-anchor': 'middle', fill: '#e6ebf5' }), txt(710, y + 44, D2.dst, { 'text-anchor': 'middle', 'font-size': 10, class: 'mono' }));
          svg.append(s('line', { x1: 140, y1: y + 30, x2: 330, y2: y + 30, stroke: '#ffc145', 'stroke-width': 3 }), s('line', { x1: 470, y1: y + 30, x2: 640, y2: y + 30, stroke: '#4a5a80', 'stroke-width': 2.5, 'stroke-dasharray': '6 4' }));
          svg.append(txt(150, y + 82, 'ARP for the router (not the destination!) → frame to the router\'s MAC; the IP packet inside still says ' + D2.dst + '.', { fill: '#ffe39a', 'font-size': 11 }));
        }
        NET.clear(L.stage); L.stage.append(h('div', { class: 'scroll-x' }, svg), h('p', { class: 'cap' }, 'The sender compares only the network part. The mask decides where that part ends.'));
        NET.msg(L.explain, same ? 'Same network: deliver directly' : 'Different network: hand it to the router',
          `My network is <code>${[...Array(4)].map((_, i) => ((a & maskInt) >>> (24 - 8 * i)) & 255).join('.')}/${m}</code>; the destination\'s network under the same mask is <code>${[...Array(4)].map((_, i) => ((b & maskInt) >>> (24 - 8 * i)) & 255).join('.')}/${m}</code>. ` +
          (same ? 'They are equal, so the destination is on the same link (the same LAN). The sender finds its MAC with ARP and sends the frame straight to it; a switch carries it, no router touches it.' : 'They differ, so the destination is somewhere else. The sender never ARPs for a far-away address: it sends the frame to its default gateway, whose MAC it learned with ARP, and lets the router take it from there.'));
      }
      function draw() {
        if (P) { P.destroy(); P = null; }
        const v = view.value; g1.style.display = v === 'hops' ? '' : 'none'; g2.style.display = v === 'decide' ? '' : 'none';
        NET.clear(L.stage);
        if (v === 'decide') { drawDecide(); return; }
        const host = h('div', { class: 'scroll-x' }); L.stage.append(host, h('p', { class: 'cap' }, 'Step through the five links. The highlighted link is where this frame travels.'));
        NET.clear(pb);
        P = NET.Player(pb, { render: f => { NET.clear(host); host.append(drawHops(f)); NET.msg(L.explain, 'Link ' + (f.link + 1) + ' of 5 · ' + LINKNAME[f.link], f.msg); } });
        P.load(hopFrames());
      }
      draw();
      return { destroy() { if (P) P.destroy(); } };
    }
  });
})();
