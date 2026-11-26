/* transport.js — Layer 4: ports & sockets, TCP handshake & state machine, flow control, congestion control, UDP vs TCP */
(function () {
  'use strict';
  const { h, s, clear } = NET;

  // generic time-sequence diagram: msgs [{from:'C'|'S', t0, t1, label, color, lost, note}]
  function seqDiagram(msgs, o) {
    o = o || {};
    const W = 760, top = 46, dy = o.dy || 34, CX = 170, SX = 590; const T = Math.max(...msgs.map(m => m.t1), o.tmax || 0) + 1;
    const H = top + T * dy + 20;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram', style: { minWidth: '560px' } });
    svg.append(s('text', { x: CX, y: 18, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: '#e6ebf5' }, o.left || 'Client'), s('text', { x: SX, y: 18, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: '#e6ebf5' }, o.right || 'Server'),
      s('line', { x1: CX, x2: CX, y1: top - 14, y2: H - 8, stroke: '#3a4a6e', 'stroke-width': 3 }), s('line', { x1: SX, x2: SX, y1: top - 14, y2: H - 8, stroke: '#3a4a6e', 'stroke-width': 3 }));
    (o.states || []).forEach(st => svg.appendChild(s('text', { x: st.side === 'C' ? CX - 12 : SX + 12, y: top + st.t * dy + 4, 'text-anchor': st.side === 'C' ? 'end' : 'start', 'font-size': 10.5, fill: '#8ecae6', class: 'mono' }, st.label)));
    msgs.forEach((m, i) => {
      const x0 = m.from === 'C' ? CX : SX, x1 = m.from === 'C' ? SX : CX, y0 = top + m.t0 * dy, y1 = top + m.t1 * dy;
      const cur = o.cur === i, past = o.cur == null || i <= o.cur; if (!past) return;
      let xe = x1, ye = y1; if (m.lost) { xe = x0 + (x1 - x0) * 0.55; ye = y0 + (y1 - y0) * 0.55; }
      svg.appendChild(s('line', { x1: x0, y1: y0, x2: xe, y2: ye, stroke: m.color || '#4f8cff', 'stroke-width': cur ? 3 : 2, 'stroke-dasharray': m.lost ? '5 4' : null }));
      if (m.lost) svg.appendChild(s('text', { x: xe, y: ye + 5, 'text-anchor': 'middle', 'font-size': 15, fill: '#ff5d5d', 'font-weight': 700 }, '✕'));
      else { const a = Math.atan2(y1 - y0, x1 - x0); svg.appendChild(s('path', { d: `M${xe} ${ye} L${xe - 9 * Math.cos(a - 0.4)} ${ye - 9 * Math.sin(a - 0.4)} L${xe - 9 * Math.cos(a + 0.4)} ${ye - 9 * Math.sin(a + 0.4)} Z`, fill: m.color || '#4f8cff' })); }
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      const tw = m.label.length * 6.2 + 12;
      svg.append(s('rect', { x: mx - tw / 2, y: my - 19, width: tw, height: 16, rx: 4, fill: cur ? '#5c4a12' : '#0c111c' }), s('text', { x: mx, y: my - 7, 'text-anchor': 'middle', 'font-size': 10.5, fill: cur ? '#ffe08a' : (m.color || '#cfd8ee'), class: 'mono' }, m.label));
    });
    return svg;
  }
  NET.seqDiagram = seqDiagram;

  // ---------- 1. Ports & sockets / demultiplexing ----------
  NET.register({
    id: 'ports', cat: 'l4', icon: '🚪', title: 'Ports, sockets & demultiplexing',
    desc: 'One IP address, many programs. See how the 4-tuple (and protocol) delivers each arriving segment to the right socket, and why a server has one listening socket but many connections.',
    tags: 'port socket demultiplexing multiplexing 4-tuple 5-tuple listen accept ephemeral well-known bind',
    theory: '<p>IP delivers packets to a <b>host</b>. Transport protocols deliver data to a <b>process</b>. They use 16-bit <b>port numbers</b>: well-known ports (0–1023: 22 SSH, 53 DNS, 80 HTTP, 443 HTTPS) for servers, and random <b>ephemeral</b> ports (typically 32768–60999 on Linux) for clients.</p><p><b>UDP</b> demultiplexes on (destination IP, destination port) only: one socket receives from everybody.</p><p><b>TCP</b> identifies a connection by the <b>4-tuple</b> (source IP, source port, destination IP, destination port). A web server has one <i>listening</i> socket on port 443; each <code>accept()</code> creates a new connected socket for one 4-tuple. That is how thousands of clients share port 443.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const SOCK = [{ id: 'lis', proto: 'TCP', local: '*:443', remote: '*:*', state: 'LISTEN', proc: 'nginx (listening)' }, { id: 'c1', proto: 'TCP', local: '203.0.113.10:443', remote: '198.51.100.77:40002', state: 'ESTABLISHED', proc: 'nginx worker' }, { id: 'c2', proto: 'TCP', local: '203.0.113.10:443', remote: '192.0.2.200:51234', state: 'ESTABLISHED', proc: 'nginx worker' }, { id: 'ssh', proto: 'TCP', local: '203.0.113.10:22', remote: '192.0.2.5:60001', state: 'ESTABLISHED', proc: 'sshd' }, { id: 'dns', proto: 'UDP', local: '*:53', remote: '—', state: '—', proc: 'DNS server' }];
      const PK = [['TCP', '198.51.100.77', 40002, 443, 'ACK, data', 'c1', 'Matches the full 4-tuple of an established connection: delivered to that worker’s socket.'], ['TCP', '192.0.2.200', 51234, 443, 'ACK, data', 'c2', 'Same destination port 443, but a different source: a different connection socket. Port alone does not decide.'], ['TCP', '192.0.2.77', 33333, 443, 'SYN', 'lis', 'No established connection has this 4-tuple. It is a SYN to port 443, so it goes to the <b>listening</b> socket, which will create a new connection socket when the handshake completes.'], ['UDP', '192.0.2.9', 5353, 53, 'DNS query', 'dns', 'UDP only looks at the destination port: every query to port 53, from anyone, lands in the same socket.'], ['TCP', '192.0.2.5', 60001, 22, 'ACK, data', 'ssh', 'Destination port 22 and this exact 4-tuple: the SSH session.'], ['TCP', '192.0.2.8', 4444, 8080, 'SYN', null, 'Nothing listens on port 8080. The kernel answers with a TCP <b>RST</b> (for UDP it would send ICMP Port Unreachable).']];
      let k = 0;
      const g = h('div', { class: 'group' });
      PK.forEach((p, i) => g.appendChild(NET.btn(`${p[0]} ${p[1]}:${p[2]} → :${p[3]}`, 'Deliver this incoming segment and see which socket gets it.', () => { k = i; draw(); })));
      L.controls.append(g);
      const wrap = h('div', { class: 'dwrap' }), tb = h('div');
      L.stage.append(wrap, tb);
      function draw() {
        const p = PK[k];
        const D = NET.Diagram(760, 330, { minWidth: 640 });
        D.node({ id: 'nic', x: 20, y: 140, w: 120, h: 56, label: 'Network card', sub: '203.0.113.10' });
        D.node({ id: 'ip', x: 190, y: 140, w: 110, h: 56, label: 'IP layer', sub: 'proto 6 or 17' });
        D.node({ id: 'tcp', x: 350, y: 70, w: 110, h: 56, label: 'TCP', sub: '4-tuple lookup', fill: p[0] === 'TCP' ? '#3a3216' : null });
        D.node({ id: 'udp', x: 350, y: 220, w: 110, h: 56, label: 'UDP', sub: 'port lookup', fill: p[0] === 'UDP' ? '#3a3216' : null });
        SOCK.forEach((sk, i) => D.node({ id: sk.id, x: 540, y: 14 + i * 62, w: 210, h: 50, label: sk.proc, sub: sk.proto + ' ' + sk.local + (sk.remote !== '—' && sk.remote !== '*:*' ? ' ↔ ' + sk.remote.split(':')[1] : ''), subfs: 9.5, subMono: true, fill: sk.id === p[5] ? '#1f5c45' : null }));
        D.wire({ id: 'a', a: 'nic', b: 'ip', pts: [[140, 168], [190, 168]] });
        D.wire({ id: 'b', a: 'ip', b: 'tcp', pts: [[300, 158], [325, 158], [325, 98], [350, 98]] });
        D.wire({ id: 'c', a: 'ip', b: 'udp', pts: [[300, 178], [325, 178], [325, 248], [350, 248]] });
        SOCK.forEach((sk, i) => { const y = 39 + i * 62; const src = sk.proto === 'TCP' ? 'tcp' : 'udp'; const sy = sk.proto === 'TCP' ? [76, 88, 100, 112][i] : 248; const bx = sk.proto === 'TCP' ? [500, 520, 505, 490][i] : 500; D.wire({ id: 's' + sk.id, a: src, b: sk.id, pts: [[460, sy], [bx, sy], [bx, y], [540, y]], color: sk.id === p[5] ? '#38c793' : '#4a5a80' }); });
        const path = [[80, 140], [80, 120], [245, 120], [245, 140]];
        D.highlight(['nic', 'ip', p[0] === 'TCP' ? 'tcp' : 'udp'].concat(p[5] ? [p[5]] : []));
        D.litWire(['a', p[0] === 'TCP' ? 'b' : 'c'].concat(p[5] ? ['s' + p[5]] : []));
        clear(wrap).appendChild(D.svg);
        clear(tb).append(h('div', { class: 'kv' }, h('span', null, 'Arriving'), h('b', { class: 'mono' }, `${p[0]} ${p[1]}:${p[2]} → 203.0.113.10:${p[3]}  [${p[4]}]`)), h('h5', { class: 'sub' }, 'Socket table (like ss -tuna)'), NET.table(['Proto', 'Local', 'Remote', 'State', 'Process'], SOCK.map(x => [x.proto, x.local, x.remote, x.state, x.proc]), ri => SOCK[ri].id === p[5] ? 'hi' : ''));
        NET.msg(L.explain, p[5] ? 'Delivered to: ' + SOCK.find(x => x.id === p[5]).proc : 'No socket → RST', p[6]);
      }
      draw();
    }
  });

  // ---------- 2. TCP connection lifecycle ----------
  NET.register({
    id: 'tcp-conn', cat: 'l4', icon: '🤝', title: 'TCP connection: handshake, data, teardown',
    desc: 'The three-way handshake, data with sequence and acknowledgment numbers, and the four-segment close, with both sides’ states from the TCP state machine at every step.',
    tags: 'tcp three-way handshake syn syn-ack ack fin time_wait state machine sequence number isn close_wait established',
    theory: '<p>TCP turns IP\'s unreliable packets into a reliable, ordered <b>byte stream</b>. Every byte has a <b>sequence number</b>. The <b>acknowledgment number</b> is the next byte expected (cumulative).</p><p><b>Opening</b>: SYN (seq = x), SYN-ACK (seq = y, ack = x+1), ACK (ack = y+1). Random initial sequence numbers protect against old duplicate segments and spoofing. SYN and FIN each consume one sequence number.</p><p><b>Closing</b> is done per direction: each side sends FIN when it has nothing more to say, and the other acknowledges. The side that closes first waits in <b>TIME_WAIT</b> for 2×MSL (maximum segment lifetime), so a lost final ACK can be resent and old segments die out before the same 4-tuple is reused.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const g1 = h('div', { class: 'group' }); L.controls.append(g1);
      const P = NET.Player(g1, { render }); P.setSpeed(1200);
      const wrap = h('div', { class: 'dwrap' }), tb = h('div', { class: 'row2' });
      L.stage.append(wrap, tb);
      const x = 1000, y = 5000;
      const M = [
        { from: 'C', t0: 1, t1: 2, label: `SYN seq=${x}`, color: '#ffc145', cs: 'SYN_SENT', ss: 'LISTEN', msg: `The client\'s <code>connect()</code> sends a <b>SYN</b> with its initial sequence number ${x} and options (MSS, window scale, SACK). Client state: SYN_SENT. The server has been in LISTEN since <code>listen()</code>.` },
        { from: 'S', t0: 2, t1: 3, label: `SYN,ACK seq=${y} ack=${x + 1}`, color: '#ffc145', cs: 'SYN_SENT', ss: 'SYN_RCVD', msg: `The server replies <b>SYN-ACK</b>: its own ISN ${y}, and ack = ${x + 1} (“I got your SYN, which counts as one byte”). Server state: SYN_RCVD. It keeps this half-open connection in its SYN queue.` },
        { from: 'C', t0: 3, t1: 4, label: `ACK seq=${x + 1} ack=${y + 1}`, color: '#ffc145', cs: 'ESTABLISHED', ss: 'ESTABLISHED', msg: `The client acknowledges the server\'s SYN. Both sides are <b>ESTABLISHED</b>; the server\'s <code>accept()</code> returns. Cost: 1.5 round trips, but the client may already send data with this ACK.` },
        { from: 'C', t0: 4.3, t1: 5.3, label: `seq=${x + 1} len=100`, color: '#4f8cff', cs: 'ESTABLISHED', ss: 'ESTABLISHED', msg: `The client sends <b>100 bytes</b> (bytes ${x + 1}–${x + 100}), for example an HTTP request.` },
        { from: 'S', t0: 5.3, t1: 6.3, label: `seq=${y + 1} ack=${x + 101} len=300`, color: '#4f8cff', cs: 'ESTABLISHED', ss: 'ESTABLISHED', msg: `The server answers with <b>300 bytes</b> and acknowledges the request in the same segment (<b>piggybacking</b>): ack = ${x + 101}, the next byte it expects.` },
        { from: 'C', t0: 6.3, t1: 7.3, label: `ACK ack=${y + 301}`, color: '#38c793', cs: 'ESTABLISHED', ss: 'ESTABLISHED', msg: `The client acknowledges all 300 bytes: ack = ${y + 301}. (Real stacks often delay ACKs up to ~40 ms hoping to piggyback them.)` },
        { from: 'C', t0: 7.6, t1: 8.6, label: `FIN seq=${x + 101}`, color: '#ff5d8f', cs: 'FIN_WAIT_1', ss: 'ESTABLISHED', msg: `The client calls <code>close()</code>: it sends <b>FIN</b>, meaning “I will send no more data”. State FIN_WAIT_1. It can still receive.` },
        { from: 'S', t0: 8.6, t1: 9.6, label: `ACK ack=${x + 102}`, color: '#38c793', cs: 'FIN_WAIT_2', ss: 'CLOSE_WAIT', msg: `The server acknowledges the FIN (which consumed one sequence number: ack = ${x + 102}). Server: CLOSE_WAIT, its application gets end-of-file from <code>read()</code>. Client: FIN_WAIT_2. The connection is now <b>half-closed</b>.` },
        { from: 'S', t0: 9.8, t1: 10.8, label: `FIN seq=${y + 301}`, color: '#ff5d8f', cs: 'TIME_WAIT', ss: 'LAST_ACK', msg: 'When the server application is done it closes too: <b>FIN</b>. Server: LAST_ACK.' },
        { from: 'C', t0: 10.8, t1: 11.8, label: `ACK ack=${y + 302}`, color: '#38c793', cs: 'TIME_WAIT', ss: 'CLOSED', msg: 'The client acknowledges and enters <b>TIME_WAIT</b> for 2×MSL (60 s on Linux). If this ACK is lost, the server resends its FIN and the client can still answer. The server, having received the ACK, is CLOSED.' }
      ];
      const frames = [{ cur: -1, cs: 'CLOSED', ss: 'LISTEN', msg: 'The server has called <code>socket()</code>, <code>bind(443)</code>, <code>listen()</code>. The client is about to call <code>connect()</code>. Press <b>Step</b>.' }].concat(M.map((m, i) => Object.assign({ cur: i }, m)), [{ cur: M.length - 1, cs: 'CLOSED', ss: 'CLOSED', msg: 'After 2×MSL the client\'s TIME_WAIT expires: both ends are CLOSED and the 4-tuple can be reused.' }]);
      const STATES = ['CLOSED', 'LISTEN', 'SYN_SENT', 'SYN_RCVD', 'ESTABLISHED', 'FIN_WAIT_1', 'FIN_WAIT_2', 'CLOSE_WAIT', 'LAST_ACK', 'TIME_WAIT'];
      function render(f) {
        const states = []; frames.slice(1, frames.indexOf(f) + 1).forEach(fr => { if (fr.t1) { states.push({ side: 'C', t: fr.from === 'C' ? fr.t0 : fr.t1, label: fr.cs }); states.push({ side: 'S', t: fr.from === 'S' ? fr.t0 : fr.t1, label: fr.ss }); } });
        const ded = [{ side: 'C', t: 0.3, label: 'CLOSED' }, { side: 'S', t: 0.3, label: 'LISTEN' }]; states.forEach(st => { const last = ded.filter(d => d.side === st.side).pop(); if (!last || last.label !== st.label) ded.push(st); });
        clear(wrap).appendChild(seqDiagram(M, { cur: f.cur < 0 ? -1 : f.cur, states: ded, tmax: 12 }));
        const sm = (cur) => h('div', { class: 'smach' }, STATES.map(x => h('span', { class: 'smst' + (x === cur ? ' on' : '') }, x)));
        clear(tb).append(h('div', null, h('h5', { class: 'sub' }, 'Client state'), sm(f.cs)), h('div', null, h('h5', { class: 'sub' }, 'Server state'), sm(f.ss)));
        NET.msg(L.explain, f.label || 'Before the connection', f.msg);
      }
      P.load(frames, 0);
      return { destroy: () => P.destroy() };
    }
  });

  // ---------- 3. Flow control ----------
  NET.register({
    id: 'flow', cat: 'l4', icon: '🚰', title: 'TCP flow control: the receive window',
    desc: 'A fast sender and a slow application. Watch the receiver’s buffer fill, the advertised window shrink to zero, window probes, and the window reopening.',
    tags: 'flow control receive window rwnd advertised window zero window probe buffer sliding window',
    theory: '<p><b>Flow control</b> protects the <i>receiver</i>: TCP must not send more than the receiving application has room for. Every segment the receiver sends advertises a <b>window</b> = free space in its receive buffer.</p><p>The sender keeps (bytes sent but not acknowledged) ≤ advertised window. If the application reads slowly, the buffer fills and the window drops to <b>zero</b>: the sender stops. It then sends small <b>window probes</b> periodically, so it learns when space frees up even if a window update is lost.</p><p>Congestion control (next simulation) protects the <i>network</i> instead. The sender respects both: it sends at most min(rwnd, cwnd).</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let BUF = 8, readRate = 1, sendRate = 3;
      const bS = NET.slider('Receive buffer', 4, 16, 1, BUF, 'Size of the receiver’s buffer, in segments.', v => { BUF = v; rebuild(); }, ' seg');
      const rS = NET.slider('App reads per tick', 0, 4, 1, readRate, 'How many segments the receiving application takes out of the buffer each tick. 0 = the app is stuck.', v => { readRate = v; rebuild(); });
      const sS = NET.slider('Sender wants per tick', 1, 6, 1, sendRate, 'How fast the sender would like to push data.', v => { sendRate = v; rebuild(); });
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1, h('div', { class: 'group' }, bS, rS, sS));
      const P = NET.Player(g1, { render }); P.setSpeed(700);
      const wrap = h('div'), ch = h('div');
      L.stage.append(wrap, ch);
      let frames = [];
      function rebuild() {
        frames = []; let buf = 0, inflight = [], win = BUF, sent = 0, read = 0, probeT = 0; const RTT = 2;
        for (let t = 0; t < 30; t++) {
          const ev = [];
          // arrivals
          inflight.filter(p => p.t === t).forEach(p => { if (p.probe) { ev.push(`Window probe arrives; receiver answers with window ${BUF - buf}.`); } else if (buf < BUF) { buf++; } });
          inflight = inflight.filter(p => p.t > t);
          // app reads (stalled app until t=12 if readRate==0? keep simple: read slows at t 6..14)
          const rr = (t >= 6 && t < 14) ? 0 : readRate; const take = Math.min(rr, buf); buf -= take; read += take;
          if (t === 6 && readRate > 0) ev.push('The receiving application gets busy and <b>stops reading</b> for a while (ticks 6–13).');
          if (t === 14 && readRate > 0) ev.push('The application starts reading again: buffer space frees up.');
          // ack with window reaches sender after RTT/2: approximate as lagged value
          const advert = BUF - buf; const lagged = frames.length >= 1 ? frames[frames.length - 1].advert : BUF;
          win = lagged; const unacked = inflight.filter(p => !p.probe).length;
          let n = Math.max(0, Math.min(sendRate, win - unacked));
          if (win === 0) { probeT++; if (probeT % 3 === 0) { inflight.push({ t: t + 1, probe: true }); ev.push('Window is 0: the sender sends a 1-byte <b>window probe</b>.'); } } else probeT = 0;
          for (let k = 0; k < n; k++) inflight.push({ t: t + 1 }); sent += n;
          if (n === 0 && win === 0 && !ev.length) ev.push('Advertised window is <b>0</b>: the sender must wait.');
          else if (n < sendRate && win > 0) ev.push(`Sender would send ${sendRate} but only ${n} fit in the window (${win} advertised, ${unacked} in flight).`);
          frames.push({ t, buf, advert, win, n, sent, read, ev, inflight: inflight.length });
        }
        P.load(frames, 0);
      }
      function render(f, i) {
        const W = 760, svg = s('svg', { viewBox: `0 0 ${W} 170`, class: 'diagram' });
        svg.append(s('rect', { x: 20, y: 40, width: 130, height: 80, rx: 10, fill: '#1b2438', stroke: '#3a4a6e' }), s('text', { x: 85, y: 70, 'text-anchor': 'middle', 'font-size': 13, fill: '#e6ebf5', 'font-weight': 600 }, 'Sender'), s('text', { x: 85, y: 92, 'text-anchor': 'middle', 'font-size': 11, fill: '#93a0bd' }, `window = ${f.win}`), s('text', { x: 85, y: 108, 'text-anchor': 'middle', 'font-size': 11, fill: '#93a0bd' }, `sends ${f.n} now`));
        svg.append(s('line', { x1: 150, x2: 430, y1: 80, y2: 80, stroke: '#5a6b94', 'stroke-width': 2.5 }));
        for (let k = 0; k < f.inflight; k++) svg.appendChild(s('rect', { x: 170 + k * 26, y: 70, width: 20, height: 20, rx: 3, fill: '#4f8cff' }));
        svg.append(s('text', { x: 290, y: 60, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#8ea0c6' }, 'segments in flight'), s('text', { x: 290, y: 112, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#38c793' }, `← ACK, window = ${f.advert}`));
        const bx = 440, bw = 200; svg.append(s('rect', { x: bx, y: 30, width: bw, height: 100, rx: 10, fill: '#1b2438', stroke: '#3a4a6e' }), s('text', { x: bx + bw / 2, y: 24, 'text-anchor': 'middle', 'font-size': 12, fill: '#e6ebf5', 'font-weight': 600 }, 'Receiver buffer'));
        const cw = (bw - 20) / BUF; for (let k = 0; k < BUF; k++) svg.appendChild(s('rect', { x: bx + 10 + k * cw, y: 60, width: cw - 3, height: 40, rx: 3, fill: k < f.buf ? '#ff9f43' : '#26324d' }));
        svg.append(s('text', { x: bx + bw / 2, y: 120, 'text-anchor': 'middle', 'font-size': 11, fill: '#93a0bd' }, `${f.buf} used / ${BUF - f.buf} free`));
        svg.append(s('line', { x1: bx + bw, x2: 690, y1: 80, y2: 80, stroke: '#5a6b94', 'stroke-width': 2.5 }), s('rect', { x: 690, y: 55, width: 60, height: 50, rx: 8, fill: '#1b2438', stroke: '#3a4a6e' }), s('text', { x: 720, y: 85, 'text-anchor': 'middle', 'font-size': 11, fill: '#e6ebf5' }, 'App'), s('text', { x: 720, y: 125, 'text-anchor': 'middle', 'font-size': 10, fill: '#93a0bd' }, 'read ' + f.read));
        clear(wrap).append(svg);
        const upto = frames.slice(0, i + 1);
        clear(ch).append(NET.chart({ W: 760, H: 200, x: [0, 29], y: [0, Math.max(BUF, 6) + 1], xlabel: 'tick', ylabel: 'segments', series: [{ pts: upto.map(x => [x.t, x.advert]), color: '#38c793', step: true, label: 'advertised window' }, { pts: upto.map(x => [x.t, x.buf]), color: '#ff9f43', step: true, label: 'buffer used' }, { pts: upto.map(x => [x.t, x.n]), color: '#4f8cff', step: true, label: 'sent this tick' }] }));
        NET.msg(L.explain, 'Tick ' + f.t, (f.ev.join(' ') || `The sender keeps at most ${f.win} unacknowledged segments, the window the receiver last advertised.`));
      }
      rebuild();
      return { destroy: () => P.destroy() };
    }
  });

  // ---------- 4. Congestion control ----------
  NET.register({
    id: 'cwnd', cat: 'l4', icon: '🚦', title: 'TCP congestion control: slow start, AIMD, Reno, CUBIC',
    desc: 'Plot the congestion window round trip by round trip. Trigger losses as timeouts or triple duplicate ACKs and compare Tahoe, Reno and CUBIC sawtooths.',
    tags: 'congestion control cwnd ssthresh slow start congestion avoidance aimd fast retransmit fast recovery tahoe reno cubic bbr duplicate ack sawtooth',
    theory: '<p>If every sender pushed as fast as possible, router queues would overflow and the network would collapse (it did, in 1986). TCP keeps a <b>congestion window (cwnd)</b>: how much it may have in flight, based on what the network seems to handle. A <b>loss</b> is taken as the congestion signal.</p><p><b>Slow start</b>: cwnd starts small (here 1 MSS; modern stacks start at 10) and <b>doubles every RTT</b> (+1 per ACK) until it reaches <b>ssthresh</b>. <b>Congestion avoidance</b>: then +1 MSS per RTT (additive increase).</p><p>On a <b>timeout</b>: ssthresh = cwnd/2, cwnd = 1, back to slow start. On <b>3 duplicate ACKs</b> (a segment is missing but later ones arrive, so the network still works): <b>Tahoe</b> does the same as for a timeout; <b>Reno</b> does fast retransmit and fast recovery: cwnd = ssthresh = cwnd/2 (multiplicative decrease). The result is the <b>AIMD sawtooth</b>, which converges to fair sharing.</p><p><b>CUBIC</b> (Linux default) grows as a cubic function of the time since the last loss: fast far from the previous maximum, cautious near it. W(t) = C(t−K)³ + W<sub>max</sub>, with β = 0.7.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let algo = 'reno', pipe = 40; let losses = [[14, 'dup'], [30, 'timeout'], [44, 'dup']];
      const aS = NET.select([['tahoe', 'TCP Tahoe'], ['reno', 'TCP Reno'], ['cubic', 'CUBIC']], algo, () => { algo = aS.value; draw(); });
      const capS = NET.slider('Network capacity', 10, 80, 1, pipe, 'Bandwidth × delay + router buffer, in segments. A loss happens automatically when cwnd goes above it.', v => { pipe = v; draw(); }, ' seg');
      const autoC = h('input', { type: 'checkbox' }); autoC.checked = true; autoC.addEventListener('change', draw);
      L.controls.append(h('div', { class: 'group' }, NET.field('Algorithm', aS, 'Which congestion-control algorithm the sender runs.'), capS, h('label', { class: 'field', 'data-help': 'Drop a packet automatically whenever cwnd exceeds the network capacity (a full router queue).' }, autoC, 'Loss when cwnd > capacity')),
        h('div', { class: 'group' }, h('span', { class: 'muted' }, 'Click the chart to add or remove a loss at that round.'), NET.btn('Clear manual losses', 'Remove the losses you placed by hand.', () => { losses = []; draw(); }), NET.btn('Loss type: dup ACKs', 'Toggle whether clicks add triple-duplicate-ACK losses or timeouts.', function () { this.dataset.t = this.dataset.t === 'timeout' ? 'dup' : 'timeout'; this.textContent = 'Loss type: ' + (this.dataset.t === 'timeout' ? 'timeout' : 'dup ACKs'); })));
      const wrap = h('div'), tb = h('div');
      L.stage.append(wrap, tb);
      const N = 60;
      function simulate() {
        let cw = 1, ss = 64, wmax = 0, tLoss = 0, K = 0; const out = []; const ev = [];
        for (let r = 0; r < N; r++) {
          const manual = losses.find(l => l[0] === r); let loss = manual ? manual[1] : null;
          if (!loss && autoC.checked && cw > pipe) loss = 'dup';
          out.push({ r, cw, ss: Math.min(ss, 200), loss, phase: algo === 'cubic' ? (r === 0 || cw < ss ? 'slow start' : 'cubic') : cw < ss ? 'slow start' : 'congestion avoidance' });
          if (loss) {
            ev.push([r, loss, cw]);
            if (loss === 'timeout' || algo === 'tahoe') { ss = Math.max(2, cw / 2); wmax = cw; cw = 1; tLoss = r; K = Math.cbrt(wmax * 0.3 / 0.4) / 0.2; }
            else if (algo === 'reno') { ss = Math.max(2, cw / 2); cw = ss; }
            else { wmax = cw; ss = Math.max(2, cw * 0.7); cw = ss; tLoss = r; K = Math.cbrt(wmax * 0.3 / 0.4) / 0.2; }
            continue;
          }
          if (cw < ss) cw = Math.min(cw * 2, Math.max(ss, cw + 1)); else if (algo === 'cubic' && wmax) { const t = (r + 1 - tLoss) * 0.2; cw = Math.max(cw + 0.5, 0.4 * Math.pow(t - K * 0.2, 3) + wmax); } else cw = cw + 1;
          cw = Math.round(cw * 10) / 10;
        }
        return { out, ev };
      }
      function draw() {
        const { out, ev } = simulate();
        const ymax = Math.max(pipe + 10, ...out.map(o => o.cw)) + 5;
        const svg = NET.chart({ W: 760, H: 300, x: [0, N], y: [0, ymax], xlabel: 'round-trip times', ylabel: 'cwnd (segments)', series: [{ pts: out.map(o => [o.r, o.cw]), color: '#ffc145', width: 2.5, dots: true, r: 2, label: 'cwnd' }, { pts: out.map(o => [o.r, o.ss]), color: '#c77dff', step: true, dash: '5 4', label: 'ssthresh' }], hlines: [{ y: pipe, color: '#ff5d5d', label: 'network capacity' }],
          vlines: ev.map(([r, t], k) => ({ x: r, color: t === 'timeout' ? '#ff5d5d' : '#ff9f43', label: t === 'timeout' ? 'timeout' : '3 dup ACK', dy: (k % 2) * 12 })) });
        svg.classList.add('clickable'); svg.setAttribute('data-help', 'Click to add or remove a loss at that round.');
        svg.addEventListener('click', e => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const p = pt.matrixTransform(svg.getScreenCTM().inverse()); const r = Math.round((p.x - 48) / (760 - 62) * N); if (r < 1 || r >= N) return; const k = losses.findIndex(l => l[0] === r); if (k >= 0) losses.splice(k, 1); else losses.push([r, document.querySelector('[data-t]') && document.querySelector('[data-t]').dataset.t === 'timeout' ? 'timeout' : 'dup']); draw(); });
        const sent = out.reduce((a, o) => a + Math.min(o.cw, pipe), 0);
        clear(wrap).append(svg);
        clear(tb).append(NET.table(['Algorithm', 'Losses', 'Average cwnd', 'Use of capacity'], [[aS.selectedOptions[0].text, ev.length, (out.reduce((a, o) => a + o.cw, 0) / N).toFixed(1), Math.round(sent / (pipe * N) * 100) + '%']]),
          h('h5', { class: 'sub' }, 'Loss events'), ev.length ? NET.table(['Round', 'Signal', 'cwnd before', 'Reaction'], ev.map(([r, t, c]) => [r, t === 'timeout' ? 'timeout' : '3 duplicate ACKs', c, t === 'timeout' || algo === 'tahoe' ? `ssthresh = ${(c / 2).toFixed(1)}, cwnd = 1, slow start` : algo === 'reno' ? `fast retransmit; cwnd = ssthresh = ${(c / 2).toFixed(1)}` : `cwnd = 0.7 × ${c} = ${(c * 0.7).toFixed(1)}, remember Wmax = ${c}`])) : h('p', { class: 'muted' }, 'none'));
        NET.msg(L.explain, aS.selectedOptions[0].text, algo === 'tahoe' ? 'Tahoe treats every loss like a timeout: cwnd collapses to 1 and slow start runs again up to half the old window. Simple, but it wastes a lot of capacity.' : algo === 'reno' ? 'Reno separates the two signals. Three duplicate ACKs mean only one segment was lost, so it halves cwnd and continues in congestion avoidance (+1 per RTT): the classic <b>AIMD sawtooth</b>. A timeout still means slow start from 1.' : 'CUBIC reduces to 70% on loss, then grows quickly, flattens out near the previous maximum Wmax (the plateau), and probes beyond it. Growth depends on time, not on RTT, which is fairer to long-distance connections and fills fast networks faster than Reno.');
      }
      draw();
    }
  });

  // ---------- 5. TCP vs UDP ----------
  NET.register({
    id: 'tcpudp', cat: 'l4', icon: '⚖️', title: 'TCP vs UDP on a lossy link',
    desc: 'Send the same 12 messages with UDP and with TCP over a link that drops packets. See what arrives, in which order, and how long it takes: why video calls use UDP and web pages use TCP.',
    tags: 'tcp udp reliability ordering head-of-line blocking latency datagram stream real-time quic',
    theory: '<p><b>UDP</b> adds only ports, a length and a checksum to IP (8-byte header). No connection, no retransmission, no ordering, no congestion control. Each <code>sendto()</code> is one datagram that arrives once, or not at all.</p><p><b>TCP</b> gives a reliable ordered byte stream, at the cost of a handshake, retransmission delays and <b>head-of-line blocking</b>: if segment 3 is lost, segments 4, 5, 6 wait in the buffer until 3 is retransmitted, even though they arrived.</p><p>Real-time voice and video prefer UDP: a late packet is useless, better skip it. DNS uses UDP because one question and one answer fit in one packet. <b>QUIC</b> (HTTP/3) builds reliable streams on top of UDP, so a loss only blocks the stream it belongs to.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let loss = 20, seed = 5;
      const lS = NET.slider('Loss rate', 0, 50, 5, loss, 'Probability that each packet is dropped on the link.', v => { loss = v; draw(); }, ' %');
      L.controls.append(h('div', { class: 'group' }, lS, NET.btn('New random losses', 'Choose a different set of dropped packets.', () => { seed++; draw(); })));
      const out = h('div'); L.stage.append(out);
      function draw() {
        const r = NET.rand(seed * 101), n = 12, RTT = 4, RTO = 8;
        const drops = []; for (let i = 0; i < 40; i++) drops.push(r() * 100 < loss);
        // UDP: send at t=i, arrival t=i+2 unless dropped
        const udp = []; for (let i = 0; i < n; i++) udp.push({ i, arr: drops[i] ? null : i + RTT / 2 });
        // TCP: handshake 1 RTT, then send i at t=RTT+i, retransmit after RTO each loss; delivered in order
        let k = n; const tcp = []; for (let i = 0; i < n; i++) { let t = RTT + i, tries = 0; if (drops[i]) { do { t += RTO; tries++; } while (drops[k++ % 40] && tries < 4); } tcp.push({ i, arr: t + RTT / 2, retx: tries }); }
        let lastDel = 0; tcp.forEach(p => { p.del = Math.max(p.arr, lastDel); lastDel = p.del; });
        const T = Math.max(...tcp.map(p => p.del)) + 2;
        const W = 760, X = t => 120 + t / T * 620;
        const svg = s('svg', { viewBox: `0 0 ${W} 190`, class: 'diagram' });
        svg.append(s('text', { x: 10, y: 50, 'font-size': 12, 'font-weight': 700, fill: '#ffc145' }, 'UDP'), s('text', { x: 10, y: 64, 'font-size': 10, fill: '#93a0bd' }, 'arrival time'), s('text', { x: 10, y: 130, 'font-size': 12, 'font-weight': 700, fill: '#4f8cff' }, 'TCP'), s('text', { x: 10, y: 144, 'font-size': 10, fill: '#93a0bd' }, 'delivered to app'));
        for (let t = 0; t <= T; t += 5) svg.append(s('line', { x1: X(t), x2: X(t), y1: 20, y2: 170, stroke: '#1f2a42' }), s('text', { x: X(t), y: 184, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#56607a' }, t));
        udp.forEach(p => { if (p.arr == null) svg.append(s('text', { x: X(p.i + 2), y: 30 + (p.i % 3) * 14, 'font-size': 10, fill: '#ff5d5d', 'text-anchor': 'middle' }, '✕' + p.i)); else svg.append(s('rect', { x: X(p.arr) - 9, y: 22 + (p.i % 3) * 14 - 9, width: 18, height: 13, rx: 3, fill: '#ffc145' }), s('text', { x: X(p.arr), y: 22 + (p.i % 3) * 14 + 1, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#10131a', 'font-weight': 700 }, p.i)); });
        svg.append(s('rect', { x: X(0), y: 92, width: X(RTT) - X(0), height: 16, fill: '#ffc14533' }), s('text', { x: X(0) + 3, y: 104, 'font-size': 9.5, fill: '#ffd98a' }, 'handshake'));
        tcp.forEach(p => { const wait = p.del > p.arr; svg.append(s('rect', { x: X(p.del) - 9, y: 112 + (p.i % 3) * 14 - 9, width: 18, height: 13, rx: 3, fill: p.retx ? '#ff9f43' : wait ? '#8a6fd1' : '#4f8cff' }), s('text', { x: X(p.del), y: 112 + (p.i % 3) * 14 + 1, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#fff', 'font-weight': 700 }, p.i)); });
        const uOk = udp.filter(p => p.arr != null).length; const blocked = tcp.filter(p => p.del > p.arr).length;
        clear(out).append(svg, h('div', { class: 'legend' }, h('span', null, h('i', { style: { background: '#ffc145' } }), 'UDP datagram'), h('span', null, h('i', { style: { background: '#4f8cff' } }), 'TCP, on time'), h('span', null, h('i', { style: { background: '#ff9f43' } }), 'TCP, retransmitted'), h('span', null, h('i', { style: { background: '#8a6fd1' } }), 'TCP, arrived but waited (head-of-line blocking)')),
          NET.table(['', 'UDP', 'TCP'], [['Messages delivered', `${uOk} / ${n}`, `${n} / ${n}`], ['In order?', 'not guaranteed', 'always'], ['Last message delivered at', (Math.max(...udp.filter(p => p.arr != null).map(p => p.arr), 0)).toFixed(0), lastDel.toFixed(0)], ['Header size', '8 bytes', '20–60 bytes'], ['Setup before data', 'none', '1 RTT handshake'], ['Messages delayed by an earlier loss', '0', blocked]]));
        NET.msg(L.explain, `Loss ${loss}%`, `UDP delivered ${uOk} of ${n} messages, each as soon as it arrived: good for a video call, where a missing frame is better than a frozen picture. TCP delivered all ${n}, but each loss cost a retransmission timeout and ${blocked} later message${blocked === 1 ? '' : 's'} had to wait for the missing one. One RTT = ${RTT} ticks, timeout = ${RTO} ticks in this model.`);
      }
      draw();
    }
  });
})();
