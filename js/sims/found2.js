/* found2.js — Foundations 5–8: hubs/switches/routers, inside a router, inside your home router, where IP addresses come from */
(function () {
  'use strict';
  const { h, s, T } = NET;
  const svgEl = (W, H, minW) => { const e = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram', preserveAspectRatio: 'xMidYMid meet' }); if (minW) e.style.minWidth = minW + 'px'; return e; };
  const txt = (x, y, t, a) => s('text', Object.assign({ x, y, 'font-size': 11, fill: '#93a0bd' }, a || {}), t);
  const box = (svg, x, y, w, hh, o) => { o = o || {}; svg.append(s('rect', { x, y, width: w, height: hh, rx: o.rx == null ? 8 : o.rx, fill: o.fill || '#1b2438', stroke: o.stroke || '#3a4a6e', 'stroke-width': o.sw || 1.5 })); if (o.icon) svg.append(txt(x + w / 2, y + (o.label ? hh * 0.45 : hh * 0.62), o.icon, { 'text-anchor': 'middle', 'font-size': o.is || 17 })); if (o.label) svg.append(txt(x + w / 2, y + (o.icon ? hh * 0.45 + 16 : hh / 2 + (o.sub ? -1 : 4)), o.label, { 'text-anchor': 'middle', fill: o.lc || '#e6ebf5', 'font-size': o.fs || 11.5, 'font-weight': 600 })); if (o.sub) svg.append(txt(x + w / 2, y + (o.icon ? hh * 0.45 + 29 : hh / 2 + 13), o.sub, { 'text-anchor': 'middle', 'font-size': 9.5, class: o.mono === false ? '' : 'mono' })); };
  const line = (svg, pts, o) => { o = o || {}; svg.append(s('path', { d: 'M' + pts.map(p => p.join(' ')).join(' L'), fill: 'none', stroke: o.c || '#4a5a80', 'stroke-width': o.w || 2.5, 'stroke-dasharray': o.dash || null, 'stroke-linejoin': 'round' })); };

  // =====================================================================
  // 5. Hub, switch, router
  // =====================================================================
  NET.register({
    id: 'f-devices', cat: 'found', icon: '🧰', title: 'Hub, switch, router: who reads what',
    desc: 'Three boxes that look alike but work at different layers. Send the same frames through a hub and through a learning switch, watch the switch table fill up, and see where broadcasts stop.',
    tags: 'basics fundamentals hub repeater switch bridge router gateway mac learning flooding broadcast domain collision domain layer 1 layer 2 layer 3',
    theory: `<p><b>Backward learning.</b> A switch starts with an empty table. When a frame arrives on port p from MAC address M, it records "M is behind p" (with a timestamp; entries age out after a few minutes so moved devices are found again). To forward, it looks up the destination MAC: known → send out of that one port (or drop it if that is the port it came from); unknown or broadcast → flood out of every port except the incoming one.</p>
      <p><b>Collision domain vs broadcast domain.</b> All machines on a hub share one collision domain: two senders at once garble each other. Every switch port is its own collision domain, and with full-duplex cables collisions disappear. A broadcast domain is everything a broadcast reaches: all ports of all switches up to the first router.</p>
      <p><b>Gateway</b> in the old sense means a device that translates between different protocols at a higher layer; today the word is mostly used for "default gateway", the first router.</p>
      <p>Book reference: sections 4.8.2 (learning bridges) and 4.8.4 (repeaters, hubs, bridges, switches, routers and gateways).</p>`,
    mount(el) {
      const L = NET.lesson(el, this, {
        intro: `<h3>Same box, different brains</h3>
          <p>A hub, a switch and a router can all be small boxes with a row of Ethernet ports. What differs is <b>how much of the frame they understand</b>, which is another way of saying which layer they work at.</p>
          <div class="twocol"><div>
          <ul><li><b>${T('hub', 'Hub')} (layer 1).</b> Understands only signals. Whatever comes in on one port is copied, bit by bit, out of every other port. Every machine sees every frame, and if two send at once their signals collide.</li>
          <li><b>${T('switch', 'Switch')} (layer 2).</b> Reads the ${T('frame')} header, in particular the destination ${T('mac', 'MAC address')}. It learns which address lives behind which port and sends each frame only where it needs to go. Machines on different ports can talk at the same time. It does not change the frame.</li>
          <li><b>${T('router', 'Router')} (layer 3).</b> Removes the frame, reads the destination ${T('ip', 'IP address')} in the packet, picks the next hop from its table, and builds a <i>new</i> frame for the next link. It joins different networks, and it does not forward ${T('broadcast', 'broadcasts')}.</li></ul>
          </div><div>
          <table class="tbl" style="font-family:var(--font);font-size:12.5px;width:100%"><tr><th></th><th>Hub</th><th>Switch</th><th>Router</th></tr>
          <tr><td>Reads</td><td>bits</td><td>MAC addresses</td><td>IP addresses</td></tr>
          <tr><td>Joins</td><td>cables of one LAN</td><td>machines of one LAN</td><td>different networks</td></tr>
          <tr><td>Changes the frame?</td><td>no</td><td>no</td><td>yes, new frame each hop</td></tr>
          <tr><td>Broadcasts</td><td>pass</td><td>flooded</td><td>stopped</td></tr>
          <tr><td>Table</td><td>none</td><td>MAC → port, learned</td><td>prefix → next hop</td></tr></table></div></div>
          <div class="keyidea"><b>Key idea.</b> A switch makes one network bigger; a router connects separate networks. Everything a broadcast can reach, all the switches up to the first router, is one LAN, also called a broadcast domain.</div>
          <p>Try it below: pick the device in the middle, then send frames. Start with <b>A → C</b> twice on a switch and watch the table.</p>`,
        quiz: [
          { q: 'A switch has just been powered on. A sends a frame to C. Which ports does it go out of?', opts: ['Only C\'s port', 'All ports except A\'s, because C is not in the table yet', 'None: the switch drops it'], a: 1, why: 'The table is empty, so the switch floods. It does learn something from this frame: A lives on port 1. When C replies, it learns C too.' },
          { q: 'Why does an ARP request (a broadcast) from your laptop never reach your neighbour\'s house?', opts: ['Because Wi-Fi does not reach that far', 'Because routers do not forward broadcasts, and your home router separates your LAN from the ISP', 'Because switches drop broadcasts'], a: 1, why: 'Switches flood broadcasts to every port, but a router is the edge of the broadcast domain. Your home LAN ends at your home router.' },
          { q: 'Which device changes the source MAC address of a frame?', opts: ['A hub', 'A switch', 'A router'], a: 2, why: 'Only the router builds a new frame, with its own interface\'s MAC as the source and the next hop\'s MAC as the destination. Hubs and switches pass the frame as it is.' }
        ],
        see: [['f-router', 'what happens inside the router in this picture'], ['switch', 'a larger switch with table aging and loops'], ['arp', 'the broadcast that fills the switch table first']]
      });
      const devSel = NET.select([['switch', 'Switch (layer 2)'], ['hub', 'Hub (layer 1)']], 'switch', () => { table = {}; log = []; drawAll(); });
      const acts = [['A', 'C', 'A → C'], ['C', 'A', 'C → A'], ['B', 'D', 'B → D'], ['A', '*', 'A broadcasts (ARP)'], ['A', 'E', 'A → E (other network)'], ['BD', 'AC', 'B and D send at the same time']];
      const ab = h('div', { class: 'group' }, ...acts.map(([f, t, l]) => NET.btn(l, 'Send this frame and watch where it goes', () => send(f, t))));
      L.controls.append(h('div', { class: 'group' }, NET.field('Device in the middle', devSel, 'Change the box that joins A, B, C and D')), ab, h('div', { class: 'group' }, NET.btn('↺ Clear table', 'Forget all learned addresses', () => { table = {}; log = []; drawAll(); })));
      const HOSTS = { A: { x: 40, y: 40, port: 1, mac: 'aa:00:00:00:00:0a', ip: '192.168.1.10' }, B: { x: 40, y: 220, port: 2, mac: 'aa:00:00:00:00:0b', ip: '192.168.1.11' }, C: { x: 560, y: 40, port: 3, mac: 'aa:00:00:00:00:0c', ip: '192.168.1.12' }, D: { x: 560, y: 220, port: 4, mac: 'aa:00:00:00:00:0d', ip: '192.168.1.13' } };
      const RX = { x: 300, y: 330 }, E = { x: 560, y: 360 };
      let table = {}, log = [], last = null;
      function send(f, t) {
        const dev = devSel.value;
        if (f === 'BD') { // simultaneous
          if (dev === 'hub') { last = { lit: ['B', 'D', 'A', 'C'], col: true }; log.unshift('B and D transmit at the same moment. The hub copies both signals onto every port, they overlap and are garbled: a <b>collision</b>. Both must stop, wait a random time and retry (that is what CSMA/CD was for).'); }
          else { learn('B'); learn('D'); last = { lit: ['B', 'D'], col: false }; log.unshift('B → D and D → B at the same moment. Each switch port is its own link with a send and a receive direction (full duplex), and the switch has memory to buffer frames, so <b>nothing collides</b>.'); }
          drawAll(); return;
        }
        if (t === 'E') {
          last = { lit: dev === 'hub' ? ['B', 'C', 'D', 'R'] : (table['R'] ? ['R'] : ['B', 'C', 'D', 'R']), from: 'A', toR: true };
          if (dev === 'switch') learn('A');
          log.unshift(`E (10.0.0.5) is not in A's network 192.168.1.0/24, so A addresses the frame to the <b>router's MAC</b> (learned with ARP). ${dev === 'switch' ? (table['R'] ? 'The switch knows the router is on port 5 and sends it only there.' : 'The switch does not know the router\'s port yet, so it floods; it will learn it from the router\'s reply.') : 'The hub copies it everywhere.'} The router strips the frame, reads IP destination 10.0.0.5, and sends a <b>new frame</b> on its other network to E. Source MAC on that new frame: the router's own.`);
          if (dev === 'switch') table['R'] = 5; // router replies (ARP earlier) → learned
          drawAll(); return;
        }
        if (t === '*') {
          if (dev === 'switch') learn('A');
          last = { lit: ['B', 'C', 'D', 'R'], from: 'A', bc: true };
          log.unshift('A sends to <code>ff:ff:ff:ff:ff:ff</code>, the broadcast address. ' + (dev === 'switch' ? 'A switch always floods broadcasts' : 'The hub repeats it everywhere, as it does with everything') + ', so B, C, D and the router\'s interface all receive it. <b>The router does not pass it on to E\'s network</b>: the broadcast domain ends here.');
          drawAll(); return;
        }
        if (dev === 'hub') { last = { lit: Object.keys(HOSTS).filter(k => k !== f).concat('R'), from: f, to: t }; log.unshift(`${f} → ${t}: the hub repeats the signal on all ports. Everyone receives the frame; all except ${t} see that the destination MAC is not theirs and throw it away. Anyone running a packet sniffer could read it.`); drawAll(); return; }
        const known = table[t];
        learn(f);
        last = known ? { lit: [t], from: f, to: t } : { lit: Object.keys(HOSTS).filter(k => k !== f).concat('R'), from: f, to: t, flood: true };
        log.unshift(known ? `${f} → ${t}: the table says ${t}'s MAC is on port ${known}, so the switch sends the frame <b>only out of port ${known}</b>. The others never see it. It also refreshed the entry for ${f} (port ${HOSTS[f].port}).` : `${f} → ${t}: the switch does not know where ${t} is yet, so it <b>floods</b> the frame out of every other port. But it learned something: the frame came from ${f}'s MAC on port ${HOSTS[f].port}, so that goes in the table.`);
        drawAll();
      }
      function learn(k) { table[k] = HOSTS[k].port; }
      function drawAll() {
        const dev = devSel.value, W = 760, H = 430, svg = svgEl(W, H, 560);
        const cx = 300, cy = 140;
        box(svg, cx, cy, 160, 70, { icon: dev === 'hub' ? '🔌' : '🔀', label: dev === 'hub' ? 'Hub' : 'Switch', sub: dev === 'hub' ? 'repeats every bit' : 'learns MAC → port', mono: false, fill: '#22325a', stroke: '#6d93ec' });
        const lit = last ? last.lit : [];
        Object.entries(HOSTS).forEach(([k, o]) => {
          const on = lit.includes(k), src = last && (last.from === k || (last.col !== undefined && ['B', 'D'].includes(k)));
          box(svg, o.x, o.y, 140, 62, { icon: '💻', label: k + '  ' + o.ip, sub: o.mac, fill: src ? '#3a2f14' : on ? (last && last.col ? '#4a2029' : '#1d3a30') : '#1b2438', stroke: src ? '#ffc145' : on ? (last && last.col ? '#ff5d6c' : '#38c793') : '#3a4a6e' });
          const px = o.x < cx ? cx : cx + 160, py = cy + (o.y < cy ? 18 : 52);
          const hx = o.x < cx ? o.x + 140 : o.x;
          line(svg, [[hx, o.y + 31], [(hx + px) / 2, o.y + 31], [(hx + px) / 2, py], [px, py]], { c: on || src ? (last && last.col ? '#ff5d6c' : src ? '#ffc145' : '#38c793') : '#4a5a80', w: on || src ? 3.5 : 2.5 });
          svg.append(txt(o.x < cx ? px - 34 : px + 6, py - 5, 'port ' + o.port, { 'font-size': 9.5 }));
        });
        // router + E
        line(svg, [[cx + 80, cy + 70], [cx + 80, RX.y]], { c: lit.includes('R') ? '#38c793' : '#4a5a80', w: lit.includes('R') ? 3.5 : 2.5 });
        svg.append(txt(cx + 86, cy + 86, 'port 5', { 'font-size': 9.5 }));
        box(svg, RX.x, RX.y, 160, 62, { icon: '📶', label: 'Router', sub: '192.168.1.1 | 10.0.0.1', fill: lit.includes('R') ? '#1d3a30' : '#1b2438', stroke: lit.includes('R') ? '#38c793' : '#3a4a6e' });
        const toE = last && last.toR;
        line(svg, [[RX.x + 160, RX.y + 31], [E.x, E.y + 31 - 30 + 30]], { c: toE ? '#c77dff' : '#4a5a80', w: toE ? 3.5 : 2.5, dash: toE ? null : '6 4' });
        box(svg, E.x, E.y, 140, 62, { icon: '🖥️', label: 'E  10.0.0.5', sub: 'another network', mono: false, fill: toE ? '#2c2148' : '#1b2438', stroke: toE ? '#c77dff' : '#3a4a6e' });
        svg.append(s('rect', { x: 20, y: 20, width: 700, height: 300, rx: 16, fill: 'none', stroke: '#4f8cff55', 'stroke-dasharray': '6 5' }), txt(30, 315, 'Broadcast domain: LAN 192.168.1.0/24 (everything up to the router)', { fill: '#7ea6ff', 'font-size': 10.5, 'font-weight': 600 }));
        if (last && last.col && dev === 'hub') svg.append(txt(cx + 80, cy - 14, '💥 collision', { 'text-anchor': 'middle', fill: '#ff8a96', 'font-weight': 700, 'font-size': 13 }));
        NET.clear(L.stage);
        const tbl = dev === 'switch' ? NET.table(['MAC address', 'port', 'who'], Object.keys(table).length ? Object.entries(table).map(([k, p]) => [k === 'R' ? '3c:a6:2f:5e:00:01' : HOSTS[k].mac, p, k === 'R' ? 'router' : k]) : [['(empty)', '', '']]) : h('p', { class: 'cap' }, 'A hub has no table: it does not know what an address is.');
        L.stage.append(h('div', { class: 'scroll-x' }, svg), h('div', { class: 'devcard', style: { marginTop: '8px' } }, h('h5', null, dev === 'switch' ? 'Switch table (learned so far)' : 'Hub'), tbl));
        NET.msg(L.explain, last ? 'What just happened' : 'Send a frame', log.length ? log[0] : 'Pick an action above. Green = received the frame, yellow = sender. On the switch, send A → C twice: the first time it floods, the second time (after C has replied) it goes only to C.', log.length > 1 ? h('div', { class: 'devcard', style: { marginTop: '8px', opacity: .75 } }, h('h5', null, 'Before that'), h('div', { html: log.slice(1, 3).map(x => '<p style="margin:0 0 6px">' + x + '</p>').join('') })) : null);
      }
      drawAll();
    }
  });

  // =====================================================================
  // 6. Inside a router
  // =====================================================================
  NET.register({
    id: 'f-router', cat: 'found', icon: '🔀', title: 'Inside a router: what happens to one packet',
    desc: 'Follow a packet through the eight steps a router performs: receive and check the frame, check the IP header, longest-prefix lookup, TTL and checksum, queue, ARP for the next hop, new frame, send. Try packets that get dropped.',
    tags: 'basics fundamentals router forwarding table longest prefix match ttl checksum queue drop arp next hop control plane data plane icmp time exceeded unreachable bgp ospf',
    theory: `<p><b>Control plane vs data plane.</b> The forwarding table is built by the control plane: routing protocols such as OSPF inside one network and BGP between networks exchange reachability information and compute the best next hop for each prefix. This happens in software, every few seconds or minutes. The data plane then does the per-packet work, in specialised hardware on large routers, at hundreds of millions of packets per second.</p>
      <p><b>Why longest prefix?</b> Addresses are allocated in blocks inside blocks. A router may know a general route for 203.0.113.0/24 and a more specific one for part of it, 203.0.113.128/25, that goes elsewhere. The most specific route is the most accurate description of where the destination is.</p>
      <p><b>Drops are normal.</b> A router drops a packet when its checksum is wrong (silently), when its TTL expires (and sends ICMP time exceeded), when it has no route (ICMP destination unreachable), or when the output queue is full (silently, and that loss is the signal TCP's congestion control reacts to).</p>
      <p>Book reference: sections 5.1 (store-and-forward, connectionless service), 5.6.2 (longest matching prefix) and 5.6.4 (ICMP, ARP).</p>`,
    mount(el) {
      const L = NET.lesson(el, this, {
        intro: `<h3>A router's one question</h3>
          <p>For every packet a router asks one question: <b>"which of my links brings this packet closer to its destination?"</b> It answers with its ${T('fwtable', 'forwarding table')}, a list of address blocks (${T('prefix', 'prefixes')}), each with a next hop. The router never knows the whole path. It only knows the next step, and trusts the next router to know the step after.</p>
          <p>Around that lookup the router does some housekeeping, always in the same order:</p>
          <ol><li><b>Receive the frame</b> and check its trailer (FCS). Damaged → drop.</li>
          <li><b>Remove the link header.</b> Its job (getting the packet to this router) is done.</li>
          <li><b>Check the IP header</b>: version, header checksum, length.</li>
          <li><b>Look up the destination</b> in the forwarding table, using the ${T('lpm', 'longest-prefix match')}.</li>
          <li><b>Lower the ${T('ttl', 'TTL')}</b> by one and <b>update the header checksum</b>. TTL reaching 0 → drop and send an ICMP error back.</li>
          <li><b>Queue</b> the packet at the output link. Queue full → drop.</li>
          <li><b>Find the next hop's MAC address</b> (${T('arp', 'ARP')} cache).</li>
          <li><b>Build a new frame</b> for the outgoing link and send it.</li></ol>
          <div class="keyidea"><b>Key idea.</b> The router reads the IP header, changes only two fields of it (TTL and checksum), and throws away and rebuilds the link header. It does not look at TCP or HTTP. This is why a router can forward an encrypted HTTPS packet without knowing anything about it.</div>
          <p>Below, choose a packet and step through. The forwarding table is the kind you would find in an ISP router.</p>`,
        quiz: [
          { q: 'Destination 203.0.113.200 matches 0.0.0.0/0, 203.0.113.0/24 and 203.0.113.128/25. Which route is used?', opts: ['0.0.0.0/0, the default', '203.0.113.0/24', '203.0.113.128/25, the longest prefix'], a: 2, why: 'All three contain the address, but /25 is the most specific (25 bits match), so it wins. The default route /0 matches everything and is used only when nothing else does.' },
          { q: 'A packet arrives with TTL = 1. What does the router do?', opts: ['Forwards it with TTL 0', 'Drops it and sends ICMP "time exceeded" to the source', 'Sets TTL back to 64'], a: 1, why: 'Decrementing would give 0, so the packet is discarded and the source is told. Traceroute deliberately sends packets with TTL 1, 2, 3… to make each router on the path reveal itself this way.' },
          { q: 'Which part of a router decides that 203.0.113.0/24 should go via the IXP?', opts: ['The data plane, for each packet', 'The control plane, using routing protocols such as BGP', 'The switch inside the router'], a: 1, why: 'Building the table is the control plane\'s job (BGP learned that route from a neighbour). The data plane just applies the table to each packet.' }
        ],
        see: [['lpm', 'longest-prefix matching on a bigger table, bit by bit'], ['traceroute', 'TTL expiry used as a measuring tool'], ['dijkstra', 'how the control plane computes routes'], ['f-homerouter', 'the router in your home, which adds NAT']]
      });
      const TABLE = [
        { p: '0.0.0.0/0', nh: '192.0.2.1', ifc: 'xe-0/0/1 (transit)', why: 'default route: anything not listed below' },
        { p: '203.0.113.0/24', nh: '192.0.2.9', ifc: 'xe-0/0/2 (IXP)', why: 'learned with BGP from a peer at the exchange' },
        { p: '203.0.113.128/25', nh: '192.0.2.17', ifc: 'xe-0/0/3 (private link)', why: 'more specific route for part of the same block' },
        { p: '198.51.100.0/24', nh: 'directly connected', ifc: 'ge-1/0/0 (customers)', why: 'the ISP\'s own customer network' },
        { p: '10.20.0.0/16', nh: '10.255.0.2', ifc: 'xe-0/0/0 (internal)', why: 'the ISP\'s internal servers, learned with OSPF' }
      ];
      const toInt = a => a.split('.').reduce((x, y) => x * 256 + (+y), 0) >>> 0;
      const match = (ip, p) => { const [n, l] = p.split('/'); const m = +l ? (0xffffffff << (32 - l)) >>> 0 : 0; return ((toInt(ip) & m) >>> 0) === ((toInt(n) & m) >>> 0); };
      const PK = {
        a: { dst: '203.0.113.10', ttl: 61, label: 'To 203.0.113.10 (a web server)' },
        b: { dst: '203.0.113.200', ttl: 61, label: 'To 203.0.113.200 (same block, upper half)' },
        c: { dst: '8.8.8.8', ttl: 61, label: 'To 8.8.8.8 (not in any specific route)' },
        d: { dst: '198.51.100.77', ttl: 58, label: 'To 198.51.100.77 (a customer: a reply going home)' },
        e: { dst: '203.0.113.10', ttl: 1, label: 'TTL = 1 (as traceroute sends)' },
        f: { dst: '203.0.113.10', ttl: 61, label: 'Output queue is full', full: true },
        g: { dst: '203.0.113.10', ttl: 61, label: 'Damaged on the incoming link', bad: true }
      };
      const pk = NET.select(Object.entries(PK).map(([k, v]) => [k, v.label]), 'a', () => load());
      const pb = h('div', { class: 'group' });
      L.controls.append(h('div', { class: 'group' }, NET.field('Packet', pk, 'Pick which packet arrives at the router')), pb);
      const STAGES = ['Receive frame', 'Strip link header', 'Check IP header', 'Look up route', 'TTL − 1, checksum', 'Queue', 'Next-hop MAC (ARP)', 'New frame, send'];
      let P = null;
      function frames() {
        const p = PK[pk.value];
        const matches = TABLE.map((r, i) => ({ i, r, ok: match(p.dst, r.p), len: +r.p.split('/')[1] })).filter(x => x.ok);
        const best = matches.sort((a, b) => b.len - a.len)[0];
        const nhMac = { '192.0.2.1': '00:1b:21:ee:00:01', '192.0.2.9': '00:1b:21:ee:00:09', '192.0.2.17': '00:1b:21:ee:00:11', 'directly connected': '3c:a6:2f:5e:00:02', '10.255.0.2': '00:1b:21:ee:ff:02' }[best.r.nh];
        const fr = [];
        const base = { dst: p.dst, ttl: p.ttl, src: p.dst === '198.51.100.77' ? '203.0.113.10' : '198.51.100.77', inMac: ['3c:a6:2f:5e:00:02', '00:1b:21:aa:01:01'] };
        fr.push(Object.assign({ st: 0, hdr: 'in', msg: `A frame arrives on ge-1/0/0 (from the customer side) or another port. The network card receives every bit, then checks the frame check sequence at the end.` + (p.bad ? ' <b>The FCS does not match: a bit was damaged on the wire. The frame is dropped right here, silently.</b> The sending host\'s TCP will notice the missing acknowledgement and send the data again.' : ' It matches: the frame is intact.'), drop: p.bad }, base));
        if (p.bad) return fr;
        fr.push(Object.assign({ st: 1, hdr: 'pkt', msg: 'The link header (source and destination MAC) has done its job: it brought the packet across one link to this router. The router throws it away and keeps only the IP packet.' }, base));
        fr.push(Object.assign({ st: 2, hdr: 'pkt', msg: 'The router checks the IP header: version 4, header length 5 words, and the header checksum adds up to FFFF. Everything is valid.' }, base));
        fr.push(Object.assign({ st: 3, hdr: 'pkt', look: matches.map(m => m.i), best: best.i, msg: `Lookup of <code>${p.dst}</code>. Matching routes: ${matches.map(m => '<code>' + m.r.p + '</code>').join(', ')}. ${matches.length > 1 ? 'Several match, so the router takes the <b>longest prefix</b>, the most specific: ' : 'Only one matches: '}<code>${best.r.p}</code> → next hop <b>${best.r.nh}</b> via ${best.r.ifc} (${best.r.why}).` }, base));
        if (p.ttl <= 1) { fr.push(Object.assign({ st: 4, hdr: 'pkt', drop: true, msg: 'TTL is 1. Decrementing would make it 0, so the router <b>drops the packet</b> and sends an <b>ICMP "time exceeded"</b> message to the source address. That ICMP message reveals the router\'s address: this is exactly how traceroute discovers each hop.' }, base)); return fr; }
        fr.push(Object.assign({ st: 4, hdr: 'pkt', ttl: p.ttl - 1, chg: true, msg: `TTL ${p.ttl} → <b>${p.ttl - 1}</b>. Because a header byte changed, the header checksum is updated too. These are the only two IP fields an ordinary router changes. Source and destination addresses stay exactly as they are.` }, base));
        if (p.full) { fr.push(Object.assign({ st: 5, hdr: 'pkt', ttl: p.ttl - 1, drop: true, q: 8, msg: 'The output link is busy and its queue is already full (8 of 8 places in this small example). There is nowhere to put the packet, so it is <b>dropped</b> (tail drop). No error message is sent. TCP at the sender will see the loss and slow down: that is the signal congestion control relies on.' }, base)); return fr; }
        fr.push(Object.assign({ st: 5, hdr: 'pkt', ttl: p.ttl - 1, q: 3, msg: 'The packet joins the queue of the output interface behind 2 other packets and waits its turn. Waiting here is the queueing delay; when the network is busy it dominates.' }, base));
        fr.push(Object.assign({ st: 6, hdr: 'pkt', ttl: p.ttl - 1, msg: best.r.nh === 'directly connected' ? `The destination is on a network this router is directly connected to, so the next hop is the destination itself. The router looks up ${p.dst} in its ARP cache: <code>${nhMac}</code>.` : `The next hop is ${best.r.nh}. The router does <b>not</b> need the MAC of ${p.dst}, only of the next hop. Its ARP cache has ${best.r.nh} → <code>${nhMac}</code>.` }, base));
        fr.push(Object.assign({ st: 7, hdr: 'out', ttl: p.ttl - 1, nhMac, ifc: best.r.ifc, msg: `A <b>new frame</b> is built: destination MAC <code>${nhMac}</code>, source MAC = this router's own interface, type IPv4. Inside, the same packet with the new TTL. The frame goes out of ${best.r.ifc}. Done, and the next router repeats all of this.` }, base));
        return fr;
      }
      function render(f) {
        const W = 900, H = 470, svg = svgEl(W, H, 680);
        // pipeline
        const sw = (W - 40) / 8;
        STAGES.forEach((t, i) => {
          const x = 20 + i * sw, cur = f.st === i, done = i < f.st;
          svg.append(s('rect', { x: x + 3, y: 14, width: sw - 6, height: 48, rx: 8, fill: cur ? (f.drop ? '#4a2029' : '#22325a') : done ? '#1d3a30' : '#151d30', stroke: cur ? (f.drop ? '#ff5d6c' : '#6d93ec') : done ? '#2f7d5f' : '#2c3856', 'stroke-width': cur ? 2 : 1 }));
          svg.append(txt(x + sw / 2, 32, (i + 1) + '', { 'text-anchor': 'middle', fill: cur ? '#fff' : '#93a0bd', 'font-weight': 700 }));
          const words = t.split(' '); const mid = Math.ceil(words.length / 2);
          svg.append(txt(x + sw / 2, 46, words.slice(0, mid).join(' '), { 'text-anchor': 'middle', fill: '#e6ebf5', 'font-size': 10 }), txt(x + sw / 2, 57, words.slice(mid).join(' '), { 'text-anchor': 'middle', fill: '#e6ebf5', 'font-size': 10 }));
          if (i < 7) svg.append(s('path', { d: `M${x + sw - 3} 38 l6 0`, stroke: '#4a5a80', 'stroke-width': 2 }));
        });
        if (f.drop) svg.append(txt(20 + f.st * sw + sw / 2, 80, '✖ dropped here', { 'text-anchor': 'middle', fill: '#ff8a96', 'font-weight': 700 }));
        // packet view
        const y0 = 96;
        svg.append(txt(20, y0 + 12, 'The packet at this step', { fill: '#cfe0ff', 'font-weight': 600 }));
        let x = 20;
        const seg = (w, lab, val, col, hi) => { svg.append(s('rect', { x, y: y0 + 20, width: w - 4, height: 46, rx: 6, fill: hi ? '#ffc14533' : col + '1f', stroke: hi ? '#ffc145' : col + 'aa' })); svg.append(txt(x + 8, y0 + 38, lab, { 'font-size': 9.5 }), txt(x + 8, y0 + 56, val, { class: 'mono', 'font-size': 11, fill: hi ? '#ffe39a' : '#e6ebf5', 'font-weight': 600 })); x += w; };
        if (f.hdr === 'in') seg(220, 'Link header (incoming link)', 'dst ' + f.inMac[0], '#4f8cff');
        if (f.hdr === 'out') seg(220, 'NEW link header (outgoing link)', 'dst ' + f.nhMac, '#4f8cff', true);
        if (f.hdr === 'pkt') { svg.append(s('rect', { x, y: y0 + 20, width: 216, height: 46, rx: 6, fill: 'none', stroke: '#4f8cff55', 'stroke-dasharray': '4 4' })); svg.append(txt(x + 8, y0 + 47, '(link header removed)', { 'font-size': 10 })); x += 220; }
        seg(120, 'TTL', String(f.ttl), '#38c793', f.chg || (f.hdr === 'out'));
        seg(110, 'checksum', f.chg || f.hdr === 'out' ? 'updated' : (f.st >= 2 ? 'valid ✔' : 'not checked'), '#38c793', f.chg);
        seg(200, 'IP src → dst', f.src + ' → ' + f.dst, '#38c793');
        seg(210, 'TCP + data', 'not read by the router', '#ffc145');
        // forwarding table
        const ty = 200;
        svg.append(txt(20, ty, 'Forwarding table (built by the control plane: BGP, OSPF, configuration)', { fill: '#cfe0ff', 'font-weight': 600 }));
        const cols = [20, 190, 350, 540];
        ['Prefix', 'Next hop', 'Interface', 'Where it came from'].forEach((c, i) => svg.append(txt(cols[i] + 6, ty + 20, c, { 'font-size': 10, 'font-weight': 700 })));
        TABLE.forEach((r, i) => {
          const y = ty + 28 + i * 30, m = f.look && f.look.includes(i), best = f.best === i && f.st >= 3;
          svg.append(s('rect', { x: 20, y, width: W - 40, height: 26, rx: 5, fill: best ? '#1d3a30' : m ? '#22325a' : '#121a2b', stroke: best ? '#38c793' : m ? '#6d93ec' : '#2c3856' }));
          [r.p, r.nh, r.ifc, r.why].forEach((v, j) => svg.append(txt(cols[j] + 6, y + 17, v, { 'font-size': j === 3 ? 10 : 11, fill: '#e6ebf5', class: j < 2 ? 'mono' : '' })));
          if (m && f.st === 3) svg.append(txt(W - 30, y + 17, best ? '✔ longest' : 'matches', { 'text-anchor': 'end', 'font-size': 10, fill: best ? '#38c793' : '#9fc0ff', 'font-weight': 700 }));
        });
        // queue
        if (f.q) {
          const qy = ty + 28 + 5 * 30 + 24;
          svg.append(txt(20, qy + 14, 'Output queue:', { fill: '#cfe0ff', 'font-weight': 600 }));
          for (let i = 0; i < 8; i++) svg.append(s('rect', { x: 130 + i * 30, y: qy, width: 26, height: 20, rx: 4, fill: i < f.q - (f.drop ? 0 : 1) ? '#4f8cff88' : i === f.q - 1 && !f.drop ? '#ffc145' : '#121a2b', stroke: '#2c3856' }));
          if (f.drop) svg.append(txt(380, qy + 14, '← full: the new packet has no place', { fill: '#ff8a96', 'font-size': 10.5 }));
        }
        return svg;
      }
      function load() {
        if (P) P.destroy(); NET.clear(pb);
        const host = h('div', { class: 'scroll-x' }); NET.clear(L.stage); L.stage.append(host);
        P = NET.Player(pb, { render: f => { NET.clear(host); host.append(render(f)); NET.msg(L.explain, 'Step ' + (f.st + 1) + ' · ' + STAGES[f.st], f.msg); } });
        P.load(frames());
      }
      load();
      return { destroy() { if (P) P.destroy(); } };
    }
  });

  // =====================================================================
  // 7. Inside your home router
  // =====================================================================
  NET.register({
    id: 'f-homerouter', cat: 'found', icon: '\ud83d\udcf6', title: 'Inside your home router (and the modem)',
    desc: 'The "router" at home is really six things in one box: Wi-Fi access point, switch, router, DHCP server, NAT with a firewall, and often a modem. Open the box and follow a phone that joins the Wi-Fi, gets an address, looks up a name and opens a page.',
    tags: 'basics fundamentals home router gateway modem ont fibre dsl cable docsis wifi access point switch dhcp lease nat firewall conntrack port forwarding dns forwarder cgnat wan lan',
    theory: `<p><b>Modem vs router.</b> The modem (DSL), cable modem (DOCSIS) or ONT (fibre) turns the ISP's physical line into an Ethernet-like link: layers 1 and 2. The router decides where packets go: layer 3. Many ISPs ship one box that does both. If you buy your own router, the ISP box is set to "bridge mode" and only the modem part stays active.</p>
      <p><b>How the WAN side gets its address.</b> The ISP gives the router's WAN interface one public IPv4 address (by DHCP, or with a PPPoE login on some DSL lines), or, when the ISP is short of IPv4, an address from 100.64.0.0/10 behind the ISP's own NAT (carrier-grade NAT). With IPv6 the ISP usually delegates a whole prefix, often a /56, and the router announces /64 subnets on the LAN; devices then build their own global addresses and no NAT is needed.</p>
      <p><b>NAT state.</b> The translation table and the firewall's connection tracking are the same idea: an outgoing packet creates an entry (inside IP:port, public IP:port, remote IP:port), a reply that matches an entry is let in and translated back, and anything else from outside is dropped unless a port-forwarding rule says otherwise. Entries expire after a period of silence (minutes for UDP, longer for established TCP).</p>
      <p>Book reference: sections 1.5.1 (home access: DSL, cable, FTTH), 5.6.2 (NAT) and 5.6.4 (DHCP).</p>`,
    mount(el) {
      const L = NET.lesson(el, this, {
        intro: `<h3>One box, many jobs</h3>
          <p>The box your ISP gave you is called a router, but if you opened it you would find several separate functions sharing one processor. Each one is a concept you have met or will meet in its own lesson:</p>
          <ul><li><b>Wi-Fi ${T('ap', 'access point')}</b> (layer 2): turns radio frames into ordinary LAN frames and back.</li>
          <li><b>${T('switch', 'Switch')}</b> (layer 2): the Ethernet ports at the back, plus the Wi-Fi, form one LAN, usually <code>192.168.1.0/24</code>.</li>
          <li><b>${T('router', 'Router')}</b> (layer 3): it has two sides. The LAN side has the address <code>192.168.1.1</code>; the WAN side has the address the ISP gave it. Its forwarding table has just two entries: "192.168.1.0/24 is here on the LAN", and "everything else goes to the ISP".</li>
          <li><b>${T('dhcp', 'DHCP')} server</b>: hands out LAN addresses to devices that join.</li>
          <li><b>${T('nat', 'NAT')} and ${T('firewall')}</b>: every device at home shares the single public IPv4 address, and nothing from outside gets in unless it is a reply.</li>
          <li><b>DNS forwarder</b>: answers name lookups from the LAN by asking the ISP's ${T('resolver', 'resolver')} and caching the result.</li>
          <li><b>${T('modem', 'Modem or ONT')}</b> (layers 1 and 2): converts to the signal of the ISP's line: DSL on telephone copper, DOCSIS on TV coax, or light on fibre.</li></ul>
          <div class="pitfall"><b>Two different "addresses of my router".</b> <code>192.168.1.1</code> is the router's LAN address, private and the same in millions of homes. The public address that websites see (here <code>198.51.100.77</code>) belongs to its WAN interface. Your phone never has that public address; NAT puts it on the phone's packets on their way out.</div>
          <p>Pick a scenario below and step through it. The diagram shows the inside of the box; the part doing the work lights up, and the tables underneath show the router's memory changing.</p>`,
        quiz: [
          { q: 'Your laptop prints to a printer on the same Wi-Fi. Which parts of the home router are involved?', opts: ['Router, NAT and firewall', 'Only the access point and switch part (layer 2)', 'The modem'], a: 1, why: 'Both are on 192.168.1.0/24, so the laptop sends straight to the printer\'s MAC. The frame crosses the Wi-Fi/switch part only; the routing, NAT and modem parts never see it.' },
          { q: 'A stranger on the Internet sends a packet to 198.51.100.77 port 22. There is no port forwarding. What happens?', opts: ['It reaches the first device on the LAN', 'It is dropped: no NAT entry tells the router which inside device it is for', 'It is broadcast to all devices'], a: 1, why: 'NAT only knows where to send a packet if an inside device created a matching entry by sending first. Unsolicited packets match nothing and are dropped, which is why NAT also acts as a basic firewall.' },
          { q: 'Which value does the phone NOT get from DHCP?', opts: ['Its IP address and mask', 'The default gateway and DNS server', 'The public IP address of the home'], a: 2, why: 'DHCP on the LAN gives the phone a private address, the mask, the gateway (192.168.1.1), DNS servers and a lease time. The public address belongs to the router\'s WAN side.' }
        ],
        see: [['nat', 'the NAT table with several devices and ports'], ['dhcp', 'DHCP messages in detail'], ['f-ipaddr', 'where the public address on the WAN side comes from'], ['f-scales', 'what is on the other end of the modem\'s line']]
      });
      const SC = {
        join: 'Phone joins the Wi-Fi and gets an address (DHCP)',
        web: 'Phone opens a web page (DNS, then NAT out and back)',
        lan: 'Laptop prints to the printer (stays on the LAN)',
        in: 'A stranger on the Internet tries to connect in',
        fwd: 'Port forwarding: a game server at home'
      };
      const sc = NET.select(Object.entries(SC), 'join', () => load());
      const kind = NET.select([['combo', 'One ISP box (modem + router)'], ['sep', 'ISP modem in bridge mode + your own router']], 'combo', () => load());
      const cg = NET.select([['pub', 'ISP gives a public IPv4 address'], ['cg', 'ISP uses carrier-grade NAT (100.64.x.x)']], 'pub', () => load());
      const pb = h('div', { class: 'group' });
      L.controls.append(h('div', { class: 'group' }, NET.field('Scenario', sc, 'What happens in the home network'), NET.field('Hardware', kind, 'How the functions are split between boxes'), NET.field('ISP', cg, 'Which address the WAN side receives')), pb);
      let P = null;
      function frames() {
        const cgn = cg.value === 'cg', WAN = cgn ? '100.64.12.34' : '198.51.100.77';
        const S = { leases: [['laptop', '192.168.1.40', 'aa:00:00:00:00:40'], ['printer', '192.168.1.80', 'aa:00:00:00:00:80']], arp: [['192.168.1.40', 'aa:00:00:00:00:40']], nat: [], dns: [] };
        const F = [];
        const add = (on, msg, pkt, upd) => { if (upd) upd(S); F.push({ on, msg, pkt, S: JSON.parse(JSON.stringify(S)), WAN }); };
        const v = sc.value;
        if (v === 'join') {
          add(['ap'], 'The phone finds the network name (SSID) and authenticates with the Wi-Fi password (WPA2 or WPA3). This is all layer 2: the phone has <b>no IP address yet</b>.', null);
          add(['ap', 'sw', 'dhcp'], '<b>DHCP Discover.</b> The phone does not know any address, not even its own, so it broadcasts: source IP 0.0.0.0, destination 255.255.255.255, destination MAC ff:ff:ff:ff:ff:ff, UDP port 68 to 67. The switch part floods it on the LAN; the DHCP server in the router hears it.', { l2: 'a4:83:e7:12:34:56 > ff:ff:ff:ff:ff:ff', l3: '0.0.0.0 > 255.255.255.255', l4: 'UDP 68 > 67', l7: 'DHCPDISCOVER from a4:83:e7:12:34:56' });
          add(['dhcp'], '<b>DHCP Offer.</b> The server picks a free address from its pool (say 192.168.1.20 to 192.168.1.250), here <b>192.168.1.23</b>, and offers it with the mask, gateway, DNS server and lease time.', { l2: 'router > a4:83:e7:12:34:56', l3: '192.168.1.1 > 192.168.1.23', l4: 'UDP 67 > 68', l7: 'DHCPOFFER 192.168.1.23 /24, router 192.168.1.1, DNS 192.168.1.1, lease 24 h' });
          add(['dhcp'], '<b>DHCP Request.</b> The phone broadcasts "I accept 192.168.1.23 from server 192.168.1.1". It broadcasts so that any other DHCP server that made an offer knows it was not chosen.', { l2: 'a4:83:e7:12:34:56 > ff:ff:ff:ff:ff:ff', l3: '0.0.0.0 > 255.255.255.255', l4: 'UDP 68 > 67', l7: 'DHCPREQUEST 192.168.1.23, server 192.168.1.1' });
          add(['dhcp'], '<b>DHCP Ack.</b> The server confirms and records the lease. The phone now configures its interface: address 192.168.1.23/24, default gateway 192.168.1.1, DNS 192.168.1.1. Halfway through the lease it will ask to renew.', { l2: 'router > a4:83:e7:12:34:56', l3: '192.168.1.1 > 192.168.1.23', l4: 'UDP 67 > 68', l7: 'DHCPACK 192.168.1.23, lease 86400 s' }, S => S.leases.push(['phone', '192.168.1.23', 'a4:83:e7:12:34:56']));
          add(['ap', 'sw', 'rt'], 'Before it can send anything to the Internet, the phone needs the gateway\'s MAC. <b>ARP</b>: "who has 192.168.1.1?" (broadcast). The router answers with the MAC of its LAN interface, and both sides cache each other.', { l2: 'a4:83:e7:12:34:56 > ff:ff:ff:ff:ff:ff', l3: '(ARP, not IP)', l4: '(none)', l7: 'ARP who-has 192.168.1.1 tell 192.168.1.23' }, S => S.arp.push(['192.168.1.23', 'a4:83:e7:12:34:56']));
          add([], 'Done. Notice what did not happen: nothing left the house. DHCP and ARP are broadcasts, and the router does not forward broadcasts, so all of this stayed inside your LAN. On the WAN side, the router got its own address from the ISP in a similar way when it was switched on: <b>' + WAN + '</b>' + (cgn ? ', an address from the shared 100.64.0.0/10 range, because the ISP itself does NAT.' : '.'), null);
        }
        if (v === 'web') {
          S.leases.push(['phone', '192.168.1.23', 'a4:83:e7:12:34:56']); S.arp.push(['192.168.1.23', 'a4:83:e7:12:34:56']);
          add(['ap', 'sw', 'dnsf'], 'You tap a link to www.example.org. The phone first needs an IP address for that name. It sends a <b>DNS query</b> to the DNS server DHCP gave it: the router itself, 192.168.1.1.', { l2: 'phone > router LAN MAC', l3: '192.168.1.23 > 192.168.1.1', l4: 'UDP 53211 > 53', l7: 'DNS query: A www.example.org?' });
          add(['dnsf', 'rt', 'nat', 'modem'], 'The router\'s DNS forwarder has no cached answer, so it asks the ISP\'s recursive resolver. This query leaves the house with the router\'s own WAN address as the source.', { l2: 'new frame on the ISP link', l3: WAN + ' > ISP resolver', l4: 'UDP > 53', l7: 'DNS query: A www.example.org?' });
          add(['dnsf'], 'The answer comes back (the resolver did the work through root, .org and example.org servers; see the DNS lesson). The router <b>caches</b> it for the record\'s TTL and answers the phone: <b>203.0.113.10</b>.', { l2: 'router > phone', l3: '192.168.1.1 > 192.168.1.23', l4: 'UDP 53 > 53211', l7: 'www.example.org A 203.0.113.10, TTL 300' }, S => S.dns.push(['www.example.org', '203.0.113.10', '300 s']));
          add(['ap', 'sw'], 'The phone opens a TCP connection: a <b>SYN</b> to 203.0.113.10 port 443 from its random port 50112. 203.0.113.10 is not in 192.168.1.0/24, so the frame is addressed to the router\'s MAC.', { l2: 'a4:83:e7:12:34:56 > router LAN MAC', l3: '192.168.1.23 > 203.0.113.10, TTL 64', l4: 'TCP 50112 > 443 [SYN]', l7: '(nothing yet)' });
          add(['rt'], 'The router removes the Wi-Fi frame and looks up 203.0.113.10: not on the LAN, so it matches the default route, the WAN interface towards the ISP. TTL 64 becomes 63.', { l2: '(removed)', l3: '192.168.1.23 > 203.0.113.10, TTL 63', l4: 'TCP 50112 > 443 [SYN]', l7: '', chg: ['l3'] });
          add(['nat', 'fw'], `<b>NAT.</b> A private source address cannot go out, so the router rewrites the source to its WAN address and picks a free public port: 192.168.1.23:50112 becomes <b>${WAN}:40001</b>. It writes this in its NAT table and fixes the IP and TCP checksums. The firewall marks the connection as NEW, started from inside: allowed.`, { l2: '(not built yet)', l3: WAN + ' > 203.0.113.10, TTL 63', l4: 'TCP 40001 > 443 [SYN]', l7: '', chg: ['l3', 'l4'] }, S => S.nat.push(['TCP', '192.168.1.23:50112', WAN + ':40001', '203.0.113.10:443', 'NEW']));
          add(['modem'], (kind.value === 'sep' ? 'Your own router sends an Ethernet frame to the ISP modem, which is in bridge mode: it does not route, it only converts the frame into the line signal (DSL, cable or fibre). Off it goes to the ISP.' : 'The modem part wraps the packet in the framing of the ISP line (for example PPP over DSL, DOCSIS on cable, or Ethernet over the fibre network) and turns it into electrical or light signals. Off it goes to the ISP.') + (cgn ? ' At the ISP, the carrier-grade NAT will rewrite the source a second time, to one of the ISP\'s public addresses.' : ''), { l2: 'ISP-line framing', l3: WAN + ' > 203.0.113.10', l4: 'TCP 40001 > 443 [SYN]', l7: '', chg: ['l2'] });
          add(['modem', 'nat', 'fw'], `The server's <b>SYN-ACK</b> comes back, addressed to ${WAN}:40001. The firewall looks it up: it matches a connection started from inside, so it is allowed (state ESTABLISHED). NAT translates the destination back: <b>${WAN}:40001 becomes 192.168.1.23:50112</b>.`, { l2: 'ISP-line framing', l3: '203.0.113.10 > 192.168.1.23', l4: 'TCP 443 > 50112 [SYN, ACK]', l7: '', chg: ['l3', 'l4'] }, S => { S.nat[0][4] = 'ESTABLISHED'; });
          add(['rt', 'sw', 'ap'], 'The router sees 192.168.1.23 is on its LAN, takes the phone\'s MAC from the ARP cache and sends a new Wi-Fi frame. The phone receives a reply that looks as if the server had talked to it directly. The phone never knew about the public address.', { l2: 'router LAN MAC > a4:83:e7:12:34:56', l3: '203.0.113.10 > 192.168.1.23', l4: 'TCP 443 > 50112 [SYN, ACK]', l7: '', chg: ['l2'] });
        }
        if (v === 'lan') {
          add(['ap', 'sw'], 'The laptop (192.168.1.40/24) wants to print to 192.168.1.80. Same network prefix, so it does <b>not</b> use the gateway. It ARPs for the printer and sends the frame straight to the printer\'s MAC.', { l2: 'aa:..:40 > aa:..:80', l3: '192.168.1.40 > 192.168.1.80', l4: 'TCP 51000 > 631 (IPP)', l7: 'print job' });
          add(['sw'], 'The switch part looks up the printer\'s MAC in its table and sends the frame only out of the printer\'s Ethernet port. The router function, NAT and modem never see this traffic, and printing would still work with the Internet line down.', { l2: 'unchanged', l3: 'unchanged, TTL too', l4: 'unchanged', l7: '' });
        }
        if (v === 'in') {
          add(['modem', 'fw', 'nat'], `A packet arrives from 192.0.2.66 to ${WAN} port 22 (SSH). The router checks its NAT table for an entry with public port 22 and this remote address. There is none: no device inside ever started this conversation.`, { l2: 'ISP-line framing', l3: '192.0.2.66 > ' + WAN, l4: 'TCP 39999 > 22 [SYN]', l7: '' });
          add(['fw'], '<b>Dropped.</b> The router does not know which of your devices it could be for, and the firewall policy is "inbound only if it is a reply". Nothing inside sees it. This is why devices behind a home router are not directly reachable from the Internet: safer, but also what makes peer-to-peer and hosting at home harder.' + (cgn ? ' With carrier-grade NAT it would already have been dropped at the ISP.' : ''), null);
        }
        if (v === 'fwd') {
          S.leases.push(['pc', '192.168.1.50', 'aa:00:00:00:00:50']);
          add(['nat'], 'You set up a <b>port forwarding</b> rule in the router\'s settings: "TCP port 25565 on the WAN side goes to 192.168.1.50 port 25565" (a game server on your PC). It is a permanent NAT entry for incoming traffic.' + (cgn ? ' <b>With carrier-grade NAT this does not help</b>: the ISP\'s NAT in front of you has no such rule, so outsiders cannot reach you at all. You would need IPv6, or ask the ISP for a public address.' : ''), null, S => S.nat.push(['TCP', '192.168.1.50:25565', WAN + ':25565', 'any', 'STATIC (forward)']));
          add(['modem', 'fw', 'nat'], cgn ? 'A friend tries to connect to your public address. The packet reaches the ISP\'s carrier-grade NAT, which has no entry for it, and is dropped there. Your router never sees it.' : `A friend connects to ${WAN}:25565. This time the table has a matching entry, so the router rewrites the destination to <b>192.168.1.50:25565</b> and lets it through.`, cgn ? null : { l2: 'ISP-line framing', l3: '192.0.2.66 > 192.168.1.50', l4: 'TCP 41000 > 25565 [SYN]', l7: '', chg: ['l3'] });
          if (!cgn) add(['rt', 'sw'], 'The router delivers it on the LAN to the PC. The PC\'s replies go out through the same entry, with the source rewritten back to ' + WAN + ':25565.', { l2: 'router > aa:..:50', l3: '192.0.2.66 > 192.168.1.50', l4: 'TCP 41000 > 25565', l7: '', chg: ['l2'] });
        }
        return F;
      }
      function render(f) {
        const sep = kind.value === 'sep', W = 900, H = f.pkt ? 400 : 330, svg = svgEl(W, H, 700);
        const on = k => f.on.includes(k);
        const blk = (k, x, y, w, hh, icon, label, sub) => box(svg, x, y, w, hh, { icon, label, sub, mono: false, fs: 11, is: 15, fill: on(k) ? '#3a2f14' : '#1b2438', stroke: on(k) ? '#ffc145' : '#3a4a6e', sw: on(k) ? 2.2 : 1.3 });
        const dev = [['\ud83d\udcf1', 'Phone', '192.168.1.23'], ['\ud83d\udcbb', 'Laptop', '192.168.1.40'], ['\ud83d\udda8\ufe0f', 'Printer', '192.168.1.80']];
        dev.forEach((d, i) => box(svg, 14, 40 + i * 92, 112, 70, { icon: d[0], label: d[1], sub: d[2], fs: 11 }));
        const bx = 170, bw = sep ? 520 : 600;
        svg.append(s('rect', { x: bx, y: 20, width: bw, height: 300, rx: 16, fill: '#11182a', stroke: '#6d93ec88', 'stroke-dasharray': '7 5' }));
        svg.append(txt(bx + 12, 38, sep ? 'Your own router' : 'The ISP box ("home router", "home gateway")', { fill: '#9fc0ff', 'font-weight': 700, 'font-size': 12 }));
        blk('ap', bx + 18, 52, 130, 62, '\ud83d\udce1', 'Wi-Fi access point', 'layer 2');
        blk('sw', bx + 18, 132, 130, 62, '\ud83d\udd00', 'Switch (LAN ports)', 'layer 2');
        blk('dhcp', bx + 18, 212, 130, 46, null, 'DHCP server', 'hands out addresses');
        blk('dnsf', bx + 18, 264, 130, 46, null, 'DNS forwarder', 'cache');
        blk('rt', bx + 180, 92, 140, 120, '\ud83e\udded', 'Router core', 'layer 3');
        svg.append(txt(bx + 250, 226, 'LAN 192.168.1.1', { 'text-anchor': 'middle', 'font-size': 9.5, class: 'mono' }), txt(bx + 250, 240, 'WAN ' + f.WAN, { 'text-anchor': 'middle', 'font-size': 9.5, class: 'mono' }));
        blk('nat', bx + 352, 72, 120, 66, null, 'NAT', 'private / public');
        blk('fw', bx + 352, 160, 120, 66, null, 'Firewall', 'replies only');
        const ln = (a, c) => line(svg, a, { c: c ? '#ffc145' : '#4a5a80', w: c ? 3 : 2 });
        dev.forEach((d, i) => ln([[126, 75 + i * 92], [bx + 18, i === 0 ? 83 : 163]], i === 0 ? on('ap') : on('sw')));
        ln([[bx + 83, 114], [bx + 83, 132]], on('ap') && on('sw'));
        ln([[bx + 148, 163], [bx + 180, 163]], on('sw') && on('rt'));
        ln([[bx + 148, 235], [bx + 164, 235], [bx + 164, 190], [bx + 180, 190]], on('dhcp') || on('dnsf'));
        ln([[bx + 148, 287], [bx + 164, 287], [bx + 164, 235]], on('dnsf'));
        ln([[bx + 320, 120], [bx + 352, 105]], on('nat'));
        ln([[bx + 320, 180], [bx + 352, 193]], on('fw'));
        if (sep) {
          ln([[bx + 472, 150], [bx + bw + 30, 150]], on('modem'));
          svg.append(s('rect', { x: bx + bw + 30, y: 110, width: 150, height: 120, rx: 14, fill: '#11182a', stroke: '#6d93ec88', 'stroke-dasharray': '7 5' }));
          svg.append(txt(bx + bw + 40, 128, 'ISP modem (bridge mode)', { fill: '#9fc0ff', 'font-size': 10.5, 'font-weight': 700 }));
          blk('modem', bx + bw + 42, 140, 126, 74, '\ud83d\udd0c', 'Modem / ONT', 'layers 1-2');
          ln([[bx + bw + 168, 177], [W - 6, 177]], on('modem'));
        } else {
          blk('modem', bx + bw - 112, 108, 98, 84, '\ud83d\udd0c', 'Modem / ONT', 'layers 1-2');
          ln([[bx + 472, 150], [bx + bw - 112, 150]], on('modem'));
          ln([[bx + bw - 14, 150], [W - 6, 150]], on('modem'));
        }
        svg.append(txt(W - 8, sep ? 168 : 141, 'line to the ISP', { 'text-anchor': 'end', 'font-size': 10 }));
        svg.append(txt(bx + 12, 312, 'LAN side: private, 192.168.1.0/24', { 'font-size': 10, fill: '#7ea6ff' }), txt(bx + bw - 12, 312, 'WAN side: ' + f.WAN, { 'font-size': 10, fill: '#7ea6ff', 'text-anchor': 'end' }));
        if (f.pkt) {
          const y = 334, parts = [['Link', 'l2', '#4f8cff'], ['IP', 'l3', '#38c793'], ['UDP / TCP', 'l4', '#ffc145'], ['Content', 'l7', '#ff7a59']], wds = [200, 230, 190, 250];
          let x = 14;
          parts.forEach(([n, k, c], i) => {
            const ch = f.pkt.chg && f.pkt.chg.includes(k);
            svg.append(s('rect', { x, y, width: wds[i] - 6, height: 58, rx: 6, fill: ch ? '#ffc14533' : c + '18', stroke: ch ? '#ffc145' : c + '99' }));
            svg.append(txt(x + 8, y + 16, n + (ch ? '  (changed)' : ''), { fill: c, 'font-size': 10, 'font-weight': 700 }));
            const t = f.pkt[k] || '', max = Math.floor((wds[i] - 20) / 6.1);
            const lines = []; let cur = '';
            t.split(' ').forEach(wd => { if ((cur + ' ' + wd).trim().length > max) { lines.push(cur); cur = wd; } else cur = (cur + ' ' + wd).trim(); }); if (cur) lines.push(cur);
            lines.slice(0, 2).forEach((l, j) => svg.append(txt(x + 8, y + 33 + j * 14, l, { class: 'mono', 'font-size': 10, fill: ch ? '#ffe39a' : '#e6ebf5' })));
            x += wds[i];
          });
        }
        return svg;
      }
      function tables(S) {
        return h('div', { class: 'twocol', style: { marginTop: '10px' } },
          h('div', { class: 'devcard' }, h('h5', null, 'DHCP leases'), NET.table(['device', 'IP', 'MAC'], S.leases)),
          h('div', { class: 'devcard' }, h('h5', null, 'NAT / connection table'), S.nat.length ? NET.table(['proto', 'inside', 'public', 'remote', 'state'], S.nat) : h('p', { class: 'cap' }, 'empty: no connection to the outside yet')),
          h('div', { class: 'devcard' }, h('h5', null, 'ARP cache'), NET.table(['IP', 'MAC'], S.arp)),
          h('div', { class: 'devcard' }, h('h5', null, 'DNS cache'), S.dns.length ? NET.table(['name', 'address', 'TTL'], S.dns) : h('p', { class: 'cap' }, 'empty')));
      }
      function load() {
        if (P) P.destroy(); NET.clear(pb);
        const host = h('div', { class: 'scroll-x' }), th = h('div'); NET.clear(L.stage); L.stage.append(host, h('p', { class: 'cap' }, 'Yellow = the part of the box doing the work in this step, and the header fields it changed.'), th);
        P = NET.Player(pb, { render: (f, i) => { NET.clear(host); host.append(render(f)); NET.clear(th); th.append(tables(f.S)); NET.msg(L.explain, SC[sc.value] + ' \u00b7 step ' + (i + 1), f.msg); } });
        P.load(frames());
      }
      load();
      return { destroy() { if (P) P.destroy(); } };
    }
  });

  // =====================================================================
  // 8. Where IP addresses come from
  // =====================================================================
  NET.register({
    id: 'f-ipaddr', cat: 'found', icon: '🔢', title: 'IP addresses: structure, rules and who hands them out',
    desc: 'How a 32-bit address splits into network and host parts, which ranges are special (private, CGNAT, loopback, link-local), and how a block travels from IANA to a regional registry, to an ISP, to your router and finally to your phone. Includes an address calculator and IPv6.',
    tags: 'basics fundamentals ip address ipv4 ipv6 cidr prefix subnet mask network broadcast host private public rfc1918 cgnat 100.64 loopback link-local 169.254 iana rir ripe ncc lir isp aggregation exhaustion dhcp slaac',
    theory: `<p><b>Special-purpose ranges</b> (IANA registry, RFCs 1918, 6598, 3927, 5737, 6890): <code>10.0.0.0/8</code>, <code>172.16.0.0/12</code>, <code>192.168.0.0/16</code> private; <code>100.64.0.0/10</code> shared address space for carrier-grade NAT; <code>127.0.0.0/8</code> loopback (this host); <code>169.254.0.0/16</code> link-local (self-assigned when DHCP fails, never forwarded by routers); <code>192.0.2.0/24</code>, <code>198.51.100.0/24</code>, <code>203.0.113.0/24</code> reserved for documentation (this site uses them for its examples); <code>224.0.0.0/4</code> multicast; <code>240.0.0.0/4</code> reserved; <code>255.255.255.255</code> limited broadcast.</p>
      <p><b>Network and broadcast addresses.</b> In a subnet, the all-zeros host part names the network itself and the all-ones host part is the subnet's broadcast address, so a /24 has 254 usable host addresses. (Point-to-point /31 links are an exception and use both.)</p>
      <p><b>Exhaustion.</b> IANA handed out its last free /8 blocks to the five RIRs in 2011. RIPE NCC, the registry for Europe and the Middle East, made its last ordinary IPv4 allocation in November 2019 and now runs a waiting list for recovered addresses. That scarcity is why NAT and carrier-grade NAT are everywhere, and why IPv6 exists.</p>
      <p><b>IPv6.</b> 128-bit addresses written in hexadecimal groups (<code>2001:db8:4a2b:1::23</code>; <code>::</code> means a run of zero groups). A site typically receives a /48 or /56, each LAN is a /64, and a device builds the last 64 bits itself (SLAAC) or gets them by DHCPv6. With so many addresses there is no need for NAT.</p>
      <p>Book reference: section 5.6.2 (IP addresses, prefixes, subnets, CIDR, NAT) and 5.6.3 (IPv6).</p>`,
    mount(el) {
      const L = NET.lesson(el, this, {
        intro: `<h3>An address is a number with two parts</h3>
          <p>An IPv4 address is a 32-bit number, written as four bytes in decimal: <code>192.168.1.23</code>. The first part of it, the ${T('prefix')}, names a network; the rest numbers an interface inside that network. Where the split falls is written after a slash: <code>192.168.1.0/24</code> means "the first 24 bits are the network, the last 8 bits are free for hosts", which gives 2<sup>8</sup> = 256 addresses. An older notation writes the same thing as a <b>mask</b>, 255.255.255.0: ones over the network bits, zeros over the host bits.</p>
          <div class="keyidea"><b>Key idea.</b> Addresses are <b>hierarchical, not geographic</b>. An address says which organisation's block it belongs to, not where on Earth the device is. Because every block sits inside a bigger block, a router far away needs only one entry for a whole ISP instead of one per customer. That is what keeps the Internet's routing tables at about a million entries rather than billions.</div>
          <h3>Who decides which address you get?</h3>
          <p>Nobody picks an address at random. Public addresses are delegated down a chain, each level receiving a block from the level above and cutting it into smaller blocks:</p>
          <ol><li><b>IANA</b> manages the whole address space and gives large blocks to five ${T('rir', 'regional Internet registries')}: RIPE NCC (Europe, Middle East, parts of Central Asia), ARIN, APNIC, LACNIC, AFRINIC.</li>
          <li><b>The RIR</b> allocates blocks to its members, mainly ISPs and large organisations ("local Internet registries").</li>
          <li><b>The ISP</b> announces its block to the rest of the Internet with BGP, and gives each customer one address (or a small block) from it, usually automatically by DHCP.</li>
          <li><b>Your home router</b> receives that one public address on its WAN side, and runs its own DHCP server to give your devices ${T('privip', 'private addresses')}, which ${T('nat', 'NAT')} hides behind the public one.</li></ol>
          <div class="pitfall"><b>Rules that trip people up.</b> 1. A private address like 192.168.1.23 is not unique: millions of homes use it at the same time, which is exactly why it cannot appear on the public Internet. 2. A device does not "own" an address: it is leased to the interface for as long as it stays on that network. 3. Moving to another network (from Wi-Fi to 4G, from home to the university) gives you a different address, because the address must belong to the block of the network you are on.</div>
          <p>Use the calculator to take any address apart, and the allocation view to follow a block down the chain.</p>`,
        quiz: [
          { q: 'How many usable host addresses does 192.168.1.0/26 have?', opts: ['64', '62', '26'], a: 1, why: '32 − 26 = 6 host bits, so 2⁶ = 64 addresses, minus the network address (.0) and the broadcast address (.63) = 62.' },
          { q: 'Your laptop shows the address 169.254.37.12. What most likely happened?', opts: ['It got a public address', 'DHCP did not answer, so it gave itself a link-local address', 'It is behind carrier-grade NAT'], a: 1, why: '169.254.0.0/16 is link-local: hosts pick one themselves when no DHCP server answers. It only works on the local link, so this usually means "no Internet".' },
          { q: 'Why can a router in Japan use a single entry for all customers of a Belgian ISP?', opts: ['Because all Belgian addresses start with the same number', 'Because the ISP\'s customers all get addresses from the ISP\'s block, which is announced as one prefix', 'Because routers in Japan use DNS instead'], a: 1, why: 'Addresses are hierarchical by organisation: the ISP announces its aggregate prefix with BGP, and the router in Japan only needs that one route. Country has nothing to do with it.' }
        ],
        see: [['subnet', 'more subnet calculations and splitting a block'], ['nat', 'how the private addresses share one public address'], ['f-scales', 'how BGP announces these blocks between ISPs'], ['lpm', 'how routers choose between nested blocks']]
      });
      const view = NET.select([['calc', 'View 1 · Address calculator'], ['chain', 'View 2 · From IANA to your phone'], ['v6', 'View 3 · IPv6 address anatomy']], 'calc', () => draw());
      const g = h('div', { class: 'group' });
      L.controls.append(h('div', { class: 'group' }, NET.field('View', view, 'Choose what to explore')), g);
      const toInt = a => a.split('.').reduce((x, y) => x * 256 + (+y), 0) >>> 0;
      const toIP = n => [24, 16, 8, 0].map(sh => (n >>> sh) & 255).join('.');
      const okIP = a => /^\d{1,3}(\.\d{1,3}){3}$/.test(a) && a.split('.').every(x => +x <= 255);
      const RANGES = [
        ['0.0.0.0/8', 'This network ("no address yet", used as a source by DHCP)', '#8592ad'], ['10.0.0.0/8', 'Private (RFC 1918): free for any internal network, not routed on the Internet', '#38c793'], ['100.64.0.0/10', 'Shared address space (RFC 6598): customers behind an ISP\'s carrier-grade NAT', '#ffc145'], ['127.0.0.0/8', 'Loopback: this very host. 127.0.0.1 never leaves the machine', '#c77dff'], ['169.254.0.0/16', 'Link-local (RFC 3927): self-assigned when DHCP fails, never forwarded', '#ff9f43'], ['172.16.0.0/12', 'Private (RFC 1918)', '#38c793'], ['192.0.2.0/24', 'Documentation (TEST-NET-1): for examples, never used for real', '#9fc0ff'], ['192.168.0.0/16', 'Private (RFC 1918): what most home routers use', '#38c793'], ['198.51.100.0/24', 'Documentation (TEST-NET-2)', '#9fc0ff'], ['203.0.113.0/24', 'Documentation (TEST-NET-3)', '#9fc0ff'], ['224.0.0.0/4', 'Multicast: one sender, a group of receivers', '#ff7a59'], ['240.0.0.0/4', 'Reserved for future use', '#8592ad'], ['255.255.255.255/32', 'Limited broadcast: everyone on this link', '#ff5d6c']
      ];
      const inR = (n, r) => { const [a, l] = r.split('/'); const m = +l ? (0xffffffff << (32 - l)) >>> 0 : 0; return ((n & m) >>> 0) === ((toInt(a) & m) >>> 0); };
      const C = { ip: '192.168.1.23', len: 24 };
      function calc() {
        NET.clear(g);
        const ip = NET.input(C.ip, { type: 'text', style: { width: '130px' } });
        const len = NET.input(C.len, { type: 'range', min: 0, max: 32, style: { width: '160px' } });
        const lv = h('b', { class: 'mono' }, '/' + C.len);
        ip.addEventListener('change', () => { if (okIP(ip.value.trim())) C.ip = ip.value.trim(); renderCalc(); });
        len.addEventListener('input', () => { C.len = +len.value; lv.textContent = '/' + C.len; renderCalc(); });
        g.append(NET.field('Address', ip, 'Type any IPv4 address'), NET.field('Prefix length', h('span', { style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } }, len, lv), 'Drag to move the network/host boundary'),
          ...[['192.168.1.23', 24], ['100.64.12.34', 10], ['169.254.37.12', 16], ['8.8.8.8', 24], ['10.20.30.40', 8]].map(([a, l]) => NET.btn(a, 'Try ' + a + '/' + l, () => { C.ip = a; C.len = l; ip.value = a; len.value = l; lv.textContent = '/' + l; renderCalc(); })));
        renderCalc();
      }
      function renderCalc() {
        const n = toInt(C.ip), l = C.len, m = l ? (0xffffffff << (32 - l)) >>> 0 : 0, net = (n & m) >>> 0, bc = (net | (~m >>> 0)) >>> 0, size = 2 ** (32 - l);
        const W = 860, H = 210, svg = svgEl(W, H, 640), X0 = 20, cw = 25.5;
        const bits = NET.bin(n, 32);
        for (let i = 0; i < 32; i++) {
          const x = X0 + i * cw + Math.floor(i / 8) * 6, isNet = i < l;
          svg.append(s('rect', { x, y: 34, width: cw - 3, height: 32, rx: 4, fill: isNet ? '#ffc14533' : '#4f8cff22', stroke: isNet ? '#ffc145' : '#4f8cff88' }));
          svg.append(txt(x + (cw - 3) / 2, 55, bits[i], { 'text-anchor': 'middle', class: 'mono', 'font-size': 13, fill: isNet ? '#ffe39a' : '#cfe0ff', 'font-weight': 700 }));
        }
        C.ip.split('.').forEach((b, i) => svg.append(txt(X0 + i * (8 * cw + 6) + 4 * cw, 24, b + '  (byte ' + (i + 1) + ')', { 'text-anchor': 'middle', 'font-size': 11, fill: '#e6ebf5' })));
        const bx = X0 + l * cw + Math.floor(Math.max(l - 1, 0) / 8) * 6 - 2;
        if (l > 0 && l < 32) svg.append(s('line', { x1: bx, y1: 28, x2: bx, y2: 76, stroke: '#ff9f43', 'stroke-width': 2.5 }));
        svg.append(txt(X0, 92, `network part: ${l} bits`, { fill: '#ffc145', 'font-size': 11 }), txt(W - 20, 92, `host part: ${32 - l} bits`, { fill: '#9fc0ff', 'font-size': 11, 'text-anchor': 'end' }));
        const rows = [['Network address', toIP(net) + '/' + l], ['Mask', toIP(m)], ['First / last host', l >= 31 ? (l === 32 ? 'single address' : toIP(net) + ' – ' + toIP(bc) + ' (point-to-point /31)') : toIP(net + 1) + ' – ' + toIP(bc - 1)], ['Broadcast', l >= 31 ? '(none)' : toIP(bc)], ['Addresses in block', size.toLocaleString('en') + (l < 31 ? ' (' + (size - 2).toLocaleString('en') + ' usable hosts)' : '')]];
        rows.forEach(([k, v], i) => { const y = 116 + i * 18; svg.append(txt(X0, y, k, { 'font-size': 11 }), txt(X0 + 150, y, v, { class: 'mono', 'font-size': 12, fill: '#e6ebf5' })); });
        const hit = RANGES.filter(r => inR(n, r[0])).sort((a, b) => +b[0].split('/')[1] - +a[0].split('/')[1])[0];
        const cat = hit || ['public', 'Public unicast: unique on the Internet, allocated by a registry to an organisation and routed globally', '#4f8cff'];
        svg.append(s('rect', { x: 520, y: 104, width: 320, height: 92, rx: 10, fill: cat[2] + '1c', stroke: cat[2] }));
        svg.append(txt(532, 124, hit ? 'Special range ' + hit[0] : 'Not in any special range', { fill: cat[2], 'font-weight': 700, 'font-size': 12 }));
        const words = cat[1].split(' '); let line1 = '', lines = [];
        words.forEach(w => { if ((line1 + ' ' + w).length > 48) { lines.push(line1); line1 = w; } else line1 = (line1 + ' ' + w).trim(); }); lines.push(line1);
        lines.slice(0, 4).forEach((t, i) => svg.append(txt(532, 142 + i * 15, t, { 'font-size': 11, fill: '#e6ebf5' })));
        NET.clear(L.stage);
        L.stage.append(h('div', { class: 'scroll-x' }, svg), h('p', { class: 'cap' }, 'Yellow bits name the network, blue bits number the hosts inside it. Drag the prefix length: a longer prefix means a smaller block.'),
          h('div', { class: 'devcard' }, h('h5', null, 'Special-purpose ranges to know'), NET.table(['range', 'meaning'], RANGES.map(r => [r[0], r[1]]))));
        NET.msg(L.explain, C.ip + '/' + l, `With a /${l} prefix, the first ${l} bits are fixed and the remaining ${32 - l} bits can vary, so the block holds 2<sup>${32 - l}</sup> = ${size.toLocaleString('en')} addresses, from <code>${toIP(net)}</code> to <code>${toIP(bc)}</code>. Two hosts are on the same subnet exactly when their first ${l} bits are equal. ` + (hit ? `This address falls in <b>${hit[0]}</b>: ${hit[1]}.` : 'This is a public address.'));
      }
      // ---------- chain view ----------
      const CHAIN = [
        { k: 'iana', icon: '🌐', who: 'IANA', blk: '0.0.0.0/0 (all 4.3 billion IPv4 addresses)', txt: 'IANA (operated under ICANN) keeps the master registry. It handed the unicast space to the regional registries in /8 blocks (16.7 million addresses each); the last free ones went out in 2011. It also keeps the special-purpose registry: private, documentation, loopback…', who2: 'Global' },
        { k: 'rir', icon: '🇪🇺', who: 'RIPE NCC (regional registry)', blk: 'many blocks, e.g. a /8', txt: 'One of five RIRs. Members (ISPs, hosting companies, universities, large firms) apply for space and pay a membership fee. Since its free pool ran out in November 2019, new members can only get small amounts recovered from others, from a waiting list, or buy addresses on a transfer market. IPv6 space, by contrast, is plentiful.', who2: 'Europe, Middle East, parts of Central Asia' },
        { k: 'isp', icon: '🏢', who: 'Your ISP (example)', blk: '198.51.0.0/16 (illustrative)', txt: 'The ISP announces its whole block to the world with BGP as <b>one route</b>, so routers everywhere send anything inside it towards this ISP. Internally it splits the block per region, per POP, per customer type. It also has its own AS number.', who2: 'Belgium, but the address does not say so' },
        { k: 'pool', icon: '🖊️', who: 'A customer pool at one POP', blk: '198.51.100.0/24', txt: 'A pool used by the DHCP servers of one access network. Addresses are leased: your router may keep the same one for months, or get a new one after a restart, depending on the ISP. Business customers often pay for a fixed address or a small block such as a /29.', who2: 'One region of the ISP' },
        { k: 'wan', icon: '📶', who: 'Your home router, WAN side', blk: '198.51.100.77/32', txt: 'One public address for the whole home. With carrier-grade NAT it would instead be something like 100.64.12.34, and the public address would sit at the ISP, shared with other customers.', who2: 'Your home' },
        { k: 'lan', icon: '🏠', who: 'Your home LAN', blk: '192.168.1.0/24 (private)', txt: 'The router picks this range itself; no registry is involved, because private ranges may be reused by everybody. Its DHCP server leases addresses from it. NAT translates between this range and the one public address.', who2: 'Your home' },
        { k: 'phone', icon: '📱', who: 'Your phone', blk: '192.168.1.23/24', txt: 'Leased for 24 hours by the router\'s DHCP server, together with the gateway 192.168.1.1 and DNS servers. On 4G the same phone would get a completely different address from the mobile operator, often behind carrier-grade NAT too.', who2: 'One interface' }
      ];
      let cSel = 0;
      function chain() {
        NET.clear(g);
        g.append(NET.btn('▲ Up a level', 'Go to the level that delegated this block', () => { cSel = Math.max(0, cSel - 1); renderChain(); }), NET.btn('▼ Down a level', 'Follow the block down to the next level', () => { cSel = Math.min(CHAIN.length - 1, cSel + 1); renderChain(); }));
        renderChain();
      }
      function renderChain() {
        const W = 860, rh = 50, H = CHAIN.length * rh + 30, svg = svgEl(W, H, 620);
        CHAIN.forEach((c, i) => {
          const ind = i * 34, y = 10 + i * rh, cur = i === cSel, pr = i === 5;
          const gg = s('g', { style: { cursor: 'pointer' } });
          gg.append(s('rect', { x: 20 + ind, y, width: W - 40 - ind, height: rh - 8, rx: 9, fill: cur ? '#22325a' : pr ? '#1d3a3044' : '#151d30', stroke: cur ? '#6d93ec' : pr ? '#2f7d5f' : '#2c3856', 'stroke-width': cur ? 2 : 1 }));
          gg.append(txt(34 + ind, y + 26, c.icon, { 'font-size': 16 }), txt(60 + ind, y + 18, c.who, { fill: '#e6ebf5', 'font-weight': 600, 'font-size': 12 }), txt(60 + ind, y + 33, c.who2, { 'font-size': 10 }), txt(W - 34, y + 26, c.blk, { 'text-anchor': 'end', class: 'mono', fill: pr ? '#7fe0b5' : '#ffc145', 'font-size': 12 }));
          if (i) svg.append(s('path', { d: `M${20 + ind - 18} ${y - 8} v${rh / 2 - 2} h14`, stroke: '#4a5a80', fill: 'none', 'stroke-width': 2 }));
          if (i === 5) gg.append(txt(W - 34, y - 2, 'private: no registry, NAT at the router above', { 'text-anchor': 'end', 'font-size': 9.5, fill: '#7fe0b5' }));
          gg.addEventListener('click', () => { cSel = i; renderChain(); });
          svg.append(gg);
        });
        NET.clear(L.stage);
        L.stage.append(h('div', { class: 'scroll-x' }, svg), h('p', { class: 'cap' }, 'Each level receives a block from the one above and cuts it smaller. Click a level. Numbers below the RIR are illustrative (documentation ranges).'));
        const c = CHAIN[cSel];
        NET.msg(L.explain, c.who + ' · ' + c.blk, c.txt);
      }
      // ---------- IPv6 ----------
      function v6() {
        NET.clear(g);
        const W = 860, H = 260, svg = svgEl(W, H, 640);
        const parts = [['2001:0db8:4a2b', 48, 'Global routing prefix (/48)', 'given to your ISP by the RIR, then a /48 or /56 to your home', '#ffc145'], ['00:01', 16, 'Subnet ID (bits 49–64)', 'your router numbers its LANs: up to 256 with a /56, 65,536 with a /48', '#ff9f43'], ['0000:0000:0000:0023', 64, 'Interface ID (64 bits)', 'chosen by the device itself (SLAAC, often random for privacy) or by DHCPv6', '#4f8cff']];
        let x = 20; const tw = W - 40;
        svg.append(txt(20, 22, 'Full form:  2001:0db8:4a2b:0001:0000:0000:0000:0023', { class: 'mono', 'font-size': 13, fill: '#e6ebf5' }), txt(20, 42, 'Short form: 2001:db8:4a2b:1::23   (leading zeros dropped, :: = one run of zero groups)', { class: 'mono', 'font-size': 12, fill: '#9fc0ff' }));
        parts.forEach(([v, b, n, d, c]) => {
          const w = tw * b / 128;
          svg.append(s('rect', { x, y: 62, width: w - 4, height: 46, rx: 7, fill: c + '22', stroke: c }));
          svg.append(txt(x + 8, 81, n, { fill: c, 'font-weight': 700, 'font-size': 11 }), txt(x + 8, 99, v, { class: 'mono', 'font-size': 11.5, fill: '#e6ebf5' }));
          x += w;
        });
        svg.append(txt(20, 128, '← network part: first 64 bits (a /64 is one LAN) →', { 'font-size': 10.5, fill: '#ffc145' }), txt(W - 20, 128, '← host part: 64 bits →', { 'font-size': 10.5, fill: '#9fc0ff', 'text-anchor': 'end' }));
        parts.forEach(([, , n, d, c], i) => svg.append(txt(20, 156 + i * 20, '● ' + n + ': ' + d, { 'font-size': 11, fill: c })));
        svg.append(txt(20, 228, 'One home /56 holds 2⁷² addresses, more than the whole IPv4 Internet many times over: no NAT needed.', { 'font-size': 11, fill: '#e6ebf5' }), txt(20, 246, 'Special: ::1 loopback, fe80::/10 link-local (every interface has one), fc00::/7 unique local (private), 2001:db8::/32 documentation.', { 'font-size': 10.5 }));
        NET.clear(L.stage); L.stage.append(h('div', { class: 'scroll-x' }, svg));
        NET.msg(L.explain, 'IPv6: the same idea, far more bits', 'The structure is the same as IPv4 (a prefix for the network, the rest for the interface), but with 128 bits the split is standardised: 64 bits of network, 64 bits of interface. Your router gets a whole prefix from the ISP and announces a /64 on the LAN in router advertisements; each device builds its own address in it. The firewall in the home router still blocks unsolicited incoming connections, but no address translation is needed, so peer-to-peer connections become much easier.');
      }
      function draw() { const v = view.value; if (v === 'calc') calc(); else if (v === 'chain') chain(); else v6(); }
      draw();
    }
  });
})();
