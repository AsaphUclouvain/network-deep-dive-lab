/* headers.js — CAPSTONE: "What happens when you click a link?"
   Every layer's header on every link, from the tap to the server and back, for several protocols and distances.
   NET.HeaderEvo.mount(container, opts) is shared: the capstone lesson uses it, and the packet journey embeds it as its final synthesis. */
(function () {
  'use strict';
  const { h, s, T } = NET;

  // ---------- places ----------
  const CITY = {
    lln: { n: 'Louvain-la-Neuve', c: [50.668, 4.612] }, bru: { n: 'Brussels', c: [50.85, 4.35] }, fra: { n: 'Frankfurt', c: [50.11, 8.68] },
    lon: { n: 'London', c: [51.51, -0.13] }, nyc: { n: 'New York', c: [40.71, -74.0] }, ash: { n: 'Ashburn, Virginia', c: [39.04, -77.49] },
    mrs: { n: 'Marseille', c: [43.30, 5.37] }, sin: { n: 'Singapore', c: [1.35, 103.82] }, per: { n: 'Perth', c: [-31.95, 115.86] }, syd: { n: 'Sydney', c: [-33.87, 151.21] }
  };
  const rad = d => d * Math.PI / 180;
  const km = (a, b) => { const [la1, lo1] = CITY[a].c.map(rad), [la2, lo2] = CITY[b].c.map(rad); return Math.round(6371 * 2 * Math.asin(Math.sqrt(Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin((lo2 - lo1) / 2) ** 2))); };

  const LOC = {
    local: { label: 'Same city: a server in Brussels', short: 'Brussels', city: 'bru', far: [] },
    eu: { label: 'Same continent: a server in Frankfurt', short: 'Frankfurt', city: 'fra', far: [['fra', 'Transit backbone router', 'Frankfurt', 'long-haul terrestrial fibre (Brussels → Frankfurt)']] },
    us: { label: 'Other continent: a server near Washington (Ashburn)', short: 'Ashburn (US)', city: 'ash', far: [['lon', 'Transit backbone router', 'London', 'terrestrial fibre + Channel cable (Brussels → London)'], ['nyc', 'Transit router at the cable landing', 'New York', 'transatlantic submarine cable (London → New York)'], ['ash', 'Transit backbone router', 'Ashburn', 'terrestrial fibre (New York → Ashburn)']] },
    au: { label: 'Other side of the world: a server in Sydney', short: 'Sydney', city: 'syd', far: [['mrs', 'Transit router at the cable landing', 'Marseille', 'terrestrial fibre (Brussels → Marseille)'], ['sin', 'Transit router', 'Singapore', 'submarine cable, Mediterranean → Suez → Indian Ocean (Marseille → Singapore)'], ['per', 'Transit router at the cable landing', 'Perth', 'submarine cable (Singapore → Perth)'], ['syd', 'Transit backbone router', 'Sydney', 'terrestrial fibre across Australia (Perth → Sydney)']] }
  };
  const PROTO = {
    https: { label: 'HTTPS: HTTP/1.1 over TLS 1.3 over TCP, IPv4 with NAT', ip: 4, tr: 'tcp' },
    h3: { label: 'HTTP/3: over QUIC over UDP, IPv4 with NAT', ip: 4, tr: 'quic' },
    v6: { label: 'HTTPS over IPv6 (no NAT)', ip: 6, tr: 'tcp' },
    cdn: { label: 'HTTPS through a CDN edge server in Brussels', ip: 4, tr: 'tcp', cdn: true }
  };
  const MSGS = {
    https: [['dns', '1 · DNS query (UDP)'], ['syn', '2 · TCP SYN'], ['hello', '3 · TLS ClientHello'], ['get', '4 · HTTP GET (inside TLS)'], ['resp', '5 · HTTP 200 OK coming back']],
    h3: [['dns', '1 · DNS query (UDP)'], ['initial', '2 · QUIC Initial (with TLS ClientHello)'], ['get', '3 · HTTP/3 GET (QUIC short header)'], ['resp', '4 · HTTP/3 response coming back']],
    v6: [['dns', '1 · DNS query, AAAA (UDP over IPv6)'], ['syn', '2 · TCP SYN over IPv6'], ['hello', '3 · TLS ClientHello'], ['get', '4 · HTTP GET (inside TLS)'], ['resp', '5 · HTTP 200 OK coming back']],
    cdn: [['dns', '1 · DNS query: answered with the nearby edge'], ['get', '2 · HTTP GET to the edge (Brussels)'], ['origin', '3 · Cache miss: the edge asks the origin'], ['resp', '4 · Response from the edge to the phone']]
  };

  // ---------- addresses (same as in the packet journey) ----------
  const A = {
    phone4: '192.168.1.23', pub4: '198.51.100.77', res4: '198.51.100.53', srv4: '203.0.113.10', edge4: '203.0.113.200',
    phone6: '2001:db8:4a2b:1::23', res6: '2001:db8:51::53', srv6: '2001:db8:cafe::10', edge6: '2001:db8:cdn::200'
  };
  const MAC = {
    phone: 'a4:83:e7:12:34:56', 'router.lan': '3c:a6:2f:5e:00:01', 'router.wan': '3c:a6:2f:5e:00:02', 'isp.down': '00:1b:21:aa:01:01', 'isp.up': '00:1b:21:aa:01:02', 'isp.res': '00:1b:21:aa:01:03', resolver: '00:1b:21:aa:05:53',
    'core.down': '00:1b:21:aa:02:01', 'core.up': '00:1b:21:aa:02:02', 'ixp.down': '0c:42:a1:00:00:01', 'ixp.up': '0c:42:a1:00:00:02', 'dc.down': '0c:42:a1:00:00:03', 'dc.up': '0c:42:a1:00:00:04', server: '0c:42:a1:00:00:10', edge: '0c:42:a1:00:00:20'
  };
  const macOf = (node, side) => MAC[node + '.' + side] || MAC[node] || (() => { let x = 0; for (const c of node + side) x = (x * 31 + c.charCodeAt(0)) & 0xffffff; return '00:25:90:' + [16, 8, 0].map(k => ((x >> k) & 255).toString(16).padStart(2, '0')).join(':'); })();

  // ---------- building the path ----------
  // A node: {k, name, where, kind: host|home|l1|router|edge}. A link joins nodes[i] and nodes[i+1].
  function buildPath(loc, target) {
    const N = [
      { k: 'phone', name: 'Your phone', where: 'Louvain-la-Neuve', kind: 'host' },
      { k: 'router', name: 'Home router (NAT)', where: 'Louvain-la-Neuve', kind: 'home' },
      { k: 'ont', name: 'Fibre ONT', where: 'Louvain-la-Neuve', kind: 'l1' },
      { k: 'isp', name: 'ISP access router', where: 'Louvain-la-Neuve', kind: 'router' }
    ];
    const Lk = [
      { med: 'Wi-Fi radio (2.4/5 GHz)', l1: 'radio: OFDM symbols, 802.11 preamble', km: 0.01, l2: 'wifi' },
      { med: 'Ethernet cable (1000BASE-T)', l1: 'electrical: 4 copper pairs, PAM-5', km: 0.002, l2: 'eth' },
      { med: 'GPON fibre (shared, passive splitter)', l1: 'light pulses, 1310 nm upstream', km: 5, l2: 'gpon' }
    ];
    if (target === 'resolver') {
      N.push({ k: 'resolver', name: 'ISP DNS resolver', where: 'ISP network, Belgium', kind: 'host' });
      Lk.push({ med: 'Ethernet in the ISP\'s network', l1: 'light, 10G fibre', km: 2, l2: 'eth' });
      return { N, Lk };
    }
    N.push({ k: 'core', name: 'ISP core router', where: 'Brussels', kind: 'router' }); Lk.push({ med: 'ISP backbone fibre (100G)', l1: 'light, 1550 nm, DWDM', km: km('lln', 'bru'), l2: 'eth' });
    N.push({ k: 'ixp', name: 'Border router at the IXP', where: 'Brussels', kind: 'router' }); Lk.push({ med: 'fibre inside Brussels (100G)', l1: 'light, 1550 nm', km: 5, l2: 'eth' });
    let last = 'bru';
    if (target !== 'edge') {
      LOC[loc].far.forEach(([c, name, where, med]) => { N.push({ k: c, name, where, kind: 'router' }); Lk.push({ med, l1: 'light, 1550 nm, DWDM' + (/submarine/.test(med) ? ', repeaters every ~60–100 km' : ''), km: km(last, c), l2: 'eth', sea: /submarine/.test(med) }); last = c; });
    }
    const where = target === 'edge' ? 'Brussels' : CITY[LOC[loc].city].n;
    N.push({ k: 'dc', name: (target === 'edge' ? 'CDN' : 'Datacenter') + ' edge router', where, kind: 'router' }); Lk.push({ med: 'fibre to the datacenter', l1: 'light, 1550 nm', km: 5, l2: 'eth' });
    N.push({ k: target === 'edge' ? 'edge' : 'server', name: target === 'edge' ? 'CDN edge server (cache)' : 'Web server', where, kind: target === 'edge' ? 'edge' : 'host' }); Lk.push({ med: 'Ethernet in the datacenter (25G)', l1: 'light / copper, 25GBASE', km: 0.1, l2: 'eth' });
    return { N, Lk };
  }
  // Origin path for the CDN: edge in Brussels -> origin in the chosen place
  function originPath(loc) {
    const N = [{ k: 'edge', name: 'CDN edge server', where: 'Brussels', kind: 'host' }, { k: 'cdnr', name: 'CDN router', where: 'Brussels', kind: 'router' }];
    const Lk = [{ med: 'Ethernet in the CDN site', l1: 'light, 25G', km: 0.1, l2: 'eth' }];
    N.push({ k: 'ixp', name: 'Border router at the IXP', where: 'Brussels', kind: 'router' }); Lk.push({ med: 'fibre inside Brussels', l1: 'light, 1550 nm', km: 5, l2: 'eth' });
    let last = 'bru';
    LOC[loc].far.forEach(([c, name, where, med]) => { N.push({ k: c, name, where, kind: 'router' }); Lk.push({ med, l1: 'light, 1550 nm, DWDM' + (/submarine/.test(med) ? ', repeaters every ~60–100 km' : ''), km: km(last, c), l2: 'eth', sea: /submarine/.test(med) }); last = c; });
    N.push({ k: 'dc', name: 'Datacenter edge router', where: CITY[LOC[loc].city].n, kind: 'router' }); Lk.push({ med: 'fibre to the datacenter', l1: 'light, 1550 nm', km: 5, l2: 'eth' });
    N.push({ k: 'server', name: 'Origin web server', where: CITY[LOC[loc].city].n, kind: 'host' }); Lk.push({ med: 'Ethernet in the datacenter (25G)', l1: 'light / copper, 25GBASE', km: 0.1, l2: 'eth' });
    return { N, Lk };
  }

  // ---------- the headers of one message on every link ----------
  // Returns rows: [{layer, name, cells:[{v:[lines], st:'new'|'same'|'chg'|'none', why}]}]
  function compute(protoKey, locKey, msgKey) {
    const P = PROTO[protoKey], v6 = P.ip === 6;
    const back = msgKey === 'resp';
    let path, from, to, sp, dp, l4, sec, app, appVis;
    const cISN = 1203849211, sISN = 3328401177;
    // what is sent, end to end
    if (msgKey === 'dns') {
      path = buildPath(locKey, 'resolver');
      from = v6 ? A.phone6 : A.phone4; to = v6 ? A.res6 : A.res4; sp = 53211; dp = 53;
      l4 = { p: 'UDP', f: d => ['UDP ' + d.sp + ' → ' + d.dp, 'length 45, checksum'] };
      sec = null;
      app = [P.cdn ? 'DNS query: A www.example.org?' : 'DNS query: ' + (v6 ? 'AAAA' : 'A') + ' www.example.org?', 'id 0x2f1a, recursion desired'];
      appVis = 'readable by anyone on the path (classic DNS is not encrypted)';
    } else if (msgKey === 'origin') {
      path = originPath(locKey);
      from = A.edge4; to = A.srv4; sp = 61844; dp = 443;
      l4 = { p: 'TCP', f: d => ['TCP ' + d.sp + ' → ' + d.dp, 'seq 88120544, ack 51931002 [ACK, PSH]', 'window 501'] };
      sec = ['TLS record type 23 (application data)', 'a separate TLS session: edge ↔ origin'];
      app = ['GET /index.html HTTP/1.1', 'Host: www.example.org', 'Via: 1.1 edge-bru (CDN)', 'X-Forwarded-For: ' + A.pub4];
      appVis = 'encrypted; the edge itself re-created this request';
    } else {
      const toEdge = P.cdn;
      path = buildPath(locKey, toEdge ? 'edge' : 'server');
      from = v6 ? A.phone6 : A.phone4; to = toEdge ? A.edge4 : (v6 ? A.srv6 : A.srv4);
      sp = P.tr === 'quic' ? 50113 : 50112; dp = 443;
      if (P.tr === 'quic') {
        l4 = { p: 'UDP', f: d => ['UDP ' + d.sp + ' → ' + d.dp, 'length ' + (msgKey === 'initial' ? 1208 : msgKey === 'resp' ? 1240 : 96) + ', checksum'] };
        if (msgKey === 'initial') { sec = ['QUIC long header: Initial, v1', 'DCID 8a3f61c2d94e07b5, packet number protected']; app = ['CRYPTO frame: TLS 1.3 ClientHello', 'SNI www.example.org, ALPN h3', '(padded to at least 1200 bytes)']; appVis = 'Initial keys come from the DCID, so the ClientHello (with the name) is readable by anyone who looks; everything after is encrypted'; }
        else { sec = ['QUIC short header (1-RTT)', 'DCID ' + (back ? '(the phone\'s connection ID)' : '8a3f61c2d94e07b5') + ', rest encrypted']; app = back ? ['STREAM frame: HTTP/3 HEADERS :status 200', 'then DATA: <!doctype html>…'] : ['STREAM frame: HTTP/3 HEADERS (QPACK)', ':method GET  :path /', ':authority www.example.org']; appVis = 'encrypted and authenticated, including most of the QUIC header'; }
      } else {
        if (msgKey === 'syn') { l4 = { p: 'TCP', f: d => ['TCP ' + d.sp + ' → ' + d.dp, 'seq ' + cISN + ' [SYN]', 'options: MSS ' + (v6 ? 1440 : 1460) + ', SACK, window scale, timestamps'] }; sec = null; app = ['(no data: only the handshake)']; appVis = '-'; }
        else if (msgKey === 'hello') { l4 = { p: 'TCP', f: d => ['TCP ' + d.sp + ' → ' + d.dp, 'seq ' + (cISN + 1) + ', ack ' + (sISN + 1) + ' [ACK, PSH]'] }; sec = ['TLS record type 22 (handshake)', 'not encrypted yet']; app = ['ClientHello: TLS 1.3, key share,', 'SNI www.example.org, ALPN http/1.1']; appVis = 'readable: the ClientHello is sent before any key exists (Encrypted Client Hello can hide the name where supported)'; }
        else if (msgKey === 'get') { l4 = { p: 'TCP', f: d => ['TCP ' + d.sp + ' → ' + d.dp, 'seq ' + (cISN + 518) + ', ack ' + (sISN + 2961) + ' [ACK, PSH]'] }; sec = ['TLS record type 23 (application data)', 'AES-GCM encrypted + 16-byte tag']; app = toEdge ? ['GET / HTTP/1.1', 'Host: www.example.org', '(the edge server holds the site\'s certificate)'] : ['GET / HTTP/1.1', 'Host: www.example.org', 'User-Agent, Accept, Cookie…']; appVis = 'encrypted: no router can read it'; }
        else { l4 = { p: 'TCP', f: d => ['TCP ' + d.sp + ' → ' + d.dp, 'seq ' + (sISN + 2961) + ', ack ' + (cISN + 612) + ' [ACK, PSH]'] }; sec = ['TLS record type 23 (application data)', 'encrypted with the server\'s keys']; app = ['HTTP/1.1 200 OK', 'Content-Type: text/html', P.cdn ? 'Age: 0, X-Cache: MISS (fetched from origin)' : 'Content-Length: 1256 … <!doctype html>']; appVis = 'encrypted: no router can read it'; }
      }
    }
    let { N, Lk } = path;
    if (back) { N = N.slice().reverse(); Lk = Lk.slice().reverse(); }
    const nat = P.ip === 4 && msgKey !== 'origin';
    const pubPort = { 53211: 40001, 50112: 40002, 50113: 40003 }[sp];
    // endpoints of the message as seen inside / outside the home
    const routerIdx = N.findIndex(n => n.k === 'router');
    const linkData = Lk.map((lk, i) => {
      const a = N[i], b = N[i + 1];
      // is this link on the LAN side of the home router?
      const inside = back ? i >= routerIdx : i < routerIdx;
      let src = back ? to : from, dst = back ? from : to, s1 = back ? dp : sp, d1 = back ? sp : dp;
      if (nat && routerIdx >= 0 && !inside) { if (back) { dst = A.pub4; d1 = pubPort; } else { src = A.pub4; s1 = pubPort; } }
      // TTL: start 64, minus routers passed before this link
      const routersBefore = N.slice(0, i + 1).filter(n => n.kind === 'router' || n.kind === 'home').length;
      const ttl = 64 - routersBefore + (N[0].kind === 'router' ? 1 : 0);
      // link layer: who sends this frame to whom on this link
      let l2;
      const sa = (n, toward) => macOf(n.k, sideOf(n, toward)), sideOf = (n, toward) => {
        if (n.k === 'router') return toward === 'phone' ? 'lan' : 'wan';
        if (n.k === 'isp') return ['router', 'ont'].includes(toward) ? 'down' : toward === 'resolver' ? 'res' : 'up';
        if (['core', 'ixp', 'dc'].includes(n.k) && !back) return toward === N[N.indexOf(n) + 1]?.k ? 'up' : 'down';
        if (['core', 'ixp', 'dc'].includes(n.k) && back) return toward === N[N.indexOf(n) - 1]?.k ? 'up' : 'down';
        return toward;
      };
      if (lk.l2 === 'gpon') l2 = { lines: ['GEM frame, port-ID 1027 (your line)', 'carrying the Ethernet frame:'], ether: true };
      // MAC addresses: on the GPON link the Ethernet frame is the one from the home router to the ISP router (the ONT does not touch it)
      let A2 = a, B2 = b;
      if (a.k === 'ont') A2 = N[i - 1];
      if (b.k === 'ont') B2 = N[i + 2];
      const smac = sa(A2, B2.k), dmac = sa(B2, A2.k);
      const etype = (msgKey === 'dns' || true) && v6 ? '0x86DD (IPv6)' : '0x0800 (IPv4)';
      if (lk.l2 === 'wifi') l2 = { lines: ['802.11 data frame', 'RA/DA ' + dmac, 'TA/SA ' + smac, 'LLC/SNAP type ' + etype, 'FCS (CRC-32)'], key: dmac + smac };
      else if (lk.l2 === 'gpon') l2 = { lines: ['GPON GEM frame, port-ID 1027', 'inside: Ethernet ' + dmac, '← ' + smac + ', VLAN 10, type ' + etype, 'FCS'], key: 'g' + dmac + smac };
      else l2 = { lines: ['Ethernet II', 'dst ' + dmac, 'src ' + smac, 'type ' + etype, 'FCS (CRC-32)'], key: dmac + smac };
      const l3 = v6 ? { lines: ['IPv6', src + ' →', dst, 'hop limit ' + ttl + ', next header ' + (l4.p === 'UDP' ? 17 : 6), 'flow label 0x5a1e3, no header checksum'], key: src + dst + ttl, ttl }
        : { lines: ['IPv4', src + ' → ' + dst, 'TTL ' + ttl + ', protocol ' + (l4.p === 'UDP' ? '17 (UDP)' : '6 (TCP)'), 'header checksum recomputed', 'ID 0x3c0' + (msgKey.length % 9) + ', DF set'], key: src + dst + ttl, ttl };
      const l4c = { lines: l4.f({ sp: s1, dp: d1 }), key: s1 + '-' + d1 };
      return { a, b, lk, l1: { lines: [lk.med, lk.l1], key: lk.med + lk.l1 }, l2, l3, l4: l4c, sec: sec ? { lines: sec, key: sec.join() } : null, app: { lines: app, key: app.join() }, src, dst, s1, d1, ttl };
    });
    // mark changes
    const rows = [
      { k: 'l1', n: 1, name: 'Physical', short: 'L1' }, { k: 'l2', n: 2, name: 'Link', short: 'L2' }, { k: 'l3', n: 3, name: v6 ? 'Network · IPv6' : 'Network · IPv4', short: 'L3' },
      { k: 'l4', n: 4, name: 'Transport · ' + l4.p, short: 'L4' }, { k: 'sec', n: 6, name: P.tr === 'quic' && msgKey !== 'dns' ? 'QUIC + TLS 1.3' : 'TLS 1.3', short: 'L5–6' }, { k: 'app', n: 7, name: 'Application · ' + (msgKey === 'dns' ? 'DNS' : P.tr === 'quic' ? 'HTTP/3' : 'HTTP/1.1'), short: 'L7' }
    ];
    rows.forEach(r => {
      r.cells = linkData.map((d, i) => {
        const c = d[r.k]; if (!c) return { v: ['(none)'], st: 'none' };
        const p = i ? linkData[i - 1][r.k] : null;
        let st = !p ? 'new' : c.key === p.key ? 'same' : 'chg';
        if (r.k === 'l1' && p && c.key !== p.key) st = 'chg';
        return { v: c.lines, st };
      });
    });
    // what each node did between link i-1 and link i
    const acts = N.map((n, i) => nodeAction(n, i, N, linkData, nat, back, v6, msgKey));
    return { N, Lk, linkData, rows, acts, appVis, back, nat, v6, msgKey, P };
  }

  function nodeAction(n, i, N, D, nat, back, v6, msgKey) {
    const prev = D[i - 1], next = D[i];
    const lim = v6 ? 'hop limit' : 'TTL';
    if (i === 0) {
      if (n.k === 'phone') return { t: 'builds every header', d: 'The browser\'s request goes down the stack: ' + (msgKey === 'dns' ? 'the stub resolver writes a DNS query, the OS adds UDP and IP headers' : 'HTTP, then TLS (or QUIC), then the OS adds TCP or UDP and IP') + ', and the Wi-Fi chip adds the 802.11 header and sends radio symbols. The destination ' + (v6 ? 'IPv6' : 'IP') + ' address is not on the home network, so the frame is addressed to the router\'s MAC (learned with ' + (v6 ? 'neighbour discovery' : 'ARP') + ').' };
      if (n.k === 'edge') return { t: 'builds every header', d: 'The edge server is itself a client now: it opens (or reuses) its own TCP and TLS connection to the origin and writes a new HTTP request. Its source address is the edge\'s own, not yours.' };
      return { t: 'builds every header', d: 'The server writes the response and its stack wraps it: HTTP, TLS, TCP, IP, Ethernet. It simply swaps source and destination of what it received, so it answers ' + (nat ? 'the public address ' + A.pub4 + ', never your phone\'s private one.' : 'your phone\'s global address directly.') };
    }
    if (i === N.length - 1) {
      const t = n.kind === 'edge' ? 'unwraps, answers from cache or asks the origin' : 'unwraps every header';
      return { t, d: (n.k === 'phone' ? 'Your phone' : n.name) + ' checks the frame FCS, sees its own MAC, removes the link header; IP sees its own address and protocol ' + (prev.l4.lines[0].startsWith('UDP') ? '17' : '6') + '; ' + (prev.l4.lines[0].startsWith('UDP') ? 'UDP' : 'TCP') + ' port ' + prev.d1 + ' picks the program' + (msgKey === 'dns' ? ' (the resolver), which reads the query. It is the only box besides your phone that reads this header.' : '; TLS decrypts; only now is the HTTP message readable. Arrived with ' + lim + ' ' + prev.ttl + ' after ' + N.filter(x => x.kind === 'router' || x.kind === 'home').length + ' routers.') };
    }
    if (n.kind === 'l1') return { t: 'converts the signal only', d: 'The ONT turns electrical Ethernet signals into light on the shared fibre (and wraps the frame in a GPON GEM frame). It does not read or change MAC, IP or TCP: the Ethernet frame inside is the one the home router built for the ISP router.' };
    if (n.kind === 'home') {
      const natTxt = nat ? (back ? ' NAT looks up its table and rewrites the <b>destination</b>: ' + A.pub4 + ':' + prev.d1 + ' → ' + next.dst + ':' + next.d1 + ', and fixes both checksums.' : ' NAT rewrites the <b>source</b>: ' + prev.src + ':' + prev.s1 + ' → ' + next.src + ':' + next.s1 + ', records it in its table, and fixes the IP and ' + (next.l4.lines[0].startsWith('UDP') ? 'UDP' : 'TCP') + ' checksums.') : ' No NAT with IPv6: addresses and ports stay exactly as your phone wrote them; the firewall only notes the connection so the reply is allowed in.';
      return { t: nat ? 'routes + NAT (changes L2, L3, L4)' : 'routes (changes L2, L3)', d: 'The home router removes the ' + (back ? 'Ethernet' : 'Wi-Fi') + ' header, looks up the destination (' + (back ? 'on its LAN' : 'default route to the ISP') + '), lowers the ' + lim + ' ' + prev.ttl + ' → ' + next.ttl + '.' + natTxt + ' Then it builds a new ' + (back ? 'Wi-Fi' : 'Ethernet') + ' frame for the next link.' };
    }
    // ordinary router
    const sea = (next && next.lk.sea) ? ' The next link is a submarine cable: same Ethernet framing on top, the light is just carried thousands of km by the cable\'s optical repeaters, which amplify it without reading anything.' : '';
    return { t: 'routes (changes L2 + ' + lim + ')', d: n.name + ' in ' + n.where + ' checks the FCS and strips the incoming frame, reads only the destination address <code>' + prev.dst + '</code>, finds the longest matching prefix, lowers the ' + lim + ' ' + prev.ttl + ' → ' + next.ttl + (v6 ? '' : ' and recomputes the header checksum') + ', then builds a new frame with its own MAC as source and the next hop\'s MAC as destination. It never reads ' + (prev.l4.lines[0].startsWith('UDP') ? 'UDP' : 'TCP') + ', TLS or HTTP.' + sea };
  }

  // ---------- timing ----------
  const FIBRE = 200000; // km/s
  function pathKm(N, Lk) { return Lk.reduce((s, l) => s + l.km, 0); }
  function timing(protoKey, locKey) {
    const P = PROTO[protoKey];
    const srv = buildPath(locKey, 'server'), res = buildPath(locKey, 'resolver'), edge = buildPath(locKey, 'edge');
    const rtt = L => 2 * pathKm(null, L) / FIBRE * 1000;
    const rS = rtt(srv.Lk), rR = rtt(res.Lk), rE = rtt(edge.Lk);
    const rows = [['DNS lookup (to the ISP resolver, assuming it has the answer cached)', 1, rR]];
    if (P.cdn) { rows.push(['TCP handshake with the edge', 1, rE], ['TLS 1.3 handshake with the edge', 1, rE], ['HTTP request to the edge, cache HIT', 1, rE], ['(on a cache MISS, add one round trip edge → origin over an already open connection)', 1, rS - rE + 0.0]); }
    else if (P.tr === 'quic') rows.push(['QUIC handshake (transport + TLS 1.3 together)', 1, rS], ['HTTP/3 request and first byte of the response', 1, rS]);
    else rows.push(['TCP handshake (SYN, SYN-ACK)', 1, rS], ['TLS 1.3 handshake (ClientHello → ServerHello, Finished)', 1, rS], ['HTTP request and first byte of the response', 1, rS]);
    return { rows, rS, rR, rE, kmS: pathKm(null, srv.Lk), hops: srv.N.filter(n => n.kind === 'router' || n.kind === 'home').length, links: srv.Lk.length };
  }

  // ---------- rendering ----------
  const ST = { new: ['#4f8cff', 'built here'], same: ['#56627f', 'unchanged'], chg: ['#ffc145', 'changed'], none: ['#2c3856', 'not used'] };
  function matrix(R, cur, onPick) {
    const wrap = h('div', { class: 'scroll-x hevo-wrap' });
    const tbl = h('table', { class: 'hevo' });
    // header row: links
    const tr0 = h('tr', null, h('th', { class: 'hevo-corner' }, R.back ? 'Response ←' : 'Request →'));
    R.linkData.forEach((d, i) => tr0.append(h('th', { class: 'hevo-link' + (i === cur ? ' cur' : ''), onclick: () => onPick(i), title: 'Show this link' }, h('div', { class: 'hevo-ln' }, 'Link ' + (i + 1)), h('div', null, d.a.name + ' → ' + d.b.name), h('div', { class: 'hevo-med' }, d.lk.med + (d.lk.km >= 10 ? ' · ' + Math.round(d.lk.km).toLocaleString('en') + ' km' : '')))));
    tbl.append(tr0);
    R.rows.forEach(r => {
      const col = NET.L(r.n).color;
      const tr = h('tr', null, h('th', { class: 'hevo-layer', style: { borderLeft: '4px solid ' + col } }, h('span', { style: { color: col } }, r.short), ' ', r.name));
      r.cells.forEach((c, i) => {
        const [sc] = ST[c.st];
        tr.append(h('td', { class: 'hevo-cell st-' + c.st + (i === cur ? ' cur' : ''), style: { borderTop: '3px solid ' + sc }, onclick: () => onPick(i) }, c.v.map(x => h('div', null, x))));
      });
      tbl.append(tr);
    });
    wrap.append(tbl);
    return wrap;
  }
  function summary(R) {
    const n = R.linkData.length, routers = R.N.filter(x => x.kind === 'router' || x.kind === 'home').length;
    const cnt = k => { const r = R.rows.find(z => z.k === k); return r.cells.filter((c, i) => i && c.st === 'chg').length; };
    const total = Math.round(pathKm(R.N, R.Lk));
    const first = R.linkData[0], last = R.linkData[n - 1];
    const li = [
      `<b>Distance:</b> ${n} links, about ${total.toLocaleString('en')} km of cable${total > 2000 ? ', most of it in ' + (R.Lk.some(l => l.sea) ? 'submarine and long-haul fibre' : 'long-haul fibre') : ''}. Light in fibre needs about ${(total / FIBRE * 1000).toFixed(1)} ms for it, one way.`,
      `<b>Layer 1</b> changed ${cnt('l1')} times: radio, copper, light on a shared fibre, light on backbone fibre${R.Lk.some(l => l.sea) ? ', light through submarine repeaters' : ''}. Each link uses whatever medium suits it.`,
      `<b>Layer 2</b> was rebuilt on <b>every</b> link: ${n} different frames, ${cnt('l2')} changes. MAC addresses only ever name the two ends of one link.`,
      `<b>Layer 3</b>: the ${R.v6 ? 'hop limit' : 'TTL'} fell from ${first.ttl} to ${last.ttl} across ${routers} routers. ${R.nat ? 'The ' + (R.back ? 'destination' : 'source') + ' address was rewritten once, by NAT in your home router. ' : 'No address was ever rewritten. '}The ${R.back ? 'source' : 'destination'} address ${R.back ? first.src : last.dst} never changed.`,
      `<b>Layer 4</b>: ${R.nat ? 'ports rewritten once (NAT), ' : 'ports never rewritten, '}sequence numbers and the rest untouched. Only the two end hosts read this header.`,
      R.rows.find(z => z.k === 'sec').cells[0].st === 'none' ? `<b>Layers 5–7</b>: no encryption on this message: ${R.appVis}.` : `<b>Layers 5–7</b>: identical bytes on every link, ${R.appVis}.`
    ];
    return h('div', { class: 'devcard hevo-sum' }, h('h5', null, 'What changed from end to end'), h('ul', { html: li.map(x => '<li>' + x + '</li>').join('') }));
  }
  function compare(protoKey) {
    const W = 860, H = 200, svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram', preserveAspectRatio: 'xMidYMid meet' }); svg.style.minWidth = '620px';
    const keys = Object.keys(LOC), T2 = keys.map(k => timing(protoKey, k));
    const tot = t => t.rows.reduce((s, r) => s + (/cache MISS/.test(r[0]) ? 0 : r[2]), 0);
    const max = Math.max(...T2.map(tot)), X0 = 190, span = W - X0 - 120;
    svg.append(s('text', { x: 10, y: 16, 'font-size': 12, fill: '#cfe0ff', 'font-weight': 600 }, 'Minimum time to the first byte of the page, from distance alone (no queues, no server time)'));
    keys.forEach((k, i) => {
      const t = T2[i], y = 30 + i * 40; let x = X0;
      svg.append(s('text', { x: 10, y: y + 15, 'font-size': 11, fill: '#e6ebf5' }, LOC[k].short), s('text', { x: 10, y: y + 28, 'font-size': 9.5, fill: '#93a0bd' }, t.links + ' links, ' + t.hops + ' routers, ' + Math.round(t.kmS).toLocaleString('en') + ' km'));
      t.rows.forEach((r, j) => { if (/cache MISS/.test(r[0])) return; const w = Math.max(1.5, r[2] / max * span); svg.append(s('rect', { x, y: y + 4, width: w - 1, height: 22, rx: 3, fill: ['#38c793', '#4f8cff', '#c77dff', '#ff7a59'][j % 4] })); x += w; });
      svg.append(s('text', { x: x + 6, y: y + 20, 'font-size': 11.5, fill: '#ffc145', 'font-weight': 700 }, tot(t).toFixed(t && tot(t) < 10 ? 1 : 0) + ' ms'));
    });
    svg.append(s('text', { x: X0, y: H - 6, 'font-size': 10, fill: '#93a0bd' }, 'Colours: DNS, then each handshake / request round trip. Round trip = 2 × cable length ÷ 200,000 km/s.'));
    return svg;
  }

  NET.HeaderEvo = {
    compute, timing, LOC, PROTO, MSGS,
    mount(host, opts) {
      opts = opts || {};
      const st = { proto: opts.proto || 'https', loc: opts.loc || 'local', msg: opts.msg || 'get', cur: 0 };
      NET.clear(host);
      const ctr = h('div', { class: 'controls hevo-ctr' }), body = h('div'), explain = h('div', { class: 'hevo-explain' });
      host.append(ctr, body);
      const pSel = NET.select(Object.entries(PROTO).map(([k, v]) => [k, v.label]), st.proto, e => { st.proto = e.target.value; if (!MSGS[st.proto].some(m => m[0] === st.msg)) st.msg = 'get'; buildMsg(); st.cur = 0; draw(); });
      const lSel = NET.select(Object.entries(LOC).map(([k, v]) => [k, v.label]), st.loc, e => { st.loc = e.target.value; st.cur = 0; draw(); });
      const mBox = h('span');
      function buildMsg() { NET.clear(mBox); const m = NET.select(MSGS[st.proto], st.msg, e => { st.msg = e.target.value; st.cur = 0; draw(); }); mBox.append(m); }
      buildMsg();
      const prev = NET.btn('◀ Previous link', 'Move to the previous link', () => { st.cur = Math.max(0, st.cur - 1); draw(); });
      const next = NET.btn('Next link ▶', 'Move to the next link', () => { st.cur++; draw(); });
      ctr.append(h('div', { class: 'group' }, NET.field('Server', lSel, 'Where the web server is'), NET.field('Protocol stack', pSel, 'Which protocols carry the page'), NET.field('Message', mBox, 'Which packet of the page load to follow')), h('div', { class: 'group' }, prev, next));
      function draw() {
        const R = compute(st.proto, st.loc, st.msg);
        st.cur = Math.min(st.cur, R.linkData.length - 1);
        prev.disabled = st.cur === 0; next.disabled = st.cur === R.linkData.length - 1;
        NET.clear(body);
        const d = R.linkData[st.cur], act = R.acts[st.cur], arr = R.acts[R.linkData.length];
        const legend = h('div', { class: 'hevo-legend' }, ...Object.entries(ST).map(([k, [c, l]]) => h('span', null, h('i', { style: { background: c } }), l)), h('span', { class: 'muted' }, 'Click a column to read what happened there.'));
        NET.clear(explain);
        explain.append(h('div', { class: 'hevo-step' },
          h('div', null, h('b', null, 'At ' + d.a.name + ' (' + d.a.where + '): '), h('span', { class: 'hevo-tag' }, act.t), h('div', { html: act.d })),
          st.cur === R.linkData.length - 1 ? h('div', { style: { marginTop: '8px' } }, h('b', null, 'At ' + d.b.name + ' (' + d.b.where + '): '), h('span', { class: 'hevo-tag' }, arr.t), h('div', { html: arr.d })) : null,
          h('div', { class: 'muted', style: { marginTop: '6px' } }, 'On link ' + (st.cur + 1) + ' of ' + R.linkData.length + ': ' + d.lk.med + (d.lk.km >= 1 ? ', about ' + Math.round(d.lk.km).toLocaleString('en') + ' km (' + (d.lk.km / FIBRE * 1000).toFixed(d.lk.km > 200 ? 1 : 3) + ' ms)' : '') + '.')));
        body.append(legend, matrix(R, st.cur, i => { st.cur = i; draw(); }), explain, summary(R));
        if (R.msgKey === 'dns') body.append(h('p', { class: 'cap' }, 'The DNS query goes only as far as your ISP\'s resolver, whatever server you chose: in the usual case the resolver already has the answer cached. On a cache miss it asks the root, the .org servers and example.org\'s own name servers, which can be anywhere in the world.'));
        if (R.P.cdn && R.msgKey !== 'origin') body.append(h('p', { class: 'cap' }, 'With a CDN, DNS returns the address of an edge server near you, so the request never crosses an ocean. Choosing a far server above only changes step 3, the edge\'s own request to the origin, which happens on a cache miss.'));
        if (!opts.embedded) { body.append(h('div', { class: 'devcard', style: { marginTop: '10px' } }, h('h5', null, 'Same headers, different distance'), h('div', { class: 'scroll-x' }, compare(st.proto)), h('p', { class: 'cap' }, 'The header formats in the table do not depend on distance at all. Distance only adds links (more frames, more TTL decrements) and, above all, time: every round trip of the handshakes is paid at the speed of light in fibre.'))); }
        if (opts.onChange) opts.onChange(R, st);
      }
      draw();
      return { state: st, redraw: draw };
    }
  };

  // ---------- the capstone lesson ----------
  NET.register({
    id: 'headers', cat: 'found', icon: '🎓', title: 'Capstone: what happens when you click a link?',
    desc: 'The classic interview question, answered with everything you have learned: every layer\'s header on every link, from the tap on your phone to a server in Brussels, Frankfurt, the US or Sydney, for HTTPS over TCP, HTTP/3 over QUIC, IPv6 and a CDN.',
    tags: 'capstone synthesis interview what happens when you type a url click a link headers hop by hop encapsulation every layer dns tcp tls quic http3 ipv6 cdn nat ttl mac submarine cable latency round trip distance',
    theory: `<p><b>A complete interview answer</b>, in order: 1. The browser parses the URL and checks its caches (and the HSTS list, which forces HTTPS). 2. <b>DNS</b>: browser cache, OS cache, then a query to the configured resolver, which answers from its cache or walks root → TLD → authoritative servers. 3. To send anything off the LAN the OS needs the gateway's MAC: <b>ARP</b> (IPv4) or neighbour discovery (IPv6). 4. <b>TCP</b> three-way handshake (or QUIC, which merges transport and crypto handshakes). 5. <b>TLS 1.3</b> handshake: key exchange, certificate check against trusted authorities, one round trip. 6. <b>HTTP</b> request; the server (often behind a load balancer or CDN) builds the response. 7. The browser parses the HTML, discovers CSS, JavaScript and images, and fetches them, usually over the same connection (HTTP/2 or HTTP/3 multiplex them). 8. Layout and paint.</p>
      <p><b>Along the way</b> each packet crosses the home router (NAT for IPv4), the ISP's access and core routers, an exchange point or transit provider, possibly several long-haul and submarine links, and the datacenter's routers. At every hop: new layer-2 frame, TTL minus one, nothing above layer 3 read (except NAT, which touches ports).</p>
      <p><b>Distance</b> sets the floor on delay: light in fibre covers about 200 km per millisecond, and real cable routes are longer than straight lines. That is why handshakes that cost round trips matter so much, why TLS 1.3 and QUIC cut them, and why CDNs put copies of popular content close to users.</p>
      <p>Book reference: section 7.3 (the web, including the steps of fetching a page), with 5.6, 6.5 and 8.6.3 (TLS) for the layers below. Distances here are straight-line distances between cities; real cables are longer, so real delays are higher.</p>`,
    mount(el) {
      const L = NET.lesson(el, this, {
        intro: `<h3>Put it all together</h3>
          <p>"What happens when you click a link?" is a favourite interview question because a good answer uses every layer. You now have all the pieces. This lesson lays them side by side: <b>every header of every layer, on every link</b>, from your phone in Louvain-la-Neuve to the server, so you can see in one table who builds each header, who reads it, who changes it, and who never touches it.</p>
          <h3>The story in eight steps</h3>
          <ol><li><b>Name to address.</b> The browser needs an IP address for <code>www.example.org</code>: it asks ${T('dns', 'DNS')} (message 1 in the selector).</li>
          <li><b>First hop.</b> The server is not on your Wi-Fi, so every frame goes to the home router's MAC, found with ${T('arp', 'ARP')}.</li>
          <li><b>Connection.</b> A ${T('tcp', 'TCP')} handshake (SYN, SYN-ACK, ACK), or with HTTP/3 a ${T('quic', 'QUIC')} handshake over UDP.</li>
          <li><b>Security.</b> A ${T('tls', 'TLS')} 1.3 handshake agrees on keys and checks the server's certificate. From here on, the content is encrypted.</li>
          <li><b>Request.</b> The HTTP GET, inside TLS, inside TCP, inside IP, inside a new frame on each link.</li>
          <li><b>Across the world.</b> Every router strips the frame, reads the destination IP, lowers the TTL and builds a new frame. Your home router also applies ${T('nat', 'NAT')}.</li>
          <li><b>Response.</b> The server's answer takes the reverse path, NAT translating it back at your door.</li>
          <li><b>Rendering.</b> The browser parses the HTML and fetches the other resources it references, mostly over the same connection.</li></ol>
          <div class="keyidea"><b>Key idea.</b> Distance changes <b>how many</b> links and routers there are and <b>how long</b> it takes, but not <b>what</b> happens at each one. A packet to Sydney has the same headers as a packet to Brussels; it just gets more fresh link headers and loses more TTL on the way, and every round trip costs over 100 ms more.</div>
          <p>Choose a server location and a protocol stack, then follow a message link by link. The colour above each cell says whether that header was <span style="color:#4f8cff">built</span>, <span style="color:#ffc145">changed</span> or left <span style="color:#8b93ad">unchanged</span> on that link. Try the same message with Brussels and Sydney: the columns multiply, the rows tell the same story.</p>`,
        quiz: [
          { q: 'Your packet travels to Sydney over 11 links. How many different layer-2 headers does it carry on the way?', opts: ['One, set by your phone', '11: a new frame on every link', '2: Wi-Fi and Ethernet'], a: 1, why: 'Every box that works at layer 3 or above builds a new frame for the next link, and the ONT re-wraps it for the fibre. MAC addresses only ever describe one link.' },
          { q: 'With IPv4 and a home router, which header fields are different on the first link and on the last link of the request (ignoring layer 2)?', opts: ['Only the TTL', 'TTL, checksum, source IP and source port (NAT)', 'Everything, because the request was re-encrypted'], a: 1, why: 'Routers lower the TTL (and fix the checksum); NAT rewrites the source address and port. The destination, the TCP sequence numbers, TLS and HTTP are unchanged end to end.' },
          { q: 'Why does a page from a Sydney server take much longer to start loading than one from Brussels, even with a fast connection?', opts: ['Because the headers are bigger', 'Because each round trip of DNS, TCP, TLS and HTTP is paid over about 17,000 km of fibre each way', 'Because more routers read the HTTP content'], a: 1, why: 'Bandwidth does not shorten the distance. Several handshake round trips, each well over 100 ms, add up before the first byte arrives. A CDN edge in Brussels removes most of that.' },
          { q: 'Which device on the path to Sydney reads the HTTP request?', opts: ['Every router, to choose a route', 'None except the server (with TLS); a CDN edge reads it only because the site gave it its certificate', 'The submarine cable repeaters'], a: 1, why: 'Routers forward on the IP header. TLS keeps the HTTP content unreadable to them. A CDN edge is an endpoint of its own TLS connection, on behalf of the website.' }
        ],
        see: [['journey', 'the same path animated packet by packet, with the handshakes in order'], ['dns', 'what happens when the resolver does not have the answer'], ['tls', 'what is inside the TLS handshake'], ['cdn', 'how a CDN chooses the nearby edge']]
      });
      const ui = NET.HeaderEvo.mount(L.stage, { onChange: (R, st) => {
        const t = timing(st.proto, st.loc);
        NET.msg(L.explain, LOC[st.loc].short + ' · ' + MSGS[st.proto].find(m => m[0] === st.msg)[1].replace(/^\d · /, ''),
          `The server path has <b>${t.links} links</b> and <b>${t.hops} routers</b> (counting your home router), about ${Math.round(t.kmS).toLocaleString('en')} km of cable in straight lines. One round trip therefore costs at least <b>${t.rS.toFixed(t.rS < 10 ? 2 : 0)} ms</b>.<br><br>Time to the first byte of the page, from distance alone:<br>` +
          t.rows.map(r => '• ' + r[0] + ': ' + (r[2] < 0.5 ? r[2].toFixed(2) : r[2].toFixed(r[2] < 10 ? 1 : 0)) + ' ms').join('<br>') + `<br><br><span class="muted">Straight-line distances; real cables are longer, routers add queueing, and the server needs time to answer, so measured times are higher.</span>`);
      } });
      void ui; void T;
    }
  });
})();
