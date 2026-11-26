/* encap.js — encapsulation with real bytes: build a real TCP/IPv4/Ethernet frame, follow it through a switch and a router */
(function () {
  'use strict';
  const { h, clear } = NET;
  const A = { mac: '02:00:00:aa:aa:01', ip: '192.168.1.23', port: 50112 };
  const RL = { mac: '02:00:00:cc:cc:01' }, RR = { mac: '02:00:00:cc:cc:02' };
  const B = { mac: '02:00:00:bb:bb:01', ip: '203.0.113.10', port: 80 };

  function ipHeader(src, dst, ttl, id, proto, plen) {
    const hd = [0x45, 0, ...NET.u16(20 + plen), ...NET.u16(id), 0x40, 0, ttl, proto, 0, 0, ...NET.ipBytes(src), ...NET.ipBytes(dst)];
    const c = NET.inetSum(hd); hd[10] = c >> 8; hd[11] = c & 255; return hd;
  }
  function tcpHeader(sp, dp, seq, ack, flags, win, payload, src, dst) {
    const hd = [...NET.u16(sp), ...NET.u16(dp), ...NET.u32(seq), ...NET.u32(ack), 0x50, flags, ...NET.u16(win), 0, 0, 0, 0];
    const pseudo = [...NET.ipBytes(src), ...NET.ipBytes(dst), 0, 6, ...NET.u16(20 + payload.length)];
    const c = NET.inetSum([...pseudo, ...hd, ...payload]); hd[16] = c >> 8; hd[17] = c & 255; return hd;
  }
  function ethFrame(dst, src, payload) {
    let body = [...NET.macBytes(dst), ...NET.macBytes(src), 0x08, 0x00, ...payload];
    const pad = Math.max(0, 60 - body.length); body = body.concat(new Array(pad).fill(0));
    const crc = NET.crc32(body); // sent least-significant byte first
    return { bytes: body.concat([crc & 255, (crc >>> 8) & 255, (crc >>> 16) & 255, crc >>> 24]), pad, crc };
  }
  function toyEncrypt(bytes) { const r = NET.rand(0xC0FFEE); return bytes.map(b => b ^ Math.floor(r() * 256)); }

  NET.register({
    id: 'encap', cat: 'overview', icon: '🧅', featured: true, title: 'Encapsulation, byte by byte',
    desc: 'Type a message and watch each layer wrap it in a real header (with real checksums and CRC), cross a switch and a router, and unwrap on the other side.',
    tags: 'osi tcp/ip encapsulation decapsulation hex header checksum crc pdu switch router',
    theory: '<p>Each layer treats everything it receives from above as opaque <b>payload</b> and adds its own header (and sometimes a trailer). The unit of data has a different name at each level: message, segment, packet, frame, bits.</p><p><b>OSI vs TCP/IP:</b> the OSI model has 7 layers; the Internet uses 4 (link, internet, transport, application). Sessions and data representation (OSI layers 5 and 6) are handled inside applications and libraries like TLS.</p><p>The bytes here are real: the IPv4 and TCP checksums use the Internet checksum (16-bit one\'s complement sum), and the Ethernet FCS is the real CRC-32. The encryption is a toy XOR stream, only to show that the bytes become unreadable.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const msgIn = NET.input('GET /index.html HTTP/1.1\\r\\nHost: example.org\\r\\n\\r\\n', { style: { width: '330px' } });
      const tlsC = h('input', { type: 'checkbox' }); tlsC.checked = false;
      const mssSel = NET.select([['1460', '1460 (normal Ethernet)'], ['24', '24 (tiny, to see segmentation)']], '1460', () => rebuild());
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1, h('div', { class: 'group' }, NET.field('Message', msgIn, 'The application data to send. \\r\\n is a line break as HTTP uses it.'), NET.btn('Build', 'Rebuild every step with this message and these settings.', () => rebuild(), 'primary'),
        h('label', { class: 'field', 'data-help': 'Encrypt the message at the presentation layer (like TLS). Routers then only see ciphertext.' }, tlsC, 'Encrypt (L6)'), NET.field('MSS', mssSel, 'Maximum Segment Size: the most data TCP puts in one segment. A small value splits the message into several segments.')));
      tlsC.addEventListener('change', rebuild);
      const P = NET.Player(g1, { render }); P.setSpeed(1000);
      const dwrap = h('div', { class: 'dwrap' }), info = h('div');
      L.stage.append(dwrap, info);
      let frames = [];

      const COLS = { A: 20, S: 300, R: 520, B: 820 }, BW = 160, BH = 38, GAP = 6, Y0 = 30;
      const rowY = n => Y0 + (7 - n) * (BH + GAP);
      const DEV = { A: { name: 'Sender', layers: [1, 2, 3, 4, 5, 6, 7] }, S: { name: 'Switch', layers: [1, 2] }, R: { name: 'Router', layers: [1, 2, 3] }, B: { name: 'Receiver', layers: [1, 2, 3, 4, 5, 6, 7] } };
      const posOf = (d, n) => [COLS[d] + BW - 34, rowY(n) + BH / 2];

      function rebuild() {
        frames = [];
        const text = msgIn.value.replace(/\\r/g, '\r').replace(/\\n/g, '\n');
        const app = NET.utf8(text);
        const mss = +mssSel.value;
        let l6 = app, tlsHdr = [];
        const R = (o) => frames.push(o);
        const regions = (parts) => { let o = 0; return parts.filter(p => p.len).map(p => { const r = { from: o, to: o + p.len, color: p.color, label: p.label }; o += p.len; return r; }); };
        const C = n => NET.L(n).color;
        R({ dev: 'A', n: 7, title: 'Application creates the message', bytes: app, regs: regions([{ len: app.length, color: C(7), label: 'HTTP message' }]), pdu: [[7, 'HTTP data', app.length]],
          msg: `The browser writes an HTTP request: <b>${app.length} bytes</b> of text (UTF-8). It hands them to the layer below through the socket API (<code>send()</code>), without caring how they will travel.` });
        if (tlsC.checked) {
          const ct = toyEncrypt(app); const tag = new Array(16).fill(0).map((_, i) => (ct[i % ct.length] * 31 + i * 17) & 255);
          tlsHdr = [0x17, 0x03, 0x03, ...NET.u16(ct.length + 16)]; l6 = [...tlsHdr, ...ct, ...tag];
          R({ dev: 'A', n: 6, title: 'Presentation: encrypt (TLS record)', bytes: l6, regs: regions([{ len: 5, color: C(6), label: 'TLS record header' }, { len: ct.length, color: '#ff8fb1', label: 'ciphertext' }, { len: 16, color: C(6), label: 'authentication tag' }]), pdu: [[6, 'TLS hdr', 5], [6, 'encrypted data + tag', ct.length + 16]],
            msg: 'The presentation function <b>encrypts</b> the data and adds a 5-byte <b>TLS record header</b> (type 23 = application data, version, length) and a 16-byte authentication tag. From now on nobody along the way can read the HTTP text. (Toy cipher here, for illustration.)' });
        } else R({ dev: 'A', n: 6, title: 'Presentation: encoding only', bytes: l6, regs: regions([{ len: app.length, color: C(7), label: 'HTTP message' }]), pdu: [[7, 'HTTP data', app.length]],
          msg: 'No encryption selected. The presentation concern here is only the <b>encoding</b>: characters become bytes using UTF-8. In plain HTTP, nothing is added at this layer. Tick “Encrypt (L6)” to see TLS.' });
        R({ dev: 'A', n: 5, title: 'Session: the connection', bytes: l6, regs: frames[frames.length - 1].regs, pdu: frames[frames.length - 1].pdu,
          msg: 'In the Internet stack there is <b>no separate session header</b>. The “session” is the TCP connection (identified by the two IPs and two ports) plus, for HTTPS, the TLS session. OSI imagined a layer for dialogue control and checkpoints; in practice applications do that themselves.' });
        // TCP segmentation
        const segs = []; for (let o = 0; o < l6.length; o += mss) segs.push(l6.slice(o, o + mss));
        const seq0 = 1000; const pay = segs[0];
        const tcp = tcpHeader(A.port, B.port, seq0, 5000, 0x18, 502, pay, A.ip, B.ip);
        const seg = [...tcp, ...pay];
        const upperRegs = tlsC.checked ? [{ len: Math.min(5, pay.length), color: C(6), label: 'TLS header' }, { len: Math.max(0, pay.length - 5), color: '#ff8fb1', label: 'ciphertext' }] : [{ len: pay.length, color: C(7), label: 'HTTP data' }];
        R({ dev: 'A', n: 4, title: 'Transport: TCP adds ports and sequence numbers', bytes: seg, regs: regions([{ len: 20, color: C(4), label: 'TCP header' }, ...upperRegs]), pdu: [[4, 'TCP', 20], [tlsC.checked ? 6 : 7, 'data', pay.length]],
          msg: (segs.length > 1 ? `The data (${l6.length} B) is larger than the MSS (${mss} B), so TCP cuts it into <b>${segs.length} segments</b> with sequence numbers ${segs.map((sg, i) => seq0 + i * mss).join(', ')}. We follow the first one. ` : '') +
            `TCP adds a 20-byte header: source port <b>${A.port}</b>, destination port <b>${B.port}</b> (which program on each machine), sequence number <b>${seq0}</b>, acknowledgment, flags PSH+ACK, window 502, and a <b>checksum 0x${NET.hex(tcp[16] << 8 | tcp[17], 4)}</b> computed over the header, the data and a pseudo-header with both IP addresses. This unit is a <b>segment</b>.` });
        const ip = ipHeader(A.ip, B.ip, 64, 0x1c46, 6, seg.length);
        const pkt = [...ip, ...seg];
        R({ dev: 'A', n: 3, title: 'Network: IPv4 adds addresses', bytes: pkt, regs: regions([{ len: 20, color: C(3), label: 'IPv4 header' }, { len: 20, color: C(4), label: 'TCP header' }, ...upperRegs]), pdu: [[3, 'IP', 20], [4, 'TCP', 20], [tlsC.checked ? 6 : 7, 'data', pay.length]],
          msg: `IP adds a 20-byte header: version 4, total length <b>${pkt.length}</b>, TTL <b>64</b>, protocol 6 (TCP), source <b>${A.ip}</b>, destination <b>${B.ip}</b> and a header checksum <b>0x${NET.hex(ip[10] << 8 | ip[11], 4)}</b>. The destination is not on the local network, so the next hop is the router. This unit is a <b>packet</b>.` });
        const fr = ethFrame(RL.mac, A.mac, pkt);
        const frRegs = (fr) => regions([{ len: 14, color: C(2), label: 'Ethernet header' }, { len: 20, color: C(3), label: 'IPv4 header' }, { len: 20, color: C(4), label: 'TCP header' }, ...upperRegs, { len: fr.pad, color: '#666', label: 'padding (minimum frame 64 B)' }, { len: 4, color: C(2), label: 'FCS (CRC-32)' }]);
        const frPdu = fr => [[2, 'Eth', 14], [3, 'IP', 20], [4, 'TCP', 20], [tlsC.checked ? 6 : 7, 'data', pay.length], ...(fr.pad ? [[0, 'pad', fr.pad]] : []), [2, 'FCS', 4]];
        R({ dev: 'A', n: 2, title: 'Data link: Ethernet frame', bytes: fr.bytes, regs: frRegs(fr), pdu: frPdu(fr),
          msg: `Ethernet adds a 14-byte header: destination MAC <b>${RL.mac}</b> (the router, found by ARP), source MAC <b>${A.mac}</b>, EtherType 0x0800 (IPv4). ${fr.pad ? `The frame is shorter than the 64-byte minimum, so ${fr.pad} bytes of padding are added. ` : ''}A 4-byte trailer holds the <b>CRC-32 = 0x${NET.hex(fr.crc, 8)}</b> of the whole frame, so the receiver can detect corrupted bits. This unit is a <b>frame</b>.` });
        const bits = [0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0x55, 0xD5, ...fr.bytes.slice(0, 8)].map(b => NET.bin(b).split('').reverse().join('')).join(' ');
        R({ dev: 'A', n: 1, title: 'Physical: bits on the wire', bytes: fr.bytes, regs: frRegs(fr), pdu: frPdu(fr), bits,
          msg: `The network card sends a <b>preamble</b> (7 bytes 10101010…) so the receiver can lock onto the clock, a <b>start-of-frame delimiter</b> 10101011, then the ${fr.bytes.length * 8} bits of the frame, each byte least-significant bit first. The bits become voltages on copper, light in a fibre or radio waves. Here: <b>${fr.bytes.length + 8} bytes = ${(fr.bytes.length + 8) * 8} bits</b>.` });
        // switch
        R({ dev: 'S', n: 1, from: ['A', 1], title: 'Switch: receives the bits', bytes: fr.bytes, regs: frRegs(fr), pdu: frPdu(fr), msg: 'The signal reaches the switch port. Its physical layer turns it back into bits and reassembles the frame.' });
        R({ dev: 'S', n: 2, title: 'Switch: reads only the frame header', bytes: fr.bytes, regs: frRegs(fr), pdu: frPdu(fr),
          msg: `The switch checks the CRC, then reads the <b>destination MAC ${RL.mac}</b>. Its MAC table says that address is on port 2, so it sends the frame out of that port only. It never looks at IP, TCP or the data, and it does <b>not change a single byte</b>.` });
        R({ dev: 'S', n: 1, title: 'Switch: sends it on', bytes: fr.bytes, regs: frRegs(fr), pdu: frPdu(fr), msg: 'Out of port 2, identical bits, towards the router.' });
        // router
        const ip2 = ipHeader(A.ip, B.ip, 63, 0x1c46, 6, seg.length);
        const fr2 = ethFrame(B.mac, RR.mac, [...ip2, ...seg]);
        R({ dev: 'R', n: 1, from: ['S', 1], title: 'Router: receives the bits', bytes: fr.bytes, regs: frRegs(fr), pdu: frPdu(fr), msg: 'The router\'s left interface receives the frame.' });
        R({ dev: 'R', n: 2, title: 'Router: checks and removes the frame', bytes: pkt, regs: regions([{ len: 20, color: C(3), label: 'IPv4 header' }, { len: 20, color: C(4), label: 'TCP header' }, ...upperRegs]), pdu: [[3, 'IP', 20], [4, 'TCP', 20], [tlsC.checked ? 6 : 7, 'data', pay.length]],
          msg: 'The destination MAC is the router\'s own, so it accepts the frame, verifies the CRC, and <b>throws away</b> the Ethernet header, padding and trailer: they were only for that one link.' });
        R({ dev: 'R', n: 3, title: 'Router: routing decision, TTL − 1', bytes: [...ip2, ...seg], regs: regions([{ len: 20, color: C(3), label: 'IPv4 header' }, { len: 20, color: C(4), label: 'TCP header' }, ...upperRegs]), pdu: [[3, 'IP', 20], [4, 'TCP', 20], [tlsC.checked ? 6 : 7, 'data', pay.length]], hl: [8, 10, 11],
          msg: `The router reads the <b>destination IP ${B.ip}</b>, finds the best route, decrements the <b>TTL 64 → 63</b> and therefore recomputes the header checksum: <b>0x${NET.hex(ip[10] << 8 | ip[11], 4)} → 0x${NET.hex(ip2[10] << 8 | ip2[11], 4)}</b> (highlighted bytes). Everything above layer 3 is untouched.` });
        R({ dev: 'R', n: 2, title: 'Router: builds a new frame', bytes: fr2.bytes, regs: frRegs(fr2), pdu: frPdu(fr2), hl: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
          msg: `A <b>brand-new Ethernet header</b> for the next link: source <b>${RR.mac}</b> (router\'s right interface), destination <b>${B.mac}</b> (the receiver). A new CRC is computed: <b>0x${NET.hex(fr2.crc, 8)}</b>.` });
        R({ dev: 'R', n: 1, title: 'Router: transmits', bytes: fr2.bytes, regs: frRegs(fr2), pdu: frPdu(fr2), msg: 'Out of the right interface as bits again.' });
        // receiver
        R({ dev: 'B', n: 1, from: ['R', 1], title: 'Receiver: bits in', bytes: fr2.bytes, regs: frRegs(fr2), pdu: frPdu(fr2), msg: 'The receiver\'s network card detects the preamble and reads the frame.' });
        R({ dev: 'B', n: 2, title: 'Receiver L2: check CRC, strip frame', bytes: [...ip2, ...seg], regs: regions([{ len: 20, color: C(3), label: 'IPv4 header' }, { len: 20, color: C(4), label: 'TCP header' }, ...upperRegs]), pdu: [[3, 'IP', 20], [4, 'TCP', 20], [tlsC.checked ? 6 : 7, 'data', pay.length]],
          msg: `Destination MAC matches. The card recomputes the CRC over the received frame and compares with the trailer: equal (0x${NET.hex(fr2.crc, 8)}), so no bit was damaged. EtherType 0x0800 says: give the payload to IPv4.` });
        R({ dev: 'B', n: 3, title: 'Receiver L3: check IP, strip header', bytes: seg, regs: regions([{ len: 20, color: C(4), label: 'TCP header' }, ...upperRegs]), pdu: [[4, 'TCP', 20], [tlsC.checked ? 6 : 7, 'data', pay.length]],
          msg: `Destination IP ${B.ip} is mine. Header checksum is valid. Protocol 6 says: give the payload to TCP.` });
        R({ dev: 'B', n: 4, title: 'Receiver L4: TCP delivers to the right socket', bytes: pay, regs: regions(upperRegs), pdu: [[tlsC.checked ? 6 : 7, 'data', pay.length]],
          msg: `TCP verifies the checksum, sees sequence number ${seq0} is the one it expected, puts the data in the receive buffer of the socket bound to <b>port ${B.port}</b>, and sends back an ACK ${seq0 + pay.length}.` + (segs.length > 1 ? ` It waits for the other ${segs.length - 1} segment(s) and reassembles the byte stream in order.` : '') });
        R({ dev: 'B', n: 5, title: 'Receiver L5: same connection', bytes: l6, regs: frames.find(f => f.n === 5).regs, pdu: frames.find(f => f.n === 5).pdu, msg: 'The bytes belong to the connection (192.168.1.23:50112 ↔ 203.0.113.10:80). The server program reads them with <code>recv()</code>.' });
        R({ dev: 'B', n: 6, title: tlsC.checked ? 'Receiver L6: decrypt' : 'Receiver L6: decode', bytes: app, regs: regions([{ len: app.length, color: C(7), label: 'HTTP message' }]), pdu: [[7, 'HTTP data', app.length]],
          msg: tlsC.checked ? 'TLS checks the authentication tag (nobody tampered with the data) and decrypts. The original bytes are back.' : 'The bytes are decoded as UTF-8 text.' });
        R({ dev: 'B', n: 7, title: 'Receiver L7: the server reads the request', bytes: app, regs: regions([{ len: app.length, color: C(7), label: 'HTTP message' }]), pdu: [[7, 'HTTP data', app.length]],
          msg: 'The web server parses the request line and headers and prepares a response, which will travel the same way in the other direction. Each layer only ever talked to <b>its peer layer</b> on the other machine, using the headers.' });
        P.load(frames, 0);
      }

      function render(f, i) {
        const D = NET.Diagram(1000, 360, { minWidth: 760 });
        Object.entries(DEV).forEach(([d, dv]) => {
          D.text(COLS[d] + BW / 2, 18, dv.name, { 'text-anchor': 'middle', 'font-size': 13, fill: '#cfd8ee', 'font-weight': 600 });
          dv.layers.forEach(n => { const Lc = NET.L(n); const on = f.dev === d && f.n === n; D.node({ id: d + n, x: COLS[d], y: rowY(n), w: BW, h: BH, label: 'L' + n + ' ' + Lc.name, fs: 12, align: 'left', fill: on ? Lc.color + '55' : Lc.color + '18', stroke: on ? '#fff' : Lc.color + '99', sw: on ? 2.5 : 1.2, help: Lc.name + ' layer of the ' + dv.name.toLowerCase() }); });
        });
        const y1 = rowY(1) + BH / 2;
        [['A', 'S'], ['S', 'R'], ['R', 'B']].forEach(([a, b]) => D.wire({ a: a + '1', b: b + '1', pts: [[COLS[a] + BW, y1], [COLS[b], y1]], color: '#5a6b94', label: 'cable' }));
        // token path
        const prev = frames[i - 1];
        let pts;
        if (!prev) pts = [posOf(f.dev, f.n), posOf(f.dev, f.n)];
        else if (prev.dev === f.dev) pts = [posOf(prev.dev, prev.n), posOf(f.dev, f.n)];
        else pts = [posOf(prev.dev, prev.n), [COLS[prev.dev] + BW, y1], [COLS[f.dev], y1], posOf(f.dev, f.n)];
        D.token(pts, { label: f.n === 1 ? 'bits' : (NET.L(f.n).pdu.split(' ')[0]), color: NET.L(f.n).color, dur: Math.min(800, P.speed * 0.7) });
        clear(dwrap).appendChild(D.svg);
        NET.msg(L.explain, f.title, f.msg);
        clear(info);
        const bar = h('div', { class: 'pbar' });
        f.pdu.forEach(([n, name, len]) => bar.appendChild(h('div', { class: 'pseg static', style: { '--c': n ? NET.L(n).color : '#777', flexGrow: Math.max(1, Math.log2(2 + len)) }, 'data-help': `${name}: ${len} bytes` + (n ? ` (layer ${n})` : '') }, h('b', null, n ? 'L' + n : ''), ` ${name} `, h('small', null, len + ' B'))));
        info.append(h('h5', { class: 'sub' }, `What layer ${f.n} hands down / up: ${f.bytes.length} bytes`), bar);
        const regs = f.regs.slice();
        if (f.hl) f.hl.forEach(b => regs.unshift({ from: b, to: b + 1, color: '#ffffff', label: 'changed by the router' }));
        info.append(NET.hexdump(f.bytes, regs));
        if (f.bits) info.append(h('div', { class: 'bits' }, h('b', null, 'First bits on the wire: '), f.bits, ' …'));
        const lg = h('div', { class: 'legend' }); const seen = new Set();
        f.regs.forEach(r => { if (seen.has(r.label)) return; seen.add(r.label); lg.appendChild(h('span', null, h('i', { style: { background: r.color } }), r.label)); });
        info.append(lg);
      }
      rebuild();
      return { destroy: () => P.destroy() };
    }
  });
})();
