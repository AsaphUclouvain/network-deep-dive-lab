/* network.js — Layer 3: subnetting, longest prefix match, link state (Dijkstra), distance vector, fragmentation, NAT, traceroute */
(function () {
  'use strict';
  const { h, s, clear } = NET;
  const i2ip = NET.intToIp, ip2i = NET.ipToInt;
  const maskOf = p => p === 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0;
  const bin32 = v => NET.bin(v >>> 0, 32).replace(/(.{8})(?!$)/g, '$1.');

  // ---------- 1. Subnetting ----------
  NET.register({
    id: 'subnet', cat: 'l3', icon: '🧮', title: 'IPv4 addresses & subnetting',
    desc: 'Type an address and a prefix length. See the network/host split bit by bit, the broadcast address, the usable range, and split a block into equal subnets.',
    tags: 'ipv4 cidr prefix subnet mask network address broadcast hosts private classful /24 subnetting',
    theory: '<p>An IPv4 address is 32 bits, written as four decimal bytes. <b>CIDR</b> notation <code>a.b.c.d/p</code> says the first p bits are the <b>network</b> part, the rest identify the <b>host</b>. The <b>mask</b> has p ones followed by zeros.</p><p>Network address = address AND mask (all host bits 0). Broadcast = all host bits 1. Usable hosts = 2<sup>32−p</sup> − 2 (except /31 point-to-point links and /32 single hosts).</p><p><b>Subnetting</b>: borrow host bits to cut one block into 2<sup>k</sup> smaller ones. <b>Private ranges</b> (not routed on the Internet, used behind NAT): 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16.</p><p>Historically addresses were split into classes A (/8), B (/16), C (/24). CIDR replaced that in 1993 to slow the exhaustion of the address space and shrink routing tables.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const ipIn = NET.input('192.168.10.77', { style: { width: '140px' } });
      const pS = NET.slider('Prefix /p', 0, 32, 1, 26, 'How many leading bits are the network part.', () => draw());
      const kS = NET.slider('Split into 2^k subnets', 0, 4, 1, 2, 'Borrow k host bits to cut this network into 2^k equal subnets.', () => draw());
      ipIn.addEventListener('input', draw);
      L.controls.append(h('div', { class: 'group' }, NET.field('Address', ipIn, 'Any IPv4 address in dotted decimal.'), pS, kS));
      const out = h('div'); L.stage.append(out);
      function draw() {
        const ok = /^\d{1,3}(\.\d{1,3}){3}$/.test(ipIn.value) && ipIn.value.split('.').every(x => +x < 256);
        if (!ok) { clear(out).append(h('p', { class: 'bad' }, 'Not a valid IPv4 address.')); return; }
        const ip = ip2i(ipIn.value), p = pS.value, m = maskOf(p), net = (ip & m) >>> 0, bc = (net | (~m >>> 0)) >>> 0;
        const hosts = p >= 31 ? (p === 31 ? 2 : 1) : Math.pow(2, 32 - p) - 2;
        // bit strip
        const W = 760, svg = s('svg', { viewBox: `0 0 ${W} 96`, class: 'diagram', style: { minWidth: '620px' } });
        const bw = 21, x0 = 22;
        for (let i = 0; i < 32; i++) {
          const b = (ip >>> (31 - i)) & 1, x = x0 + i * bw + Math.floor(i / 8) * 6, isNet = i < p;
          svg.append(s('rect', { x, y: 26, width: bw - 2, height: 28, rx: 4, fill: isNet ? '#1f4a8a' : '#1f5c45', stroke: i === p - 1 ? '#ffd166' : 'none' }), s('text', { x: x + bw / 2 - 1, y: 45, 'text-anchor': 'middle', 'font-size': 13, fill: '#fff', class: 'mono' }, b));
        }
        for (let k = 0; k < 4; k++) svg.appendChild(s('text', { x: x0 + k * (8 * bw + 6) + 4 * bw, y: 18, 'text-anchor': 'middle', 'font-size': 12, fill: '#cfd8ee', class: 'mono' }, (ip >>> (24 - 8 * k)) & 255));
        const px = x0 + p * bw + Math.floor(Math.max(0, p - 1) / 8) * 6 - 1;
        if (p > 0 && p < 32) svg.appendChild(s('line', { x1: px, x2: px, y1: 20, y2: 62, stroke: '#ffd166', 'stroke-width': 2 }));
        svg.append(s('text', { x: x0, y: 80, 'font-size': 11, fill: '#8fb3ff' }, `network part: ${p} bits`), s('text', { x: W - 20, y: 80, 'text-anchor': 'end', 'font-size': 11, fill: '#6fe0b0' }, `host part: ${32 - p} bits`));
        const priv = [['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16], ['100.64.0.0', 10], ['127.0.0.0', 8]].find(([n, q]) => ((ip & maskOf(q)) >>> 0) === ip2i(n));
        const k = Math.min(kS.value, 32 - p), sp = p + k;
        const subs = []; for (let i = 0; i < Math.pow(2, k); i++) { const sn = (net + i * Math.pow(2, 32 - sp)) >>> 0; const sb = (sn + Math.pow(2, 32 - sp) - 1) >>> 0; subs.push([`${i2ip(sn)}/${sp}`, sp >= 31 ? '—' : `${i2ip(sn + 1)} – ${i2ip(sb - 1)}`, i2ip(sb), sp >= 31 ? (sp === 31 ? 2 : 1) : Math.pow(2, 32 - sp) - 2]); }
        clear(out).append(svg, h('div', { class: 'row2' }, NET.table(['', 'Decimal', 'Binary'], [
          ['Address', i2ip(ip), bin32(ip)], ['Mask /' + p, i2ip(m), bin32(m)], ['Network (AND)', i2ip(net), bin32(net)], ['Broadcast', i2ip(bc), bin32(bc)], ['First usable', p >= 31 ? '—' : i2ip(net + 1), ''], ['Last usable', p >= 31 ? '—' : i2ip(bc - 1), ''], ['Usable hosts', hosts.toLocaleString('en-US'), '']], (ri, ci) => ci === 2 ? 'mono' : ''),
          h('div', null, h('h5', { class: 'sub' }, `${Math.pow(2, k)} subnet${k ? 's' : ''} of /${sp}` + (k ? ` (borrowed ${k} host bit${k > 1 ? 's' : ''})` : '')), NET.table(['Subnet', 'Usable range', 'Broadcast', 'Hosts'], subs.slice(0, 16), (ri) => ((ip & maskOf(sp)) >>> 0) === ip2i(subs[ri][0].split('/')[0]) ? 'hi' : ''))));
        NET.msg(L.explain, `${i2ip(ip)}/${p}`, `The mask has ${p} ones. ANDing the address with the mask clears the host bits and gives the network <b>${i2ip(net)}/${p}</b>. Setting all host bits to 1 gives the broadcast <b>${i2ip(bc)}</b>. ${priv ? `This address is in the <b>${priv[0]}/${priv[1]}</b> range, which ${priv[0] === '127.0.0.0' ? 'is loopback (the machine itself)' : priv[0] === '100.64.0.0' ? 'is shared address space used by ISPs for carrier-grade NAT' : 'is private: it must go through NAT to reach the Internet'}.` : 'This is a public address range.'} The highlighted subnet contains your address.`);
      }
      draw();
    }
  });

  // ---------- 2. Longest prefix match ----------
  NET.register({
    id: 'lpm', cat: 'l3', icon: '🎯', title: 'Router forwarding: longest prefix match',
    desc: 'A router’s forwarding table with overlapping routes. Type a destination and watch it compared against every prefix bit by bit. The most specific match wins.',
    tags: 'forwarding table routing table longest prefix match default route next hop interface cidr aggregation',
    theory: '<p>A router does not know every address. Its <b>forwarding table</b> lists prefixes with a next hop and an outgoing interface. Several prefixes can match the same destination (e.g. a /16 and a more specific /24). The rule: <b>the longest matching prefix wins</b>, because it is the most specific information.</p><p>The <b>default route</b> 0.0.0.0/0 matches everything, so it is used when nothing else does.</p><p>This lets ISPs <b>aggregate</b> many customers into one short prefix, while still allowing exceptions. Real routers do the lookup in hardware (TCAM or tries) hundreds of millions of times per second.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const T = [['0.0.0.0/0', '198.51.100.1', 'eth0 (to the ISP)'], ['10.0.0.0/8', '10.255.0.1', 'eth1'], ['10.20.0.0/16', '10.20.0.1', 'eth2'], ['10.20.30.0/24', 'direct', 'eth3 (attached LAN)'], ['10.20.30.128/25', '10.20.30.2', 'eth4'], ['203.0.113.0/24', '192.0.2.9', 'eth5']];
      const dIn = NET.input('10.20.30.200', { style: { width: '140px' } });
      dIn.addEventListener('input', draw);
      const ex = ['10.20.30.200', '10.20.30.5', '10.20.99.1', '10.1.2.3', '8.8.8.8', '203.0.113.10'];
      L.controls.append(h('div', { class: 'group' }, NET.field('Destination IP', dIn, 'The destination address of an incoming packet.'), ...ex.map(e => NET.btn(e, 'Try destination ' + e, () => { dIn.value = e; draw(); }))));
      const out = h('div'); L.stage.append(out);
      function draw() {
        if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(dIn.value)) return;
        const d = ip2i(dIn.value); let best = -1, bl = -1;
        const rows = T.map(([pfx, nh, ifc], i) => { const [n, p] = pfx.split('/'); const m = maskOf(+p); const match = ((d & m) >>> 0) === ip2i(n); if (match && +p > bl) { bl = +p; best = i; } return { pfx, nh, ifc, p: +p, n: ip2i(n), match }; });
        const box = h('div', { class: 'lpm' });
        const bitsRow = (v, p, cls) => { const r = h('span', { class: 'mono lbits' }); for (let i = 0; i < 32; i++) { r.appendChild(h('span', { class: i < p ? cls : 'lfaint' }, (v >>> (31 - i)) & 1)); if (i % 8 === 7 && i < 31) r.appendChild(document.createTextNode(' ')); } return r; };
        box.append(h('div', { class: 'lrow head' }, h('span', null, 'Destination'), bitsRow(d, 32, 'lnet'), h('span')));
        rows.forEach((r, i) => {
          let first = -1; for (let k = 0; k < r.p; k++) if (((d ^ r.n) >>> (31 - k)) & 1) { first = k; break; }
          const br = h('span', { class: 'mono lbits' }); for (let k = 0; k < 32; k++) { br.appendChild(h('span', { class: k >= r.p ? 'lfaint' : first === k ? 'lmis' : (first >= 0 && k > first) ? 'lfaint2' : 'lmatch' }, (r.n >>> (31 - k)) & 1)); if (k % 8 === 7 && k < 31) br.appendChild(document.createTextNode(' ')); }
          box.append(h('div', { class: 'lrow' + (i === best ? ' best' : r.match ? ' match' : '') }, h('span', null, r.pfx), br, h('span', null, r.match ? (i === best ? '★ longest match' : 'matches (/' + r.p + ')') : 'differs at bit ' + (first + 1))));
        });
        clear(out).append(h('h5', { class: 'sub' }, 'Comparing the destination with each prefix (green = bits that match, red = first mismatch, grey = not compared)'), box,
          h('h5', { class: 'sub' }, 'Forwarding table'), NET.table(['Prefix', 'Next hop', 'Interface', 'Matches?'], rows.map(r => [r.pfx, r.nh, r.ifc, r.match ? 'yes, /' + r.p : 'no']), (ri) => ri === best ? 'hi' : rows[ri].match ? '' : 'dim'));
        const b = rows[best];
        NET.msg(L.explain, 'Decision for ' + dIn.value, `${rows.filter(r => r.match).length} prefixes match: ${rows.filter(r => r.match).map(r => r.pfx).join(', ')}. The longest is <b>${b.pfx}</b>, so the packet goes ${b.nh === 'direct' ? 'directly to the host on the attached LAN (the router ARPs for ' + dIn.value + ')' : 'to next hop <b>' + b.nh + '</b>'} via <b>${b.ifc}</b>.`);
      }
      draw();
    }
  });

  // ---------- graph helpers for routing ----------
  const GN = { A: [80, 70], B: [260, 40], C: [450, 70], D: [80, 230], E: [270, 200], F: [460, 240], G: [640, 150] };
  const GE0 = [['A', 'B', 2], ['A', 'D', 1], ['B', 'C', 3], ['B', 'E', 2], ['D', 'E', 3], ['C', 'E', 1], ['C', 'G', 4], ['E', 'F', 2], ['F', 'G', 1], ['C', 'F', 5]];
  function drawGraph(D, edges, o) {
    o = o || {};
    edges.forEach(([a, b, c], i) => {
      const pa = GN[a], pb = GN[b]; const on = o.tree && o.tree.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
      const g = s('g', { class: 'clickable', 'data-help': `Link ${a}–${b}, cost ${c}. Click to raise its cost by 1 (after 9 the link goes down, then back to 1).` });
      g.append(s('line', { x1: pa[0], y1: pa[1], x2: pb[0], y2: pb[1], stroke: 'transparent', 'stroke-width': 14 }), s('line', { x1: pa[0], y1: pa[1], x2: pb[0], y2: pb[1], stroke: c >= 99 ? '#ff5d5d' : on ? '#ffd166' : '#4a5a80', 'stroke-width': on ? 4 : 2.5, 'stroke-dasharray': c >= 99 ? '6 5' : null }));
      const mx = (pa[0] + pb[0]) / 2, my = (pa[1] + pb[1]) / 2;
      g.append(s('circle', { cx: mx, cy: my, r: 11, fill: '#0c111c', stroke: '#3a4a6e' }), s('text', { x: mx, y: my + 4, 'text-anchor': 'middle', 'font-size': 11, fill: c >= 99 ? '#ff5d5d' : '#ffd98a', 'font-weight': 700 }, c >= 99 ? '∞' : c));
      if (o.onEdge) g.addEventListener('click', () => o.onEdge(i));
      D.bg.appendChild(g);
    });
    Object.entries(GN).forEach(([id, [x, y]]) => {
      const st = o.state ? o.state[id] : null;
      D.node({ id, x: x - 22, y: y - 22, w: 44, h: 44, rx: 22, label: id, fs: 15, fill: st === 'done' ? '#1f5c45' : st === 'cur' ? '#5c4a12' : st === 'src' ? '#2a4c99' : '#1b2438', stroke: st === 'cur' ? '#ffd166' : '#3a4a6e', sw: st === 'cur' ? 3 : 1.5, onclick: o.onNode ? () => o.onNode(id) : null, help: o.onNode ? 'Click to make ' + id + ' the source router' : null });
      if (o.labels && o.labels[id] != null) D.text(x, y - 30, o.labels[id], { 'text-anchor': 'middle', 'font-size': 11, fill: '#8ecae6', class: 'mono' });
    });
  }

  // ---------- 3. Link state / Dijkstra ----------
  NET.register({
    id: 'dijkstra', cat: 'l3', icon: '🗺️', title: 'Link-state routing: Dijkstra step by step',
    desc: 'Every router floods its links, then computes shortest paths with Dijkstra’s algorithm. Step through the tentative list, the shortest-path tree, and the resulting forwarding table.',
    tags: 'link state ospf is-is dijkstra shortest path tree lsa flooding cost routing table',
    theory: '<p>In <b>link-state routing</b> (OSPF, IS-IS) each router: (1) discovers its neighbours and the cost of each link, (2) floods a <b>link-state packet</b> describing them to every router, so (3) every router has the same map of the whole network, and (4) runs <b>Dijkstra’s algorithm</b> on it.</p><p>Dijkstra keeps a tentative distance for each node. At each step it picks the unvisited node with the smallest distance, makes it permanent, and relaxes its neighbours: if going through it is shorter, update their distance and predecessor. The result is a <b>shortest-path tree</b>. For the forwarding table, a router only needs the <b>first hop</b> on each path.</p><p>Because all routers compute from the same map, they agree and loops are short-lived. The price: flooding and computation grow with network size (OSPF splits big networks into areas).</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let edges = GE0.map(e => e.slice()), src = 'A';
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1, h('div', { class: 'group' }, h('span', { class: 'muted' }, 'Click a router to make it the source. Click a cost circle to raise it (after 9 the link goes down).'), NET.btn('Reset costs', 'Restore the original link costs.', () => { edges = GE0.map(e => e.slice()); rebuild(); })));
      const P = NET.Player(g1, { render }); P.setSpeed(1100);
      const wrap = h('div', { class: 'dwrap' }), tb = h('div', { class: 'row2' });
      L.stage.append(wrap, tb);
      let steps = [];
      function rebuild() {
        const N = Object.keys(GN); const dist = {}, prev = {}, done = new Set(); N.forEach(n => { dist[n] = Infinity; prev[n] = null; }); dist[src] = 0;
        const nb = n => edges.filter(e => (e[0] === n || e[1] === n) && e[2] < 99).map(e => [e[0] === n ? e[1] : e[0], e[2]]);
        steps = [{ dist: Object.assign({}, dist), prev: Object.assign({}, prev), done: [], cur: null, msg: `Router <b>${src}</b> has the full map from flooded link-state packets. Start: distance to itself 0, everything else ∞.` }];
        while (done.size < N.length) {
          let u = null; N.forEach(n => { if (!done.has(n) && (u === null || dist[n] < dist[u])) u = n; });
          if (u === null || dist[u] === Infinity) break;
          done.add(u); const upd = [];
          nb(u).forEach(([v, c]) => { if (!done.has(v) && dist[u] + c < dist[v]) { upd.push(`${v}: ${dist[v] === Infinity ? '∞' : dist[v]} → ${dist[u] + c}`); dist[v] = dist[u] + c; prev[v] = u; } });
          steps.push({ dist: Object.assign({}, dist), prev: Object.assign({}, prev), done: [...done], cur: u, msg: `Pick the closest unvisited router: <b>${u}</b> (distance ${dist[u]}). It becomes permanent. ` + (upd.length ? `Relax its neighbours through ${u}: ${upd.join(', ')}.` : 'No neighbour gets a shorter path through it.') });
        }
        steps.push(Object.assign({}, steps[steps.length - 1], { cur: null, final: true, msg: `Done. The yellow links form the <b>shortest-path tree</b> rooted at ${src}. The forwarding table keeps only the <b>first hop</b> towards each destination. Try raising a link cost on the tree and see the routes change.` }));
        P.load(steps, steps.length - 1);
      }
      function firstHop(prev, n) { if (n === src || prev[n] == null) return '—'; let x = n; while (prev[x] !== src) { x = prev[x]; if (x == null) return '—'; } return x; }
      function render(st) {
        const D = NET.Diagram(720, 280, { minWidth: 560 });
        const tree = Object.entries(st.prev).filter(([n, p]) => p && st.done.includes(n)).map(([n, p]) => [n, p]);
        const state = {}; Object.keys(GN).forEach(n => state[n] = n === st.cur ? 'cur' : st.done.includes(n) ? (n === src ? 'src' : 'done') : null);
        const labels = {}; Object.keys(GN).forEach(n => labels[n] = st.dist[n] === Infinity ? '∞' : st.dist[n]);
        drawGraph(D, edges, { tree, state, labels, onNode: id => { src = id; rebuild(); }, onEdge: i => { const c = edges[i][2]; edges[i][2] = c >= 99 ? 1 : c >= 9 ? 99 : c + 1; rebuild(); } });
        clear(wrap).appendChild(D.svg);
        const N = Object.keys(GN);
        clear(tb).append(h('div', null, h('h5', { class: 'sub' }, 'Tentative distances'), NET.table(['Router', 'Distance', 'Via (predecessor)', 'Status'], N.map(n => [n, st.dist[n] === Infinity ? '∞' : st.dist[n], st.prev[n] || '—', st.done.includes(n) ? 'permanent' : 'tentative']), (ri, ci) => N[ri] === st.cur ? 'hi' : (!st.done.includes(N[ri]) ? 'dim' : ''))),
          h('div', null, h('h5', { class: 'sub' }, `Forwarding table of ${src}`), NET.table(['Destination', 'Cost', 'First hop'], N.filter(n => n !== src).map(n => [n, st.done.includes(n) ? st.dist[n] : '?', st.done.includes(n) ? firstHop(st.prev, n) : '?']))));
        NET.msg(L.explain, st.final ? 'Shortest paths found' : st.cur ? 'Visit ' + st.cur : 'Initialise', st.msg);
      }
      rebuild();
      return { destroy: () => P.destroy() };
    }
  });

  // ---------- 4. Distance vector ----------
  NET.register({
    id: 'distvec', cat: 'l3', icon: '📣', title: 'Distance-vector routing & count-to-infinity',
    desc: 'Routers only tell their neighbours their distance table. Run Bellman-Ford rounds until it converges, then cut a link and watch bad news travel slowly (with and without split horizon).',
    tags: 'distance vector rip bellman-ford count to infinity split horizon poison reverse convergence',
    theory: '<p>In <b>distance-vector routing</b> (RIP, the original ARPANET algorithm), each router knows only the cost to its neighbours. Periodically it sends its whole table (destination → distance) to each neighbour. On receiving tables, a router computes for each destination: D(x) = min over neighbours v of [ cost(v) + D<sub>v</sub>(x) ] (the <b>Bellman-Ford</b> equation).</p><p>Good news travels fast: a new shorter route spreads one hop per round. <b>Bad news travels slowly</b>: when a link fails, neighbours may keep advertising old routes that went through the failed link, and distances creep up one round at a time: <b>count-to-infinity</b>. RIP caps “infinity” at 16.</p><p><b>Split horizon with poison reverse</b>: don\'t tell a neighbour about routes you learned through it (or tell it “∞”). That fixes loops between two routers, but not all longer loops.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      // chain A-B-C-D plus optional, simple network so count-to-infinity is visible
      const NODES = ['A', 'B', 'C', 'D'], POS = { A: [100, 90], B: [280, 90], C: [460, 90], D: [640, 90] };
      let links = { 'A-B': 1, 'B-C': 1, 'C-D': 1 }, split = false, INF = 16;
      const sC = h('input', { type: 'checkbox' }); sC.addEventListener('change', () => { split = sC.checked; reset(); });
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1, h('div', { class: 'group' }, NET.btn('Cut link A–B', 'Make link A–B fail after the routers have converged, then watch the news spread.', () => cut(), 'primary'), h('label', { class: 'field', 'data-help': 'Split horizon with poison reverse: advertise ∞ back to the neighbour you route through.' }, sC, 'Split horizon + poison reverse'), NET.btn('Reset', 'Restore all links and start from empty tables.', () => { links = { 'A-B': 1, 'B-C': 1, 'C-D': 1 }; reset(); })));
      const P = NET.Player(g1, { render }); P.setSpeed(1000);
      const wrap = h('div', { class: 'dwrap' }), tb = h('div');
      L.stage.append(wrap, tb);
      let rounds = [];
      const cost = (a, b) => links[a + '-' + b] || links[b + '-' + a];
      const nbrs = n => NODES.filter(m => m !== n && cost(n, m));
      function step(T) {
        const N = {}; const ch = [];
        NODES.forEach(n => { N[n] = {}; NODES.forEach(x => {
          if (x === n) { N[n][x] = { d: 0, via: '-' }; return; }
          let best = { d: INF, via: '-' };
          nbrs(n).forEach(v => { let adv = T[v][x] ? T[v][x].d : INF; if (split && T[v][x] && T[v][x].via === n) adv = INF; const d = Math.min(INF, cost(n, v) + adv); if (d < best.d) best = { d, via: v }; });
          N[n][x] = best; const old = T[n][x]; if (!old || old.d !== best.d || old.via !== best.via) ch.push(`${n}→${x}: ${old ? (old.d >= INF ? '∞' : old.d) : '∞'} → ${best.d >= INF ? '∞' : best.d}`);
        }); });
        return { T: N, ch };
      }
      function run(T, label, max) {
        const out = []; for (let r = 1; r <= (max || 20); r++) { const { T: N, ch } = step(T); if (!ch.length) break; out.push({ T: N, r, label, ch, links: Object.assign({}, links) }); T = N; }
        return out;
      }
      function reset() {
        const T0 = {}; NODES.forEach(n => { T0[n] = {}; NODES.forEach(x => T0[n][x] = x === n ? { d: 0, via: '-' } : null); });
        rounds = [{ T: T0, r: 0, label: 'start', ch: [], links: Object.assign({}, links), msg: 'Each router only knows itself. Press <b>Step</b>: every round, all routers exchange tables with their neighbours at once.' }].concat(run(T0, 'learning'));
        rounds.push(Object.assign({}, rounds[rounds.length - 1], { conv: true, ch: [], msg: 'Converged: no table changes any more. Every router knows the distance to D. Now press <b>Cut link A–B</b>.' }));
        P.load(rounds, 0);
      }
      function cut() {
        if (!links['A-B']) return; const last = rounds[rounds.length - 1]; delete links['A-B'];
        // B immediately notices; others learn by exchange
        const more = run(last.T, 'after the failure', 20);
        rounds = rounds.concat([{ T: last.T, r: 0, label: 'failure', ch: [], links: Object.assign({}, links), msg: '<b>Link A–B fails.</b> B no longer hears from A. Watch B’s and the others’ distance to <b>A</b>.' }], more);
        rounds.push(Object.assign({}, rounds[rounds.length - 1], { conv: true, ch: [], msg: split ? `With poison reverse, B learns in ${more.length} rounds that A is unreachable: C does not echo B’s old route back.` : `It took <b>${more.length} rounds</b>: B believed C’s old route to A (which went through B itself!) and the distances climbed 3, 4, 5… up to “infinity” = ${INF}. This is count-to-infinity. Tick split horizon and try again.` }));
        P.load(rounds, rounds.length - more.length - 2);
      }
      function render(f) {
        const D = NET.Diagram(740, 170, { minWidth: 560 });
        [['A', 'B'], ['B', 'C'], ['C', 'D']].forEach(([a, b]) => { const up = f.links[a + '-' + b]; D.wire({ id: a + b, a, b, pts: [[POS[a][0] + 40, POS[a][1]], [POS[b][0] - 40, POS[b][1]]], color: up ? '#5a6b94' : '#ff5d5d', dash: up ? null : '6 5', label: up ? 'cost 1' : 'DOWN', lcolor: up ? '#8ea0c6' : '#ff5d5d' }); });
        NODES.forEach(n => { const tA = f.T[n].A; D.node({ id: n, x: POS[n][0] - 40, y: POS[n][1] - 30, w: 80, h: 60, label: 'Router ' + n, sub: n === 'A' ? '' : 'to A: ' + (!tA || tA.d >= INF ? '∞' : tA.d + ' via ' + tA.via), fill: f.ch.some(c => c.startsWith(n)) ? '#5c4a12' : '#1b2438' }); });
        clear(wrap).appendChild(D.svg);
        clear(tb).append(h('h5', { class: 'sub' }, `Distance tables — round ${f.r} (${f.label})`), NET.table(['Router', ...NODES.map(x => 'to ' + x)], NODES.map(n => [n, ...NODES.map(x => { const e = f.T[n][x]; return !e || e.d >= INF ? '∞' : e.d + (e.via !== '-' ? ' via ' + e.via : ''); })]), (ri, ci) => ci > 0 && f.ch.some(c => c.startsWith(NODES[ri] + '→' + NODES[ci - 1])) ? 'hi' : ''));
        NET.msg(L.explain, f.conv ? 'Stable' : 'Round ' + f.r, f.msg || ('Routers exchanged tables. Changes: ' + f.ch.join(', ') + '.'));
      }
      reset();
      return { destroy: () => P.destroy() };
    }
  });

  // ---------- 5. Fragmentation ----------
  NET.register({
    id: 'frag', cat: 'l3', icon: '✂️', title: 'IP fragmentation & path MTU',
    desc: 'Send a big datagram through links with smaller MTUs. See it split into fragments with offsets in 8-byte units and the More-Fragments flag, and reassembled at the destination.',
    tags: 'fragmentation mtu path mtu discovery offset more fragments df icmp identification reassembly',
    theory: '<p>Every link has a <b>Maximum Transmission Unit</b> (Ethernet: 1500 bytes of IP packet). If an IPv4 router must forward a packet larger than the next link\'s MTU, it <b>fragments</b> it: each fragment gets a copy of the IP header with the same <b>Identification</b>, a <b>Fragment Offset</b> (in units of 8 bytes) and the <b>More Fragments (MF)</b> flag set on all but the last.</p><p>Only the destination reassembles. If any fragment is lost, the whole datagram is lost. Because of this, modern hosts set <b>Don\'t Fragment (DF)</b> and do <b>path MTU discovery</b>: a router that would need to fragment drops the packet and returns an ICMP “Fragmentation needed” with its MTU. IPv6 routers never fragment.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      let size = 4000, mtu1 = 1500, mtu2 = 576, df = false;
      const sS = NET.slider('Datagram size', 600, 6000, 20, size, 'Total size of the original IP datagram (20-byte header + data).', v => { size = v; draw(); }, ' B');
      const m1 = NET.slider('MTU link 2', 576, 1500, 4, mtu1, 'MTU of the second link.', v => { mtu1 = v; draw(); }, ' B');
      const m2 = NET.slider('MTU link 3', 296, 1500, 4, mtu2, 'MTU of the third link.', v => { mtu2 = v; draw(); }, ' B');
      const dC = h('input', { type: 'checkbox' }); dC.addEventListener('change', () => { df = dC.checked; draw(); });
      L.controls.append(h('div', { class: 'group' }, sS, m1, m2, h('label', { class: 'field', 'data-help': 'Set the Don\'t Fragment flag: a router must drop the packet instead and send an ICMP error.' }, dC, 'DF flag')));
      const out = h('div'); L.stage.append(out);
      function frag(pkts, mtu) { const outp = []; pkts.forEach(p => { if (p.len <= mtu) { outp.push(p); return; } const per = Math.floor((mtu - 20) / 8) * 8; let off = 0; const data = p.len - 20; while (off < data) { const n = Math.min(per, data - off); outp.push({ len: n + 20, off: p.off + off / 8, mf: (off + n < data) || p.mf, d0: p.d0 + off, n }); off += n; } }); return outp; }
      function draw() {
        const p0 = [{ len: size, off: 0, mf: false, d0: 0, n: size - 20 }];
        const hops = [['Host', 9000], ['R1', mtu1], ['R2', mtu2]];
        const stages = [p0]; let dropped = null;
        [mtu1, mtu2].forEach((m, i) => { const prev = stages[stages.length - 1]; if (df && prev.some(p => p.len > m)) { dropped = dropped || { at: 'R' + (i + 1), mtu: m }; stages.push(prev); return; } stages.push(dropped ? prev : frag(prev, m)); });
        clear(out);
        const W = 760, svg = s('svg', { viewBox: `0 0 ${W} 120`, class: 'diagram' });
        const xs = [40, 260, 480, 700];
        ['Sender', 'Router R1', 'Router R2', 'Receiver'].forEach((n, i) => { svg.append(s('rect', { x: xs[i] - 40, y: 30, width: 80, height: 40, rx: 8, fill: '#1b2438', stroke: dropped && dropped.at === 'R' + i ? '#ff5d5d' : '#3a4a6e', 'stroke-width': 2 }), s('text', { x: xs[i], y: 55, 'text-anchor': 'middle', 'font-size': 12, fill: '#e6ebf5' }, n)); });
        [['link 1, MTU 9000 (jumbo)', 0], [`link 2, MTU ${mtu1}`, 1], [`link 3, MTU ${mtu2}`, 2]].forEach(([t, i]) => { svg.append(s('line', { x1: xs[i] + 40, x2: xs[i + 1] - 40, y1: 50, y2: 50, stroke: '#5a6b94', 'stroke-width': 2.5 }), s('text', { x: (xs[i] + xs[i + 1]) / 2, y: 90, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#8ea0c6' }, t), s('text', { x: (xs[i] + xs[i + 1]) / 2, y: 42, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#ffd98a' }, (dropped && i >= +dropped.at[1]) ? '—' : stages[i].length + ' packet' + (stages[i].length > 1 ? 's' : ''))); });
        out.append(svg);
        stages.forEach((st, i) => {
          if (dropped && i > +dropped.at[1] - 1 && i > 0) return;
          const bar = h('div', { class: 'fragbar' });
          st.forEach((p, k) => bar.appendChild(h('div', { class: 'frag', style: { flexGrow: p.len, background: NET.palette[k % NET.palette.length] + '33', borderColor: NET.palette[k % NET.palette.length] }, title: `${p.len} B: bytes ${p.d0}–${p.d0 + p.n - 1} of the data` }, h('b', null, p.len + ' B'), h('small', null, `off ${p.off} · MF=${p.mf ? 1 : 0}`))));
          out.append(h('h5', { class: 'sub' }, `On link ${i + 1}`), bar);
        });
        const last = stages[stages.length - 1];
        if (!dropped) out.append(h('h5', { class: 'sub' }, 'Fragment headers arriving at the receiver'), NET.table(['#', 'Total length', 'Data bytes', 'Identification', 'MF', 'Offset (×8 = byte)'], last.map((p, k) => [k + 1, p.len, `${p.d0}–${p.d0 + p.n - 1}`, '0x2a1f', p.mf ? 1 : 0, `${p.off} (×8 = ${p.off * 8})`])));
        const overhead = (last.length - 1) * 20;
        NET.msg(L.explain, dropped ? 'Dropped: DF set' : `${last.length} fragment${last.length > 1 ? 's' : ''}`, dropped ? `${dropped.at} needs to forward ${size} bytes onto a link with MTU ${dropped.mtu}, but DF is set. It <b>drops</b> the packet and sends back <b>ICMP type 3 code 4 “Fragmentation needed”, next-hop MTU ${dropped.mtu}</b>. The sender lowers its packet size to ${dropped.mtu} and retries: that is path MTU discovery.` : `Each fragment carries at most a multiple of 8 data bytes (the offset field counts 8-byte blocks). Fragments of fragments keep offsets relative to the <b>original</b> datagram, so the receiver can rebuild it whatever path they took. Extra cost: ${overhead} bytes of repeated headers. The receiver holds the pieces until the one with MF=0 and every gap is filled.`);
      }
      draw();
    }
  });

  // ---------- 6. NAT ----------
  NET.register({
    id: 'nat', cat: 'l3', icon: '🏠', title: 'NAT: many devices, one public address',
    desc: 'Three devices at home open connections to the Internet. Watch the home router rewrite source addresses and ports, fill its translation table, and route replies back.',
    tags: 'nat napt pat private address port translation table public ip home router inbound port forwarding',
    theory: '<p>IPv4 has about 4.3 billion addresses: not enough. Homes get <b>one public address</b> and use a <b>private</b> range inside (192.168.x.x). The router performs <b>NAPT</b> (network address and port translation): for each outgoing connection it replaces the private source IP:port by its public IP and a free port, and remembers the mapping.</p><p>Replies arrive at public-IP:port; the router looks up the table and rewrites the destination back. It must also fix the IP and TCP/UDP checksums.</p><p>Consequences: devices inside cannot be reached from outside unless you configure <b>port forwarding</b>; NAT breaks the end-to-end principle and complicates peer-to-peer apps (hence STUN/TURN for video calls). IPv6, with 2<sup>128</sup> addresses, removes the need for it.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const DEV = { laptop: { ip: '192.168.1.10', y: 30, icon: '💻', name: 'Laptop' }, phone: { ip: '192.168.1.23', y: 120, icon: '📱', name: 'Phone' }, tv: { ip: '192.168.1.42', y: 210, icon: '📺', name: 'Smart TV' } };
      const SRV = { web: ['203.0.113.10', 443, 'Web server'], dns: ['198.51.100.53', 53, 'DNS resolver'], video: ['192.0.2.80', 443, 'Video service'] };
      const PUB = '198.51.100.77';
      let table = [], nextPort = 40000;
      const dS = NET.select(Object.entries(DEV).map(([k, v]) => [k, v.name + ' ' + v.ip]), 'phone', () => {}), sS = NET.select(Object.entries(SRV).map(([k, v]) => [k, v[2] + ' ' + v[0] + ':' + v[1]]), 'web', () => {});
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1, h('div', { class: 'group' }, NET.field('Device', dS, 'Which home device opens a connection.'), NET.field('Server', sS, 'Where it connects to.'), NET.btn('Open connection', 'Send the first packet of a new connection and receive the reply.', () => go(), 'primary'),
        NET.btn('Unsolicited packet', 'A packet arrives from the Internet to the public address on a port with no mapping.', () => stranger()), NET.btn('Clear table', 'Empty the NAT translation table.', () => { table = []; frames = [{ msg: 'Table cleared.', table: [] }]; P.load(frames, 0); })));
      const P = NET.Player(g1, { render }); P.setSpeed(1000);
      const wrap = h('div', { class: 'dwrap' }), tb = h('div');
      L.stage.append(wrap, tb);
      let frames = [{ msg: 'Pick a device and a server and press <b>Open connection</b>. Open several connections, including two from the same device.', table: [] }];
      function go() {
        const d = DEV[dS.value], sv = SRV[sS.value]; const sp = 50000 + Math.floor(Math.random() * 9000);
        const pp = ++nextPort; const row = { in: d.ip + ':' + sp, out: PUB + ':' + pp, dst: sv[0] + ':' + sv[1], dev: dS.value };
        frames = [];
        frames.push({ seg: 'in', dev: dS.value, pkt: [d.ip + ':' + sp, sv[0] + ':' + sv[1]], dir: 1, table: table.slice(), msg: `The ${d.name} sends a packet: source <b>${d.ip}:${sp}</b> (a private address, meaningless on the Internet), destination ${sv[0]}:${sv[1]}.` });
        table = table.concat([row]);
        frames.push({ seg: 'out', dev: dS.value, pkt: [PUB + ':' + pp, sv[0] + ':' + sv[1]], dir: 1, table: table.slice(), hi: table.length - 1, msg: `The router picks free public port <b>${pp}</b>, adds a table entry ${d.ip}:${sp} ↔ ${PUB}:${pp}, and rewrites the source to <b>${PUB}:${pp}</b>. It recomputes the IP and TCP/UDP checksums.` });
        frames.push({ seg: 'out', dev: dS.value, pkt: [sv[0] + ':' + sv[1], PUB + ':' + pp], dir: -1, table: table.slice(), hi: table.length - 1, msg: `The ${sv[2]} answers to <b>${PUB}:${pp}</b>. It has no idea there are several devices behind that address.` });
        frames.push({ seg: 'in', dev: dS.value, pkt: [sv[0] + ':' + sv[1], d.ip + ':' + sp], dir: -1, table: table.slice(), hi: table.length - 1, msg: `The router looks up port ${pp} in its table, finds the ${d.name}, and rewrites the destination back to <b>${d.ip}:${sp}</b>.` });
        P.load(frames, 0);
      }
      function stranger() { frames = [{ seg: 'out', dev: null, pkt: ['192.0.2.66:51515', PUB + ':8080'], dir: -1, table: table.slice(), msg: `A packet from 192.0.2.66 arrives for <b>${PUB}:8080</b>. No table entry matches port 8080, so the router does not know which device it is for and <b>drops</b> it. This is why NAT acts as a basic firewall, and why hosting a server at home needs a manual <b>port-forwarding</b> rule.`, drop: true }]; P.load(frames, 0); }
      const RT = { x: 300, y: 95, w: 150, h: 90 };
      function render(f) {
        const D = NET.Diagram(760, 270, { minWidth: 600 });
        D.zone(8, 12, 445, 250, 'Private network 192.168.1.0/24', '#4f8cff');
        D.node({ id: 'rt', x: RT.x, y: RT.y, w: RT.w, h: RT.h, icon: '📶', label: 'Home router', sub: 'public ' + PUB, subfs: 9.5 });
        D.node({ id: 'net', x: 600, y: 95, w: 140, h: 90, icon: '☁️', label: 'Internet' });
        Object.entries(DEV).forEach(([k, d]) => { D.node({ id: k, x: 30, y: d.y, w: 150, h: 50, label: d.icon + ' ' + d.name, sub: d.ip, subMono: true }); });
        const pin = k => { const d = DEV[k]; const py = { laptop: RT.y + 20, phone: RT.y + 45, tv: RT.y + 70 }[k]; return [[180, d.y + 25], [240, d.y + 25], [240, py], [RT.x, py]]; };
        Object.keys(DEV).forEach(k => D.wire({ id: 'w' + k, a: k, b: 'rt', pts: pin(k), color: '#5a6b94' }));
        D.wire({ id: 'wan', a: 'rt', b: 'net', pts: [[RT.x + RT.w, 140], [600, 140]], color: '#ffb86b', label: 'public side' });
        if (f.seg) {
          let pts = f.seg === 'in' ? pin(f.dev) : [[RT.x + RT.w, 140], [600, 140]];
          if (f.dir < 0) pts = pts.slice().reverse();
          D.token(pts, { label: f.pkt[0].split(':')[1] + '→' + f.pkt[1].split(':')[1], color: f.drop ? '#ff5d5d' : f.seg === 'in' ? '#4f8cff' : '#ffc145', dur: Math.min(800, P.speed * 0.8) });
          D.litWire([f.seg === 'in' ? 'w' + f.dev : 'wan']); D.highlight(['rt', f.seg === 'in' ? f.dev : 'net']);
        }
        clear(wrap).appendChild(D.svg);
        clear(tb);
        if (f.pkt) tb.append(h('div', { class: 'kv' }, h('span', null, 'Packet source'), h('b', { class: 'mono' }, f.pkt[0]), h('span', null, 'Packet destination'), h('b', { class: 'mono' }, f.pkt[1])));
        tb.append(h('h5', { class: 'sub' }, 'NAT translation table'), f.table.length ? NET.table(['Inside (private)', 'Outside (public)', 'Remote end'], f.table.map(r => [r.in, r.out, r.dst]), ri => ri === f.hi ? 'hi' : '') : h('p', { class: 'muted' }, 'empty'));
        NET.msg(L.explain, f.drop ? 'No mapping' : 'NAT', f.msg);
      }
      P.load(frames, 0);
      return { destroy: () => P.destroy() };
    }
  });

  // ---------- 7. Traceroute ----------
  NET.register({
    id: 'traceroute', cat: 'l3', icon: '🔎', title: 'Traceroute & ICMP: discovering the path',
    desc: 'Send probes with TTL 1, 2, 3… Each router that drops one sends back an ICMP Time Exceeded, revealing itself and the round-trip time.',
    tags: 'traceroute icmp ttl time exceeded echo ping rtt hop latency',
    theory: '<p><b>ICMP</b> is the Internet\'s error and diagnostic protocol, carried inside IP. Examples: Echo Request/Reply (ping), Destination Unreachable, <b>Time Exceeded</b>, Fragmentation Needed.</p><p><b>Traceroute</b> exploits the TTL field: a probe with TTL = 1 is dropped by the first router, which returns ICMP Time Exceeded from its own address. TTL = 2 reveals the second router, and so on until the destination answers. The time between sending and the ICMP reply is the round-trip time to that hop.</p><p>Each hop is usually probed three times. Some routers do not answer (shown as *), and RTT is not always increasing because routers answer ICMP with low priority.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const HOPS = [['Your laptop', '192.168.1.10', 0], ['Home router', '192.168.1.1', 1.2], ['ISP access', '198.51.100.1', 8.5], ['ISP core', '198.51.100.254', 10.1], ['Transit (Paris)', '192.0.2.1', 17.8], ['Transit (New York)', '192.0.2.129', 86.4], ['Datacenter edge', '203.0.113.1', 92.0], ['Server', '203.0.113.10', 92.6]];
      const g1 = h('div', { class: 'group' });
      L.controls.append(g1);
      const P = NET.Player(g1, { render }); P.setSpeed(900);
      const wrap = h('div', { class: 'dwrap' }), tb = h('div');
      L.stage.append(wrap, tb);
      const r = NET.rand(42); const frames = [{ ttl: 0, out: [], msg: 'Press <b>Step</b> to send the first probe with TTL = 1.' }];
      const results = [];
      for (let t = 1; t < HOPS.length; t++) {
        const rtts = [0, 1, 2].map(() => t === 4 && r() < 0.0 ? null : +(HOPS[t][2] * (1 + r() * 0.12) + (t === 3 ? r() * 9 : 0)).toFixed(1));
        frames.push({ ttl: t, phase: 'go', out: results.slice(), msg: `Probe with <b>TTL = ${t}</b>. Each router decrements the TTL; ${t === 1 ? 'the first router' : 'router #' + t} sees it reach 0.` });
        results.push([t, HOPS[t][0], HOPS[t][1], ...rtts.map(x => x == null ? '*' : x + ' ms')]);
        frames.push({ ttl: t, phase: 'back', out: results.slice(), msg: t === HOPS.length - 1 ? `The probe reaches the destination itself. It answers (ICMP Echo Reply or, for UDP probes, Port Unreachable): <b>traceroute is done</b>. Note the jump between Paris and New York: about 70 ms of round trip is the light crossing the Atlantic in fibre.` : `${HOPS[t][0]} (${HOPS[t][1]}) drops the probe and sends back <b>ICMP Time Exceeded</b> (type 11). Round-trip times: ${rtts.join(' / ')} ms.` + (t === 3 ? ' One RTT is larger than the next hop\'s: routers generate ICMP slowly, in software.' : '') });
      }
      P.load(frames, 0);
      function render(f) {
        const W = 760, D = NET.Diagram(W, 120, { minWidth: 620 }); const dx = (W - 80) / (HOPS.length - 1);
        HOPS.forEach((hp, i) => { D.node({ id: 'h' + i, x: 10 + i * dx, y: 30, w: 76, h: 50, label: hp[0].split(' (')[0].replace('Your ', ''), sub: hp[1], subfs: 8.5, fs: 10.5, subMono: true, fill: i === f.ttl ? '#5c4a12' : i < f.ttl ? '#1f5c45' : '#1b2438' }); if (i) D.wire({ id: 'l' + i, a: 'h' + (i - 1), b: 'h' + i, pts: [[10 + (i - 1) * dx + 76, 55], [10 + i * dx, 55]], color: '#5a6b94' }); });
        if (f.ttl) { const a = [10 + 38, 22], b = [10 + f.ttl * dx + 38, 22]; D.token(f.phase === 'go' ? [[48, 22], b] : [b, a], { label: f.phase === 'go' ? 'TTL ' + f.ttl : (f.ttl === HOPS.length - 1 ? 'reply' : 'ICMP 11'), color: f.phase === 'go' ? '#ffc145' : '#38c793', dur: Math.min(900, P.speed * 0.8) }); }
        clear(wrap).appendChild(D.svg);
        clear(tb).append(h('h5', { class: 'sub' }, '$ traceroute 203.0.113.10'), f.out.length ? NET.table(['Hop', 'Name', 'Address', 'Probe 1', 'Probe 2', 'Probe 3'], f.out) : h('p', { class: 'muted' }, 'no replies yet'));
        NET.msg(L.explain, f.ttl ? 'TTL ' + f.ttl : 'Traceroute', f.msg);
      }
      return { destroy: () => P.destroy() };
    }
  });
})();
