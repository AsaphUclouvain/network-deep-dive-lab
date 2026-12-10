/* learn.js — the "go back to the basics" layer: glossary pop-overs, automatic term links,
   prerequisite chips for every simulation, and the ordered Foundations path. */
(function (G) {
  'use strict';
  const NET = G.NET;
  const { h } = NET;

  // ---------- Foundations path (order matters: each lesson only assumes the earlier ones) ----------
  NET.PATH = ['f-network', 'f-layers', 'f-packet', 'f-addresses', 'f-devices', 'f-router', 'f-homerouter', 'f-ipaddr', 'f-names', 'f-scales', 'f-p2p', 'headers'];

  // ---------- Glossary ----------
  // key: { t: term, d: plain definition, l: lesson that explains it, a: aliases auto-linked in text (case-sensitive) }
  NET.GLOSS = {
    host: { t: 'Host (end system)', d: 'A machine at the edge of the network that runs applications: your phone, a laptop, a server. Hosts create and consume data; routers in the middle only forward it.', l: 'f-network', a: ['end system', 'end systems'] },
    packet: { t: 'Packet', d: 'A small, self-contained chunk of data with a header that says where it goes. Long messages are cut into many packets that travel independently. At layer 3 the unit is called a packet.', l: 'f-network', a: ['packets', 'packet'] },
    pswitch: { t: 'Packet switching', d: 'Links are shared: packets from many conversations queue and take turns on each link, and every router stores a whole packet before forwarding it. The Internet works this way. Opposite: circuit switching.', l: 'f-network', a: ['packet switching', 'packet-switched'] },
    cswitch: { t: 'Circuit switching', d: 'A fixed path with reserved capacity is set up for a whole call before any data flows (the classic telephone network). Guaranteed rate, but the capacity is wasted when nobody talks.', l: 'f-network', a: ['circuit switching', 'circuit-switched'] },
    storefwd: { t: 'Store-and-forward', d: 'A router receives the entire packet, checks it, and only then sends it out on the next link. Each hop therefore adds a full transmission time plus any time spent waiting in the queue.', l: 'f-network', a: ['store-and-forward'] },
    protocol: { t: 'Protocol', d: 'An agreement between two peers on the same layer: the message formats, their meaning, and the order in which they are exchanged. HTTP, TCP, IP and Ethernet are protocols.', l: 'f-layers', a: ['protocol', 'protocols'] },
    layer: { t: 'Layer', d: 'One level in a stack of protocols. Each layer offers a service to the layer above and uses the service of the layer below, so each can be designed and replaced on its own.', l: 'f-layers', a: [] },
    encap: { t: 'Encapsulation', d: 'Each layer wraps the data it receives from above in its own header (and sometimes a trailer) before handing it down. The receiver unwraps the layers in the reverse order.', l: 'f-layers', a: ['encapsulation', 'encapsulated', 'decapsulation', 'decapsulates'] },
    header: { t: 'Header', d: 'Control information placed in front of the data: addresses, lengths, sequence numbers, checksums. Each field has a fixed position and size so the receiver knows where to read it.', l: 'f-packet', a: ['header', 'headers'] },
    payload: { t: 'Payload', d: 'The data a layer carries for the layer above. For IP, the payload is usually a TCP segment or a UDP datagram.', l: 'f-packet', a: ['payload'] },
    frame: { t: 'Frame', d: 'The layer-2 unit that crosses one link (one Wi-Fi hop, one Ethernet cable). Its header holds MAC addresses. A new frame is built on every link.', l: 'f-addresses', a: ['frame', 'frames'] },
    segment: { t: 'Segment', d: 'The TCP unit: a TCP header (ports, sequence and acknowledgement numbers, flags, window) plus application data. It travels inside an IP packet.', l: 'f-layers', a: ['segment', 'segments'] },
    checksum: { t: 'Checksum', d: 'A number computed from the bytes of a header or message. The receiver recomputes it; if the two differ, the data was damaged and is dropped. IPv4 headers carry one that routers must update.', l: 'f-packet', a: ['checksum', 'checksums'] },
    ttl: { t: 'TTL (time to live)', d: 'An IPv4 header field that every router decrements by one. At zero the packet is dropped and an ICMP "time exceeded" message is sent back, so packets caught in a routing loop cannot circle forever. IPv6 calls it Hop Limit.', l: 'f-router', a: ['Hop Limit'] },
    mac: { t: 'MAC address', d: 'A 48-bit address of a network interface (for example aa:bb:cc:11:22:33). Used only to deliver a frame across one local link; it is replaced at every router.', l: 'f-addresses', a: ['MAC address', 'MAC addresses'] },
    ip: { t: 'IP address', d: 'The address of an interface on the Internet (IPv4: 32 bits, IPv6: 128 bits). It identifies the destination network and the interface within it, and it stays the same from source to destination unless NAT rewrites it.', l: 'f-addresses', a: ['IP address', 'IP addresses', 'IPv4 address', 'IPv6 address'] },
    port: { t: 'Port number', d: 'A 16-bit number in the TCP or UDP header that picks which program on a host receives the data (443 for HTTPS, 53 for DNS). The IP address finds the machine; the port finds the program.', l: 'f-addresses', a: ['port number', 'port numbers', 'source port', 'destination port'] },
    socket: { t: 'Socket / 5-tuple', d: 'A connection is identified by five values: protocol, source IP, source port, destination IP, destination port. Two connections differ in at least one of them.', l: 'f-addresses', a: ['5-tuple'] },
    nic: { t: 'Interface (NIC)', d: 'The hardware that attaches a device to one link: a Wi-Fi radio, an Ethernet port. Addresses belong to interfaces, not to whole machines, so a router has one per link.', l: 'f-addresses', a: ['network interface'] },
    hub: { t: 'Hub / repeater', d: 'A layer-1 device: it regenerates the electrical signal and copies every bit out of every other port. It does not understand frames or addresses.', l: 'f-devices', a: ['hub', 'hubs', 'repeater', 'repeaters'] },
    switch: { t: 'Switch (bridge)', d: 'A layer-2 device that joins machines of one LAN. It learns which MAC address sits behind which port and forwards each frame only out of the right port. It never changes the IP packet.', l: 'f-devices', a: ['switch', 'switches'] },
    router: { t: 'Router', d: 'A layer-3 device that joins different networks. For each packet it looks up the destination IP address in its forwarding table, decrements the TTL, and sends the packet in a new frame on the chosen next link.', l: 'f-router', a: ['router', 'routers'] },
    gateway: { t: 'Default gateway', d: 'The router a host sends a packet to when the destination is not on its own subnet. On a home network it is the home router, often 192.168.1.1.', l: 'f-homerouter', a: ['default gateway'] },
    modem: { t: 'Modem / ONT', d: 'Converts between the home network and the physical line of the ISP: DSL over phone wires, DOCSIS over TV cable, or an ONT for fibre. A pure modem works at layers 1 and 2; many ISP boxes add a router too.', l: 'f-homerouter', a: ['modem', 'modems', 'ONT'] },
    ap: { t: 'Wi-Fi access point', d: 'The radio part of a home router: it bridges Wi-Fi frames to the wired LAN. It is a layer-2 function, like a switch.', l: 'f-homerouter', a: ['access point'] },
    nat: { t: 'NAT', d: 'Network address translation: the home router replaces the private source IP and port of outgoing packets with its own public IP and a chosen port, remembers the mapping, and reverses it for replies.', l: 'f-homerouter', a: ['NAT'] },
    cgnat: { t: 'Carrier-grade NAT', d: 'NAT done again by the ISP, so many customers share one public IPv4 address. Customers then get an address from 100.64.0.0/10 instead of a public one.', l: 'f-ipaddr', a: ['CGNAT', 'carrier-grade NAT'] },
    dhcp: { t: 'DHCP', d: 'The protocol a device uses when it joins a network to get an IP address, a subnet mask, a default gateway and DNS servers, for a limited time called a lease.', l: 'f-homerouter', a: ['DHCP'] },
    arp: { t: 'ARP', d: 'Address Resolution Protocol: "who has IP 192.168.1.1? Tell me your MAC address." It is broadcast on the local network and lets a host fill in the destination MAC of a frame.', l: 'f-addresses', a: ['ARP'] },
    firewall: { t: 'Firewall', d: 'Rules that decide which packets may pass. A home router allows replies to connections started from inside and drops unsolicited traffic from outside.', l: 'f-homerouter', a: ['firewall'] },
    privip: { t: 'Private address', d: 'Ranges reserved for internal use (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16). Every home may reuse them, so they are not routed on the public Internet and need NAT to go out.', l: 'f-ipaddr', a: ['private address', 'private addresses', 'private IP'] },
    pubip: { t: 'Public address', d: 'An address that is unique on the whole Internet and reachable from it. Blocks come from IANA, through a regional registry, to an ISP or an organisation.', l: 'f-ipaddr', a: ['public address', 'public IP'] },
    subnet: { t: 'Subnet', d: 'A block of consecutive addresses that share the same prefix and sit on one link or LAN. Hosts in the same subnet talk directly; anything else goes through a router.', l: 'f-ipaddr', a: ['subnet', 'subnets'] },
    prefix: { t: 'Prefix (CIDR)', d: 'The network part of an address, written as /n: 192.168.1.0/24 means the first 24 bits name the network and the remaining 8 bits number up to 256 addresses inside it.', l: 'f-ipaddr', a: ['prefix', 'CIDR'] },
    lpm: { t: 'Longest-prefix match', d: 'When several forwarding-table entries contain the destination address, the router uses the most specific one (the longest prefix).', l: 'f-router', a: ['longest-prefix match', 'longest prefix match'] },
    fwtable: { t: 'Forwarding table', d: 'The router\'s table of prefix → next hop and outgoing interface, consulted for every packet. It is filled by routing protocols or configuration.', l: 'f-router', a: ['forwarding table', 'routing table'] },
    ctrlplane: { t: 'Control plane vs data plane', d: 'The control plane builds the forwarding table (routing protocols, slowly, in software). The data plane uses it to forward each packet (fast, often in hardware).', l: 'f-router', a: ['control plane', 'data plane'] },
    isp: { t: 'ISP', d: 'Internet service provider: the company that connects you to the Internet. Large ISPs connect to each other directly or buy transit from bigger ones.', l: 'f-scales', a: ['ISP', 'ISPs'] },
    pop: { t: 'POP (point of presence)', d: 'A building where an ISP\'s access lines end and its routers connect them to the ISP backbone.', l: 'f-scales', a: ['POP', 'point of presence'] },
    ixp: { t: 'IXP (Internet exchange point)', d: 'A building with a big shared switch where many networks connect and exchange traffic directly. Belgium\'s is BNIX, in Brussels.', l: 'f-scales', a: ['IXP', 'IXPs', 'Internet exchange'] },
    peering: { t: 'Peering vs transit', d: 'Peering: two networks exchange their own customers\' traffic, usually without paying. Transit: a network pays a bigger one to reach the whole Internet.', l: 'f-scales', a: ['peering'] },
    as: { t: 'Autonomous system (AS)', d: 'A network run by one organisation with one routing policy, identified by a number (ASN). The Internet is a network of tens of thousands of ASes.', l: 'f-scales', a: ['autonomous system', 'AS number'] },
    bgp: { t: 'BGP', d: 'Border Gateway Protocol: the routing protocol between autonomous systems. Each AS announces the prefixes it can reach; policy decides which route is used.', l: 'f-scales', a: ['BGP'] },
    lan: { t: 'LAN', d: 'Local area network: one building or home, usually Ethernet and Wi-Fi joined by switches. Its scale is a matter of distance and ownership, not a protocol layer.', l: 'f-scales', a: ['LAN', 'LANs'] },
    wan: { t: 'WAN', d: 'Wide area network: spans a country or a continent, built from long links between routers owned by a carrier.', l: 'f-scales', a: ['WAN'] },
    dns: { t: 'DNS', d: 'The Domain Name System: a distributed, hierarchical database that turns names such as www.example.com into IP addresses and other records.', l: 'f-names', a: ['DNS'] },
    resolver: { t: 'Recursive resolver', d: 'The DNS server (from your ISP, or a public one) that does the work of asking root, TLD and authoritative servers for you, and caches the answers.', l: 'f-names', a: ['recursive resolver', 'resolver'] },
    authns: { t: 'Authoritative server', d: 'The DNS server that holds the official records for a zone, such as example.com. Its answers are the source of truth that resolvers cache.', l: 'f-names', a: ['authoritative server', 'authoritative name server'] },
    rir: { t: 'IANA and the RIRs', d: 'IANA hands large address blocks to five regional Internet registries (RIPE NCC for Europe, ARIN, APNIC, LACNIC, AFRINIC), which allocate them to ISPs and organisations.', l: 'f-ipaddr', a: ['RIPE NCC', 'IANA'] },
    broadcast: { t: 'Broadcast', d: 'Sending to every machine on the local network at once. At layer 2 the destination MAC is ff:ff:ff:ff:ff:ff. Routers do not forward broadcasts, which is what bounds a LAN.', l: 'f-devices', a: ['broadcast'] },
    mtu: { t: 'MTU', d: 'Maximum transmission unit: the largest packet a link can carry in one frame (1500 bytes on Ethernet).', l: 'f-packet', a: ['MTU'] },
    tcp: { t: 'TCP', d: 'Transmission Control Protocol: a reliable, ordered byte stream between two programs, with connection setup, acknowledgements, retransmission and congestion control.', l: 'f-layers', a: ['TCP'] },
    udp: { t: 'UDP', d: 'User Datagram Protocol: just ports, a length and a checksum on top of IP. No connection, no retransmission. Used by DNS, video calls and QUIC.', l: 'f-layers', a: ['UDP'] },
    tls: { t: 'TLS', d: 'Transport Layer Security: encrypts and authenticates an application stream (HTTPS is HTTP inside TLS). Routers along the way can see IP and TCP headers but not the HTTP inside.', l: 'headers', a: ['TLS'] },
    http: { t: 'HTTP', d: 'Hypertext Transfer Protocol: requests (GET /page) and responses (200 OK) with text headers like Host and Content-Type. Only the two ends, and proxies they trust, read it.', l: 'headers', a: ['HTTP'] },
    proxy: { t: 'Proxy / load balancer', d: 'An application-level middlebox that ends one TCP/TLS connection and opens another. Unlike a router it reads and may add HTTP headers, such as X-Forwarded-For or Via.', l: 'headers', a: ['reverse proxy', 'load balancer', 'proxy'] },
    backbone: { t: 'Backbone', d: 'The long-distance links and routers of an ISP that join its points of presence (POPs) in different cities, usually high-capacity fibre.', l: 'f-scales', a: ['backbone', 'backbones'] },
    p2p: { t: 'Peer-to-peer', d: 'Every participant is both client and server: peers download pieces from each other, so capacity grows with the number of users. BitTorrent is the classic example.', l: 'f-p2p', a: ['peer-to-peer', 'P2P'] },
    tracker: { t: 'Tracker / swarm', d: 'In BitTorrent, the swarm is the set of peers sharing one file; the tracker is a server that tells a newcomer which peers are in the swarm.', l: 'f-p2p', a: ['tracker', 'swarm'] },
    dht: { t: 'DHT', d: 'Distributed hash table: a lookup service spread over the peers themselves, with no central server. Chord arranges peers on a ring and finds any key in about log2(N) hops.', l: 'f-p2p', a: ['DHT', 'distributed hash table', 'Chord'] },
    unicast: { t: 'Unicast, multicast, anycast', d: 'Unicast: to one interface. Multicast: to a group that asked to receive. Anycast: the same address announced from many places, delivered to the nearest one (used by DNS root servers and CDNs).', l: 'f-ipaddr', a: ['anycast', 'multicast'] }
  };

  // ---------- Prerequisites: which basics each simulation assumes ----------
  NET.PREREQ = {
    journey: ['f-network', 'f-addresses', 'f-homerouter', 'f-router', 'f-names', 'headers'],
    encap: ['f-layers', 'f-packet'], models: ['f-layers'],
    nat: ['f-ipaddr', 'f-homerouter'], subnet: ['f-ipaddr', 'f-packet'], lpm: ['f-router', 'f-ipaddr'], arp: ['f-addresses', 'f-devices'],
    dhcp: ['f-homerouter', 'f-addresses'], traceroute: ['f-router'], dijkstra: ['f-router', 'f-scales'], frag: ['f-packet', 'f-router'],
    switch: ['f-devices', 'f-addresses'], dns: ['f-names'], http: ['f-layers', 'headers'], tls: ['headers'],
    tcp: ['f-layers', 'f-addresses'], udp: ['f-layers'], cong: ['f-network']
  };
  NET.lessonTitle = id => { const s = NET.sims.find(x => x.id === id); return s ? s.title : id; };

  // A clickable term inside generated HTML strings
  const defText = g => { const t = g.t.replace(/ \(.*\)$/, '').split(' / ')[0]; return /^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t; };
  NET.T = (key, text) => `<span class="gterm" tabindex="0" data-term="${key}">${text || defText(NET.GLOSS[key])}</span>`;
  // A link to a lesson inside generated HTML strings
  NET.LL = (id, text) => `<a class="lesson-link" href="#/${id}">${text || NET.lessonTitle(id)}</a>`;

  // ---------- Pop-over ----------
  let pop = null, popFor = null;
  function closePop() { if (pop) pop.remove(); pop = null; popFor = null; }
  function showPop(el) {
    const g = NET.GLOSS[el.getAttribute('data-term')];
    if (!g) return;
    if (popFor === el) return;
    closePop();
    const here = (location.hash.match(/^#\/(.+)$/) || [])[1];
    pop = h('div', { class: 'gpop', role: 'dialog' },
      h('b', null, g.t), h('p', null, g.d),
      g.l && g.l !== here ? h('a', { class: 'lesson-link', href: '#/' + g.l, onclick: () => rememberReturn() }, '📘 Learn it: ' + NET.lessonTitle(g.l) + ' →') : h('small', null, 'Explained in this lesson.'));
    document.body.appendChild(pop);
    const r = el.getBoundingClientRect(), pw = Math.min(320, window.innerWidth - 16);
    pop.style.width = pw + 'px';
    let x = r.left + window.scrollX; x = Math.max(8 + window.scrollX, Math.min(x, window.scrollX + window.innerWidth - pw - 8));
    let y = r.bottom + window.scrollY + 6;
    const ph = pop.offsetHeight;
    if (r.bottom + ph + 12 > window.innerHeight && r.top > ph + 12) y = r.top + window.scrollY - ph - 6;
    pop.style.left = x + 'px'; pop.style.top = y + 'px';
    popFor = el;
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('.gterm');
    if (t) { e.preventDefault(); popFor === t ? closePop() : showPop(t); return; }
    if (pop && !e.target.closest('.gpop')) closePop();
    const a = e.target.closest('a.lesson-link');
    if (a) rememberReturn();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closePop();
    if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('gterm')) showPop(e.target);
  });
  window.addEventListener('hashchange', closePop);
  window.addEventListener('resize', closePop);

  // Remember where the learner came from, so a lesson can offer "back to where you were".
  function rememberReturn() {
    const id = (location.hash.match(/^#\/(.+)$/) || [])[1];
    if (!id || NET.PATH.includes(id)) return;
    try { sessionStorage.setItem('netReturn', id); } catch (e) { /* private mode */ }
  }

  // ---------- Automatic term links in prose ----------
  // Wraps the first occurrence of each glossary alias in .explain, .theory, .lesson-text blocks.
  const ALIASES = [];
  Object.entries(NET.GLOSS).forEach(([k, g]) => (g.a || []).forEach(a => ALIASES.push([a, k])));
  ALIASES.sort((x, y) => y[0].length - x[0].length);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const RX = new RegExp('(^|[^A-Za-z0-9_-])(' + ALIASES.map(a => esc(a[0])).join('|') + ')(?![A-Za-z0-9_])', 'g');
  const KEY = {}; ALIASES.forEach(([a, k]) => KEY[a] = k);
  NET.autoTerm = function (root) {
    if (!root || root.dataset.termed === '1') return;
    const seen = new Set([...root.querySelectorAll('.gterm')].map(x => x.getAttribute('data-term')));
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('a,button,code,.gterm,svg,select,option,h4,b.k,.mono,.tbl,.gpop,label') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(n => {
      const txt = n.nodeValue; RX.lastIndex = 0;
      let m, last = 0, out = null;
      while ((m = RX.exec(txt))) {
        const key = KEY[m[2]];
        if (seen.has(key)) continue;
        seen.add(key);
        out = out || document.createDocumentFragment();
        const start = m.index + m[1].length;
        out.append(document.createTextNode(txt.slice(last, start)));
        out.append(h('span', { class: 'gterm auto', tabindex: '0', 'data-term': key }, m[2]));
        last = start + m[2].length;
      }
      if (out) { out.append(document.createTextNode(txt.slice(last))); n.replaceWith(out); }
    });
    root.dataset.termed = '1';
  };
  let pending = false;
  function scan() {
    pending = false;
    document.querySelectorAll('#app .explain, #app .theory > div, #app .lesson-text').forEach(el => {
      // re-scan when content was replaced (explain panels are rewritten at every step)
      if (el.dataset.termed === '1' && el.dataset.sig === String(el.textContent.length)) return;
      el.dataset.termed = '0';
      NET.autoTerm(el);
      el.dataset.sig = String(el.textContent.length);
    });
  }
  const mo = new MutationObserver(() => { if (!pending) { pending = true; requestAnimationFrame(scan); } });
  document.addEventListener('DOMContentLoaded', () => mo.observe(document.getElementById('app'), { childList: true, subtree: true }));


  // ---------- Lesson page: prose, then the interactive part, then a self-check and links ----------
  NET.lesson = function (el, sim, o) {
    NET.clear(el);
    const intro = h('article', { class: 'lesson-text', html: o.intro || '' });
    const inter = h('div');
    el.append(intro, inter);
    const L = NET.layout(inter, sim);
    L.intro = intro;
    const foot = h('div', { class: 'lesson-foot' });
    if (o.quiz && o.quiz.length) foot.append(NET.quiz(o.quiz));
    if (o.see && o.see.length) {
      foot.append(h('div', { class: 'seealso' }, h('h4', null, 'Where this shows up next'),
        h('ul', null, o.see.map(([id, why]) => h('li', null, h('a', { class: 'lesson-link', href: '#/' + id }, NET.lessonTitle(id)), ' — ', why)))));
    }
    if (o.after) el.append(h('article', { class: 'lesson-text', html: o.after, style: { marginTop: '12px' } }));
    el.append(foot);
    return L;
  };
  NET.quiz = function (items) {
    const box = h('div', { class: 'quiz' }, h('h4', null, 'Check yourself'));
    items.forEach((it, qi) => {
      const fb = h('div', { class: 'qfb' });
      const opts = h('div', { class: 'qopts' });
      it.opts.forEach((t, i) => opts.append(NET.btn(t, 'Choose this answer', e => {
        [...opts.children].forEach(b => b.classList.remove('right', 'wrong'));
        e.currentTarget.classList.add(i === it.a ? 'right' : 'wrong');
        fb.className = 'qfb ' + (i === it.a ? 'ok' : 'no');
        fb.innerHTML = (i === it.a ? '<b>Right.</b> ' : '<b>Not quite.</b> ') + it.why;
      })));
      box.append(h('div', { class: 'qitem' }, h('div', { class: 'q', html: (qi + 1) + '. ' + it.q }), opts, fb));
    });
    return box;
  };

  // ---------- Bar under the title of every simulation ----------
  NET.learnBar = function (sim) {
    const bar = h('div', { class: 'learnbar' });
    const idx = NET.PATH.indexOf(sim.id);
    let ret = null; try { ret = sessionStorage.getItem('netReturn'); } catch (e) { /* ignore */ }
    if (idx >= 0) {
      const prev = NET.PATH[idx - 1], next = NET.PATH[idx + 1];
      const steps = h('div', { class: 'pathdots', 'aria-label': 'Foundations path' }, NET.PATH.map((id, i) => h('a', { href: '#/' + id, class: 'pdot' + (i === idx ? ' cur' : i < idx ? ' done' : ''), title: (i + 1) + '. ' + NET.lessonTitle(id), 'data-help': 'Foundations ' + (i + 1) + ': ' + NET.lessonTitle(id) }, String(i + 1))));
      bar.append(...[h('span', { class: 'lbl' }, 'Foundations · ' + (idx + 1) + ' of ' + NET.PATH.length), steps,
        prev ? h('a', { class: 'btn', href: '#/' + prev, 'data-help': 'Previous lesson: ' + NET.lessonTitle(prev) }, '◀ ' + NET.lessonTitle(prev)) : null,
        next ? h('a', { class: 'btn primary', href: '#/' + next, 'data-help': 'Next lesson: ' + NET.lessonTitle(next) }, NET.lessonTitle(next) + ' ▶') : h('a', { class: 'btn primary', href: '#/journey' }, 'Now follow the packet journey ▶')].filter(Boolean));
      if (ret && ret !== sim.id && NET.sims.find(s => s.id === ret)) bar.append(h('a', { class: 'btn ret', href: '#/' + ret, 'data-help': 'Go back to the simulation you were in, at the same step' }, '↩ Back to ' + NET.lessonTitle(ret)));
    } else {
      const pre = NET.PREREQ[sim.id];
      if (!pre || !pre.length) return null;
      bar.append(h('span', { class: 'lbl' }, '📘 Basics this assumes:'), ...pre.map(id => h('a', { class: 'lesson-link chip', href: '#/' + id, 'data-help': 'Open the basics lesson: ' + NET.lessonTitle(id) }, NET.lessonTitle(id))));
    }
    return bar;
  };
})(typeof window !== 'undefined' ? window : globalThis);
