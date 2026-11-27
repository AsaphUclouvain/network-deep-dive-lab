/* journey.js — flagship: one web request from a phone to a server and back, hop by hop, with every header */
(function () {
  'use strict';
  const { h, s, clear } = NET;

  // ---------------- topology ----------------
  const NODES = {
    phone: { x: 15, y: 250, w: 95, h: 80, icon: '📱', label: 'Your phone', sub: '192.168.1.23', layers: [1, 2, 3, 4, 5, 6, 7], kind: 'host',
      about: 'An end host. It runs every layer: the browser (application), TLS (presentation), the TCP/IP stack in the operating system (transport and network), and the Wi-Fi chip (data link and physical).' },
    router: { x: 175, y: 240, w: 130, h: 100, icon: '📶', label: 'Home router', sub: 'AP · switch · NAT', layers: [1, 2, 3, 4], kind: 'nat',
      about: 'Really three devices in one box: a Wi-Fi access point (layers 1–2), a small Ethernet switch (layer 2) and a router (layer 3). It also does NAT: it rewrites addresses and <i>ports</i>, so it peeks at layer 4. It also runs a DHCP server that hands out addresses on your home network.' },
    ont: { x: 367, y: 260, w: 90, h: 60, icon: '💡', label: 'Fibre modem', sub: 'ONT', layers: [1], kind: 'phy',
      about: 'The Optical Network Terminal turns electrical signals into pulses of light on the fibre and back. For our purposes it is a layer-1 device: it does not read addresses, it only converts the medium (in a real GPON network it also schedules when your home may transmit).' },
    isp: { x: 523, y: 250, w: 115, h: 80, icon: '🔀', label: 'ISP access router', sub: '198.51.100.1', layers: [1, 2, 3], kind: 'router',
      about: 'The first router of your Internet Service Provider. Your home router\'s default gateway. It terminates your subscriber line and forwards packets into the ISP\'s core.' },
    resolver: { x: 523, y: 410, w: 115, h: 70, icon: '📒', label: 'ISP DNS resolver', sub: '198.51.100.53', layers: [1, 2, 3, 4, 5, 6, 7], kind: 'host',
      about: 'A recursive DNS resolver run by your ISP. Your phone asks it one question; it does the legwork of asking the root, TLD and authoritative servers, and caches the answers for their TTL.' },
    core: { x: 702, y: 250, w: 110, h: 80, icon: '🔀', label: 'ISP core router', sub: '198.51.100.254', layers: [1, 2, 3], kind: 'router',
      about: 'A high-capacity router inside the ISP. It holds routes for the whole Internet (learned with BGP) and forwards millions of packets per second using longest-prefix matching in hardware.' },
    ixp: { x: 876, y: 250, w: 115, h: 80, icon: '🌐', label: 'Backbone / IXP', sub: '192.0.2.1', layers: [1, 2, 3], kind: 'router',
      about: 'Where networks meet. At an Internet Exchange Point or on a transit provider\'s backbone, your ISP hands the packet to another autonomous system. Real paths cross several of these; we show one.' },
    dc: { x: 1055, y: 250, w: 115, h: 80, icon: '🏢', label: 'Datacenter router', sub: '203.0.113.1', layers: [1, 2, 3], kind: 'router',
      about: 'The edge router of the network hosting the website. It owns the prefix 203.0.113.0/24 and delivers packets to the servers behind it.' },
    server: { x: 1055, y: 410, w: 115, h: 70, icon: '🖥️', label: 'Web server', sub: '203.0.113.10', layers: [1, 2, 3, 4, 5, 6, 7], kind: 'host',
      about: 'The machine serving www.example.org. It listens on TCP port 443 for HTTPS. Like your phone, it runs all the layers.' },
    root: { x: 702, y: 40, w: 110, h: 64, icon: '🌳', label: 'Root server', sub: '198.41.0.4', layers: [1, 2, 3, 4, 5, 6, 7], kind: 'host',
      about: 'One of the 13 named root servers (in reality hundreds of copies via anycast). It does not know www.example.org, but it knows who runs every top-level domain such as .org.' },
    tld: { x: 876, y: 40, w: 115, h: 64, icon: '📚', label: '.org TLD server', sub: '192.0.2.30', layers: [1, 2, 3, 4, 5, 6, 7], kind: 'host',
      about: 'Server for the .org top-level domain. It knows which name servers are authoritative for each .org domain, like example.org.' },
    auth: { x: 1055, y: 40, w: 115, h: 64, icon: '📜', label: 'ns1.example.org', sub: '192.0.2.53', layers: [1, 2, 3, 4, 5, 6, 7], kind: 'host',
      about: 'The authoritative name server for example.org. It holds the real records, such as “www.example.org has address 203.0.113.10”.' }
  };
  const LINKS = [
    ['phone', 'router', 'Wi-Fi 6', 'radio'], ['router', 'ont', 'Ethernet'], ['ont', 'isp', 'GPON fibre'],
    ['isp', 'core', '10G fibre'], ['core', 'ixp', '100G fibre'], ['ixp', 'dc', '100G fibre'],
    ['isp', 'resolver', 'Ethernet'], ['dc', 'server', 'Ethernet'], ['core', 'root', 'fibre'], ['ixp', 'tld', 'fibre'], ['dc', 'auth', 'fibre']
  ];
  const MAC = {
    phone: { router: 'a4:83:e7:12:34:56' }, router: { phone: '3c:a6:2f:5e:00:01', isp: '3c:a6:2f:5e:00:02' },
    isp: { router: '00:1b:21:aa:01:01', core: '00:1b:21:aa:01:02', resolver: '00:1b:21:aa:01:03' }, resolver: { isp: '00:1b:21:cc:00:53' },
    core: { isp: '00:1b:21:aa:02:01', ixp: '00:1b:21:aa:02:02', root: '00:1b:21:aa:02:03' }, root: { core: '0c:42:a1:00:00:04' },
    ixp: { core: 'f8:c1:16:01:00:01', dc: 'f8:c1:16:01:00:02', tld: 'f8:c1:16:01:00:03' }, tld: { ixp: '0c:42:a1:00:00:30' },
    dc: { ixp: 'b8:59:9f:10:00:01', server: 'b8:59:9f:10:00:02', auth: 'b8:59:9f:10:00:03' }, server: { dc: 'b8:59:9f:20:00:10' }, auth: { dc: 'b8:59:9f:20:00:53' }
  };
  const PHONE = '192.168.1.23', WAN = '198.51.100.77', SERVER = '203.0.113.10', RES = '198.51.100.53';
  const linkKey = (a, b) => [a, b].sort().join('|');
  const LINKINFO = {}; LINKS.forEach(l => LINKINFO[linkKey(l[0], l[1])] = l);
  const ROUTERS = ['router', 'isp', 'core', 'ixp', 'dc'];

  function wirePts(a, b) { // straight orthogonal wires: the layout keeps them clear of every box
    const A = NODES[a], B = NODES[b];
    const ca = [A.x + A.w / 2, A.y + A.h / 2], cb = [B.x + B.w / 2, B.y + B.h / 2];
    if (Math.abs(ca[1] - cb[1]) < 1) return ca[0] < cb[0] ? [[A.x + A.w, ca[1]], [B.x, cb[1]]] : [[A.x, ca[1]], [B.x + B.w, cb[1]]];
    return ca[1] < cb[1] ? [[ca[0], A.y + A.h], [cb[0], B.y]] : [[ca[0], A.y], [cb[0], B.y + B.h]];
  }

  // ---------------- headers ----------------
  const flagsStr = f => f.split('').map(c => ({ S: 'SYN', A: 'ACK', F: 'FIN', P: 'PSH', R: 'RST' }[c])).join(', ');
  function headers(p) {
    const H = [];
    if (p.l2) {
      if (p.l2.t === 'wifi') H.push({ L: 2, id: 'l2', name: '802.11 MAC header', size: 30, fields: [['Frame control', 'Data, to-AP' + (p.l2.dst === 'ff:ff:ff:ff:ff:ff' ? ' (broadcast)' : '')], ['Receiver (radio)', p.l2.rx], ['Transmitter (radio)', p.l2.src], ['Destination MAC', p.l2.dst], ['Source MAC', p.l2.src], ['LLC/SNAP type', p.arp ? '0x0806 (ARP)' : '0x0800 (IPv4)'], ['Encryption', 'WPA3 (CCMP): the payload is encrypted over the air']] });
      else H.push({ L: 2, id: 'l2', name: 'Ethernet II header', size: 14, fields: [['Destination MAC', p.l2.dst], ['Source MAC', p.l2.src], ['EtherType', p.arp ? '0x0806 (ARP)' : '0x0800 (IPv4)']] });
    }
    if (p.arp) H.push({ L: 3, id: 'arp', name: 'ARP message', size: 28, fields: [['Operation', p.arp.op], ['Sender MAC', p.arp.sha], ['Sender IP', p.arp.spa], ['Target MAC', p.arp.tha], ['Target IP', p.arp.tpa]] });
    if (p.ip) {
      const l4 = p.tcp ? 20 + (p.tcp.optlen || 0) : 8;
      H.push({ L: 3, id: 'ip', name: 'IPv4 header', size: 20, fields: [['Version / IHL', '4 / 5 (20 bytes)'], ['Total length', (20 + l4 + (p.len || 0)) + ' bytes'], ['Identification', '0x' + NET.hex(p.ip.id || 0, 4)], ['Flags', p.tcp ? 'DF (don\'t fragment)' : '—'], ['TTL', p.ip.ttl], ['Protocol', p.tcp ? '6 (TCP)' : '17 (UDP)'], ['Header checksum', 'recomputed at every hop'], ['Source IP', p.ip.src], ['Destination IP', p.ip.dst]] });
    }
    if (p.udp) H.push({ L: 4, id: 'l4', name: 'UDP header', size: 8, fields: [['Source port', p.udp.sp], ['Destination port', p.udp.dp + portName(p.udp.dp)], ['Length', (8 + (p.len || 0)) + ' bytes'], ['Checksum', 'covers header + data + pseudo-header']] });
    if (p.tcp) H.push({ L: 4, id: 'l4', name: 'TCP header', size: 20 + (p.tcp.optlen || 0), fields: [['Source port', p.tcp.sp + portName(p.tcp.sp)], ['Destination port', p.tcp.dp + portName(p.tcp.dp)], ['Sequence number', p.tcp.seq], ['Acknowledgment', p.tcp.ack == null ? '— (ACK flag not set)' : p.tcp.ack], ['Flags', flagsStr(p.tcp.flags)], ['Window', p.tcp.win], ['Options', p.tcp.opts || '—']] });
    if (p.tls) H.push({ L: 6, id: 'tls', name: 'TLS record', size: 5, fields: p.tls });
    if (p.app) H.push({ L: p.appL || 7, id: 'app', name: p.app.name, size: p.len || 0, enc: p.app.enc, fields: p.app.f });
    if (p.l2) H.push({ L: 2, id: 'fcs', name: p.l2.t === 'wifi' ? '802.11 FCS' : 'Ethernet FCS', size: 4, fields: [['CRC-32', 'computed over the whole frame; checked and recomputed at every hop']] });
    return H;
  }
  function portName(p) { return { 53: ' (DNS)', 443: ' (HTTPS)', 67: ' (DHCP server)', 68: ' (DHCP client)' }[p] || (p >= 32768 ? ' (ephemeral)' : ''); }
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---------------- frame generation ----------------
  function buildFrames(opt) {
    const F = [];
    const nat = {}; let natPort = 40000;
    const add = (o) => F.push(o);
    // send packet p along route (array of node ids); per physical link a frame, per router a processing frame in detail mode
    function send(route, p0, phase, title, intro, outro) {
      let p = clone(p0);
      const l2nodes = route.filter(n => n !== 'ont');
      p.ip && (p.ip.ttl = p.ip.ttl || 64);
      const hopsT = [];
      for (let i = 0; i < route.length - 1; i++) {
        const a = route[i], b = route[i + 1];
        // L2 addressing for this segment (the ONT is transparent)
        const la = a === 'ont' ? route[i - 1] : a; const lb = b === 'ont' ? route[i + 2] : b;
        if (p.l2 && !p.l2.bcast) {
          p.l2.src = MAC[la][lb]; p.l2.dst = MAC[lb][la]; p.l2.t = (la === 'phone' || lb === 'phone') ? 'wifi' : 'eth';
          if (p.l2.t === 'wifi') p.l2.rx = la === 'phone' ? MAC.router.phone : MAC.phone.router;
        }
        // NAT when leaving the home network
        if (a === 'router' && b === 'ont' && p.ip && p.ip.src === PHONE) {
          const L4 = p.tcp || p.udp; const key = PHONE + ':' + L4.sp;
          if (!nat[key]) nat[key] = ++natPort;
          const before = p.ip.src + ':' + L4.sp;
          p.ip.src = WAN; L4.sp = nat[key];
          p.natNote = `NAT rewrote the source <b>${before}</b> → <b>${WAN}:${L4.sp}</b> and remembered the mapping. The IP and TCP/UDP checksums were updated.`;
        } else if (a === 'router' && b === 'phone' && p.ip && p.ip.dst === WAN) {
          const L4 = p.tcp || p.udp; const key = Object.keys(nat).find(k => nat[k] === L4.dp);
          const before = WAN + ':' + L4.dp; p.ip.dst = key.split(':')[0]; L4.dp = +key.split(':')[1];
          p.natNote = `NAT looked up port ${before.split(':')[1]} in its table and rewrote the destination <b>${before}</b> → <b>${p.ip.dst}:${L4.dp}</b>.`;
        } else delete p.natNote;
        const isFirst = i === 0, isLast = i === route.length - 2;
        const li = LINKINFO[linkKey(a, b)];
        let msg = '';
        if (isFirst && intro) msg += intro + ' ';
        if (b === 'ont' || a === 'ont') msg += `The frame crosses the <b>${li[2]}</b>. The fibre modem only converts it between electrical and optical signals (layer 1): nothing in the frame changes. `;
        else if (li[3] === 'radio') msg += `The frame travels as a <b>radio wave</b> (${li[2]}): the Wi-Fi chip modulates the bits onto OFDM sub-carriers. ${p.l2 && p.l2.bcast ? 'Every device on the network hears this broadcast.' : 'Only the device whose MAC matches keeps it; the others drop it.'} `;
        else msg += `On the <b>${li[2]}</b> link from ${NODES[a].label} to ${NODES[b].label}. `;
        if (p.natNote && (a === 'router')) msg += p.natNote + ' ';
        if (p.l2 && !p.l2.bcast && a !== 'ont' && b !== 'ont') msg += `Layer-2 addresses for this one link: <code>${p.l2.src}</code> → <code>${p.l2.dst}</code>. `;
        if (isLast && outro) msg += outro;
        add({ phase, title: title + (route.length > 2 ? ` (${NODES[a].label} → ${NODES[b].label})` : ''), path: wirePts(a, b), from: a, to: b, at: b, pkt: clone(p), msg, lit: [a, b], dur: 1 });
        hopsT.push({ link: NODES[a].label + ' → ' + NODES[b].label, l2: p.l2 && a !== 'ont' && b !== 'ont' ? p.l2.src + ' → ' + p.l2.dst : '(same frame, light)', ip: p.ip ? p.ip.src + ' → ' + p.ip.dst : '', ttl: p.ip ? p.ip.ttl : '' });
        // router processing
        if (!isLast && ROUTERS.includes(b) && p.ip) {
          const next = route[i + 2] === 'ont' ? route[i + 3] : route[i + 2];
          const before = p.ip.ttl; p.ip.ttl--;
          if (opt.detail) add({ phase, title: NODES[b].label + ' forwards the packet', path: null, at: b, pkt: clone(p), lit: [b], focus: 'ip', proc: true,
            msg: `<b>${NODES[b].label}</b> works on layers 1–3. It checks the frame\'s CRC, strips the layer-2 header, and reads the <b>destination IP ${p.ip.dst}</b>. A <b>longest-prefix match</b> in its forwarding table says: next hop is <b>${NODES[next].label}</b>. It decrements the <b>TTL ${before} → ${p.ip.ttl}</b> (a packet whose TTL reaches 0 is dropped, which stops routing loops), recomputes the IP checksum, and wraps the packet in a <b>new frame</b> for the next link.` + (b === 'router' && p.ip.src === PHONE ? ' Because it is your NAT box, it will also rewrite the source address on the way out.' : '') });
        }
      }
      return hopsT;
    }

    add({ phase: 'Start', title: 'You tap a link', at: 'phone', lit: ['phone'], pkt: null,
      msg: 'You tap <b>https://www.example.org/</b> in your phone\'s browser. To show the page, the browser needs four things, in order: <b>(1)</b> an IP address for your phone on the Wi-Fi network (DHCP), <b>(2)</b> the server\'s IP address (DNS), <b>(3)</b> a reliable connection to it (TCP), <b>(4)</b> an encrypted channel (TLS), and finally it can <b>ask for the page</b> (HTTP). Press <b>Step ▶</b> to follow every packet.' });

    // ---------- DHCP ----------
    if (opt.dhcp) {
      const base = { l2: { t: 'wifi', bcast: true, src: MAC.phone.router, dst: 'ff:ff:ff:ff:ff:ff', rx: 'ff:ff:ff:ff:ff:ff' }, ip: { src: '0.0.0.0', dst: '255.255.255.255', ttl: 64, id: 0x1a01 }, udp: { sp: 68, dp: 67 }, len: 300 };
      const dhcp = (type, f) => ({ name: 'DHCP ' + type, f });
      let p = clone(base); p.app = dhcp('DISCOVER', [['Message type', 'DHCPDISCOVER'], ['Client MAC', MAC.phone.router], ['Transaction ID', '0x3903f326'], ['Requested', 'subnet mask, router, DNS server']]);
      add({ phase: 'DHCP', title: 'DHCP Discover (broadcast)', path: wirePts('phone', 'router'), at: 'router', lit: ['phone', 'router'], pkt: p, focus: 'app',
        msg: 'Your phone just joined the Wi-Fi but has <b>no IP address</b>. It broadcasts a <b>DHCP Discover</b>: source IP 0.0.0.0 (“I have none”), destination 255.255.255.255 and MAC ff:ff:ff:ff:ff:ff (“everyone”). It is carried in UDP from port 68 to port 67.' });
      p = clone(base); p.l2 = { t: 'wifi', src: MAC.router.phone, dst: MAC.phone.router, rx: MAC.phone.router, bcast: true }; p.ip = { src: '192.168.1.1', dst: '192.168.1.23', ttl: 64, id: 0x0001 }; p.udp = { sp: 67, dp: 68 };
      p.app = dhcp('OFFER', [['Message type', 'DHCPOFFER'], ['Your IP (offered)', '192.168.1.23'], ['Subnet mask', '255.255.255.0 (/24)'], ['Router (gateway)', '192.168.1.1'], ['DNS server', RES], ['Lease time', '86400 s (24 h)']]);
      add({ phase: 'DHCP', title: 'DHCP Offer', path: wirePts('router', 'phone'), at: 'phone', lit: ['phone', 'router'], pkt: p, focus: 'app',
        msg: 'The DHCP server inside your home router picks a free address from its pool and <b>offers</b> it: 192.168.1.23 with mask /24, the <b>default gateway</b> 192.168.1.1 (where to send anything outside the home network) and a <b>DNS server</b> to use.' });
      p = clone(base); p.app = dhcp('REQUEST', [['Message type', 'DHCPREQUEST'], ['Requested IP', '192.168.1.23'], ['Server identifier', '192.168.1.1']]);
      add({ phase: 'DHCP', title: 'DHCP Request (broadcast)', path: wirePts('phone', 'router'), at: 'router', lit: ['phone', 'router'], pkt: p, focus: 'app',
        msg: 'The phone <b>requests</b> the offered address, still by broadcast: if several DHCP servers had answered, this tells all of them which offer was chosen.' });
      p = clone(base); p.l2 = { t: 'wifi', src: MAC.router.phone, dst: MAC.phone.router, rx: MAC.phone.router, bcast: true }; p.ip = { src: '192.168.1.1', dst: '192.168.1.23', ttl: 64, id: 0x0002 }; p.udp = { sp: 67, dp: 68 };
      p.app = dhcp('ACK', [['Message type', 'DHCPACK'], ['Your IP', '192.168.1.23'], ['Lease time', '86400 s']]);
      add({ phase: 'DHCP', title: 'DHCP Ack', path: wirePts('router', 'phone'), at: 'phone', lit: ['phone', 'router'], pkt: p, focus: 'app',
        msg: 'The router <b>acknowledges</b>. Your phone configures its interface: IP 192.168.1.23/24, gateway 192.168.1.1, DNS ' + RES + '. Discover, Offer, Request, Ack: the “DORA” exchange.' });
    }

    // ---------- ARP ----------
    if (opt.arp) {
      add({ phase: 'ARP', title: 'Which MAC is the gateway?', at: 'phone', lit: ['phone'], pkt: null,
        msg: `The DNS server ${RES} is <b>not</b> in your network 192.168.1.0/24 (the phone checks: ${RES} AND 255.255.255.0 ≠ 192.168.1.0). So the packet must go to the <b>default gateway</b> 192.168.1.1. But a Wi-Fi frame needs a <b>MAC address</b>, not an IP. The phone\'s ARP cache is empty, so it asks.` });
      add({ phase: 'ARP', title: 'ARP request (broadcast)', path: wirePts('phone', 'router'), at: 'router', lit: ['phone', 'router'], focus: 'arp',
        pkt: { l2: { t: 'wifi', bcast: true, src: MAC.phone.router, dst: 'ff:ff:ff:ff:ff:ff', rx: MAC.router.phone }, arp: { op: '1 (request)', sha: MAC.phone.router, spa: PHONE, tha: '00:00:00:00:00:00 (unknown)', tpa: '192.168.1.1' } },
        msg: '“Who has 192.168.1.1? Tell 192.168.1.23.” ARP sits between layers 2 and 3: it is carried directly in a frame (EtherType 0x0806), with no IP header. It is broadcast so every device on the LAN hears it.' });
      add({ phase: 'ARP', title: 'ARP reply', path: wirePts('router', 'phone'), at: 'phone', lit: ['phone', 'router'], focus: 'arp',
        pkt: { l2: { t: 'wifi', bcast: true, src: MAC.router.phone, dst: MAC.phone.router, rx: MAC.phone.router }, arp: { op: '2 (reply)', sha: MAC.router.phone, spa: '192.168.1.1', tha: MAC.phone.router, tpa: PHONE } },
        msg: `Only the router recognises its own IP and answers <b>directly</b> (unicast): “192.168.1.1 is at ${MAC.router.phone}”. Both sides store the mapping in their ARP cache (typically for a few minutes), so the next packets go out immediately.` });
    }

    // ---------- DNS ----------
    const q = (ip, sp, dp, appF, name, len) => ({ l2: {}, ip, udp: { sp, dp }, app: { name, f: appF }, len });
    const qName = [['Transaction ID', '0x4f2a'], ['Flags', 'standard query, recursion desired'], ['Question', 'www.example.org, type A, class IN']];
    send(['phone', 'router', 'ont', 'isp', 'resolver'], q({ src: PHONE, dst: RES, ttl: 64, id: 0x7c10 }, 53001, 53, qName, 'DNS query', 33), 'DNS', 'DNS query',
      `Now the browser asks the operating system: “what is the IP address of <b>www.example.org</b>?” The OS sends a <b>DNS query</b> over UDP (port 53) to the resolver it got from DHCP. One small datagram, no connection setup.`,
      'The resolver receives the query. All the layers in the resolver unwrap it: frame → packet → UDP datagram → DNS message.');
    if (!opt.cached) {
      add({ phase: 'DNS', title: 'Resolver: not in cache', at: 'resolver', lit: ['resolver'], pkt: null,
        msg: 'The resolver has no fresh answer for www.example.org in its cache. It starts an <b>iterative</b> resolution: it will ask the root, then the .org servers, then example.org\'s own servers, following each referral.' });
      const rq = (dst, id) => ({ src: RES, dst, ttl: 64, id });
      const qq = [['Transaction ID', '0x91c3'], ['Flags', 'iterative query'], ['Question', 'www.example.org, type A']];
      send(['resolver', 'isp', 'core', 'root'], q(rq('198.41.0.4', 0x2201), 33001, 53, qq, 'DNS query', 33), 'DNS', 'Resolver → root', 'The resolver asks a <b>root server</b>.', '');
      send(['root', 'core', 'isp', 'resolver'], q({ src: '198.41.0.4', dst: RES, ttl: 64, id: 0x5501 }, 53, 33001, [['Flags', 'response, not authoritative'], ['Answer', '(none)'], ['Authority', 'org. NS a0.org-servers (TLD)'], ['Additional', 'TLD server address 192.0.2.30']], 'DNS referral', 120), 'DNS', 'Root → resolver',
        'The root does not know the answer, but replies with a <b>referral</b>: “ask the .org TLD servers, here are their addresses”.', '');
      send(['resolver', 'isp', 'core', 'ixp', 'tld'], q(rq('192.0.2.30', 0x2202), 33002, 53, qq, 'DNS query', 33), 'DNS', 'Resolver → .org', 'The resolver asks the <b>.org TLD server</b>.', '');
      send(['tld', 'ixp', 'core', 'isp', 'resolver'], q({ src: '192.0.2.30', dst: RES, ttl: 64, id: 0x6601 }, 53, 33002, [['Flags', 'response, not authoritative'], ['Authority', 'example.org. NS ns1.example.org'], ['Additional', 'ns1.example.org A 192.0.2.53']], 'DNS referral', 98), 'DNS', '.org → resolver',
        'Another referral: “example.org is served by ns1.example.org at 192.0.2.53”.', '');
      send(['resolver', 'isp', 'core', 'ixp', 'dc', 'auth'], q(rq('192.0.2.53', 0x2203), 33003, 53, qq, 'DNS query', 33), 'DNS', 'Resolver → authoritative', 'Finally the resolver asks the <b>authoritative</b> server for example.org.', '');
      send(['auth', 'dc', 'ixp', 'core', 'isp', 'resolver'], q({ src: '192.0.2.53', dst: RES, ttl: 64, id: 0x7701 }, 53, 33003, [['Flags', 'response, authoritative'], ['Answer', 'www.example.org A 203.0.113.10, TTL 3600 s']], 'DNS answer', 49), 'DNS', 'Authoritative → resolver',
        'The authoritative answer: <b>www.example.org = 203.0.113.10</b>, valid for 3600 seconds.', 'The resolver stores it in its cache for the next hour, so other customers get it instantly.');
    } else add({ phase: 'DNS', title: 'Resolver: cache hit', at: 'resolver', lit: ['resolver'], pkt: null, msg: 'Someone else asked for www.example.org a few minutes ago, so the resolver already has the answer in its <b>cache</b> (its TTL has not expired). It answers right away: no root, TLD or authoritative servers involved.' });
    send(['resolver', 'isp', 'ont', 'router', 'phone'], q({ src: RES, dst: WAN, ttl: 64, id: 0x0bb1 }, 53, 40001, [['Transaction ID', '0x4f2a (matches the query)'], ['Flags', 'response, recursion available'], ['Answer', 'www.example.org A 203.0.113.10, TTL ' + (opt.cached ? '2911' : '3600') + ' s']], 'DNS response', 49), 'DNS', 'DNS response',
      `The resolver answers your phone. Note the destination: <b>${WAN}:40001</b>, the address NAT used, not your phone\'s private address.`, 'The OS hands <b>203.0.113.10</b> to the browser and caches it too.');

    // ---------- TCP handshake ----------
    const cISN = 2918341052, sISN = 1180923411;
    const tcpP = (src, dst, sp, dp, seq, ack, flags, win, opts, len, id) => ({ l2: {}, ip: { src, dst, ttl: 64, id }, tcp: { sp, dp, seq, ack, flags, win, opts, optlen: opts ? 12 : 0 }, len: len || 0 });
    const synHops = send(['phone', 'router', 'ont', 'isp', 'core', 'ixp', 'dc', 'server'], tcpP(PHONE, SERVER, 50112, 443, cISN, null, 'S', 65535, 'MSS 1460, SACK permitted, window scale 7', 0, 0x3c01), 'TCP', 'TCP SYN',
      `With the IP in hand, the browser opens a <b>TCP connection</b> to 203.0.113.10 port <b>443</b>. The OS picks a random free source port (50112) and a random <b>initial sequence number</b> ${cISN}, and sends a <b>SYN</b> segment. Watch how the frame headers change at every link while the IP addresses stay the same (except at NAT).`,
      'The server\'s TCP stack finds a socket listening on port 443 and records the client\'s ISN and options.');
    send(['server', 'dc', 'ixp', 'core', 'isp', 'ont', 'router', 'phone'], tcpP(SERVER, WAN, 443, 40002, sISN, cISN + 1, 'SA', 65160, 'MSS 1460, SACK permitted, window scale 7', 0, 0x0000), 'TCP', 'TCP SYN-ACK',
      `The server answers <b>SYN-ACK</b>: its own ISN ${sISN}, and <b>ack = ${cISN + 1}</b> meaning “I received your SYN; the next byte I expect is ${cISN + 1}” (a SYN counts as one byte).`, '');
    send(['phone', 'router', 'ont', 'isp', 'core', 'ixp', 'dc', 'server'], tcpP(PHONE, SERVER, 50112, 443, cISN + 1, sISN + 1, 'A', 2052, null, 0, 0x3c02), 'TCP', 'TCP ACK',
      `The phone acknowledges the server\'s SYN (<b>ack = ${sISN + 1}</b>). Three segments, one round trip and a half: the connection is <b>ESTABLISHED</b> on both sides. (The window 2052 is scaled by 2<sup>7</sup> = 128, so it means 262 656 bytes.)`, '');

    // ---------- TLS ----------
    const tlsP = (dir, tls, app, len, seq, ack, id) => dir > 0 ? Object.assign(tcpP(PHONE, SERVER, 50112, 443, seq, ack, 'PA', 2052, null, len, id), { tls, app, appL: 6 }) : Object.assign(tcpP(SERVER, WAN, 443, 40002, seq, ack, 'PA', 509, null, len, id), { tls, app, appL: 6 });
    const up = ['phone', 'router', 'ont', 'isp', 'core', 'ixp', 'dc', 'server'], down = up.slice().reverse();
    send(up, tlsP(1, [['Content type', '22 (handshake)'], ['Version', '0x0303 (“TLS 1.2” on the wire, TLS 1.3 negotiated inside)'], ['Length', 512]], { name: 'TLS ClientHello', f: [['Server name (SNI)', 'www.example.org (visible to the network!)'], ['Supported versions', 'TLS 1.3'], ['Cipher suites', 'TLS_AES_128_GCM_SHA256, TLS_CHACHA20_POLY1305_SHA256, …'], ['Key share', 'X25519 public key (32 bytes)'], ['ALPN', 'h2, http/1.1']] }, 517, cISN + 1, sISN + 1, 0x3c03), 'TLS', 'TLS ClientHello',
      'Before any HTTP is sent, the browser sets up <b>TLS</b>. The <b>ClientHello</b> lists what the phone supports and already contains its half of a <b>Diffie-Hellman key exchange</b>. It is carried as TCP data (PSH, ACK).', '');
    send(down, tlsP(-1, [['Content type', '22 (handshake), then 23 (encrypted)'], ['Length', '≈ 2900 bytes over 3 TCP segments (shown as one)']], { name: 'TLS ServerHello … Finished', f: [['ServerHello', 'TLS 1.3, AES-128-GCM, server X25519 key share'], ['EncryptedExtensions', 'ALPN = http/1.1 (encrypted from here on)'], ['Certificate', 'www.example.org, signed by a certificate authority'], ['CertificateVerify', 'signature proving the server owns the key'], ['Finished', 'MAC over the whole handshake']] }, 2900, sISN + 1, cISN + 518, 0x0001), 'TLS', 'TLS server flight',
      'The server picks the parameters and sends its key share. Both sides now compute the <b>same shared secret</b> without ever sending it. Everything after the ServerHello is already <b>encrypted</b>, including the certificate.', 'The phone checks the certificate chain against the authorities it trusts and that it is valid for www.example.org.');
    send(up, tlsP(1, [['Content type', '23 (application data, really a handshake Finished)'], ['Length', 53]], { name: 'TLS Finished (encrypted)', enc: true, f: [['Finished', 'proves the client saw the same handshake']] }, 58, cISN + 518, sISN + 2901, 0x3c04), 'TLS', 'TLS client Finished',
      'The phone sends its own <b>Finished</b>. The secure channel is ready: one round trip for TLS 1.3.', '');

    // ---------- HTTP ----------
    const req = [['Request line', 'GET / HTTP/1.1'], ['Host', 'www.example.org'], ['User-Agent', 'Mozilla/5.0 (Android; Mobile)'], ['Accept', 'text/html'], ['Accept-Encoding', 'gzip, br']];
    send(up, Object.assign(tcpP(PHONE, SERVER, 50112, 443, cISN + 576, sISN + 2901, 'PA', 2052, null, 160, 0x3c05), { tls: [['Content type', '23 (application data)'], ['Length', 155], ['Payload', 'AES-GCM ciphertext + 16-byte tag']], app: { name: 'HTTP request (encrypted inside TLS)', enc: true, f: req } }), 'HTTP', 'HTTP GET',
      'At last, the actual request! <b>GET / HTTP/1.1</b> with a Host header. It is encrypted by TLS: routers along the path see only IP and TCP headers and random-looking bytes. Only the two endpoints can read the HTTP.', 'The server decrypts the record and hands the request to the web server program.');
    send(down, Object.assign(tcpP(SERVER, WAN, 443, 40002, sISN + 2901, cISN + 736, 'PA', 509, null, 1380, 0x0002), { tls: [['Content type', '23 (application data)'], ['Length', 1375]], app: { name: 'HTTP response (encrypted inside TLS)', enc: true, f: [['Status line', 'HTTP/1.1 200 OK'], ['Content-Type', 'text/html; charset=UTF-8'], ['Content-Encoding', 'gzip'], ['Content-Length', '1256'], ['Cache-Control', 'max-age=600'], ['Body', '<!doctype html><html>… (compressed)']] } }), 'HTTP', 'HTTP 200 OK',
      'The server replies <b>200 OK</b> with the HTML, compressed (presentation concern) and encrypted. A bigger page would be split into many TCP segments of at most 1460 bytes (the MSS), each acknowledged by the phone.', '');

    add({ phase: 'Done', title: 'Page displayed', at: 'phone', lit: ['phone'], pkt: null, table: synHops,
      msg: 'The browser decrypts, decompresses and parses the HTML, then requests images and scripts over the same connection. <b>What changed at each hop?</b> The table shows the SYN segment: the <b>MAC addresses change on every link</b> (layer 2 is link-local), the <b>IP addresses stay end-to-end</b> except where NAT rewrites the source, and the <b>TTL drops by one per router</b>.' });
    return F;
  }

  // ---------------- rendering ----------------
  NET.register({
    id: 'journey', cat: 'overview', icon: '🚀', featured: true, title: 'Journey of a packet: phone → server',
    desc: 'Follow https://www.example.org from your phone over Wi-Fi, NAT, the ISP, the backbone and DNS to a web server and back. Every hop, every header.',
    tags: 'osi encapsulation dhcp arp dns tcp tls http nat ttl mac router',
    theory: '<p><b>Encapsulation:</b> each layer adds its own header in front of the data it gets from the layer above. The receiver removes them in reverse order.</p><p><b>Hop by hop vs end to end:</b> layer 2 addresses (MAC) only matter on one link and are replaced by every router. Layer 3 addresses (IP) identify the two ends and stay the same across the Internet (NAT is the exception). Layers 4–7 are only read by the two end hosts.</p><p><b>Device reach:</b> a modem works on layer 1, a switch or access point on layers 1–2, a router on 1–3, a NAT box peeks at 4, hosts use all seven.</p><p>Real paths cross 10–20 routers; this map keeps one of each kind. TCP segments for the TLS server flight and acknowledgments are simplified.</p>',
    mount(el) {
      const L = NET.layout(el, this);
      const opt = { detail: false, dhcp: true, arp: true, cached: false };
      let frames = [], sel = null, aboutNode = null;
      const chk = (key, label, help) => { const c = h('input', { type: 'checkbox' }); c.checked = opt[key]; c.addEventListener('change', () => { opt[key] = c.checked; rebuild(); }); return h('label', { class: 'field', 'data-help': help }, c, label); };
      const g1 = h('div', { class: 'group' });
      const g2 = h('div', { class: 'group' }, chk('detail', 'Show every router', 'Add a step at every router showing how it forwards: strip the frame, look up the route, decrement TTL, build a new frame.'),
        chk('dhcp', 'Phone just joined Wi-Fi', 'Include DHCP: the phone first has to get an IP address from the home router.'),
        chk('arp', 'Empty ARP cache', 'Include ARP: the phone must learn the router\'s MAC address before sending anything off the LAN.'),
        chk('cached', 'DNS answer cached', 'If checked, the ISP resolver already has the answer in its cache, so the root/TLD/authoritative servers are skipped.'));
      L.controls.append(g1, g2);
      const P = NET.Player(g1, { render });
      P.setSpeed(1100);
      const phases = h('div', { class: 'phases' });
      const dwrap = h('div', { class: 'dwrap' });
      const info = h('div', { class: 'jinfo' });
      L.stage.append(phases, dwrap, info);
      // ---- final synthesis: every header of every layer on every link (shared with the capstone lesson) ----
      const synHost = h('div', { class: 'hevo-embed' });
      const synBtn = NET.btn('\ud83c\udf93 Show every header on every link', 'Open the final synthesis: the whole path in one table, layer by layer', () => openSyn(!synOpen));
      const synWhere = NET.select(Object.entries(NET.HeaderEvo.LOC).map(([k, v]) => [k, v.label]), 'local', () => { if (synOpen) openSyn(true); });
      const syn = h('section', { class: 'devcard jsyn' },
        h('h5', null, 'Final synthesis: what happened at every layer, from the tap to the server'),
        h('p', { class: 'cap', style: { marginTop: 0 } }, 'The animation above shows one packet at a time. This table shows all of them at once: for each message, every header of every layer on every link, and which box built it, changed it, or left it alone. Change the server location to see the same story stretched across a continent or to the other side of the world.'),
        h('div', { class: 'group', style: { display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end' } }, synBtn, NET.field('Server', synWhere, 'Where the web server is in this table')), synHost);
      L.stage.append(syn);
      let synOpen = false, synUI = null;
      function openSyn(on) {
        synOpen = on; NET.clear(synHost); synBtn.textContent = on ? '\u25b2 Hide the synthesis' : '\ud83c\udf93 Show every header on every link';
        if (on) { synUI = NET.HeaderEvo.mount(synHost, { embedded: true, loc: synWhere.value, proto: 'https', msg: 'get' }); synHost.append(h('p', { class: 'cap' }, h('a', { href: '#/headers' }, 'Open the full capstone lesson'), ' to compare HTTP/3, IPv6 and a CDN, and to see how much time each distance costs.')); }
      }
      L.side.insertBefore(h('div', { class: 'devbox' }), L.side.firstChild.nextSibling);

      function rebuild() { frames = buildFrames(opt); P.load(frames, 0); }

      function drawDiagram(f) {
        const D = NET.Diagram(1185, 500, { minWidth: 900 });
        D.zone(6, 200, 459, 160, 'Your home', '#4f8cff');
        D.zone(512, 200, 312, 295, 'Your ISP', '#38c793');
        D.zone(866, 200, 135, 160, 'Backbone', '#ffc145');
        D.zone(1045, 200, 135, 295, 'Datacenter', '#c77dff');
        D.zone(692, 14, 488, 104, 'DNS hierarchy', '#ff9f43');
        LINKS.forEach(([a, b, label, kind]) => {
          const pts = wirePts(a, b);
          const vertical = pts[0][0] === pts[1][0];
          D.wire({ id: linkKey(a, b), a, b, pts, label, dash: kind === 'radio' ? '2 6' : (b === 'ont' || a === 'ont' ? null : null), color: kind === 'radio' ? '#8ecae6' : (label.includes('ibre') || label.includes('GPON') ? '#ffb86b' : '#5a6b94'), width: kind === 'radio' ? 3 : 3,
            labelAt: vertical ? [pts[0][0] + 6, (pts[0][1] + pts[1][1]) / 2 + 3] : null, anchor: vertical ? 'start' : 'middle', labelDy: vertical ? 0 : 16, lfs: 9.5 });
        });
        const active = f.from && (f.from === 'phone' || f.to === 'phone');
        D.waves([NODES.phone.x + NODES.phone.w + 4, 290], 1, '#8ecae6', active && f.from === 'phone');
        D.waves([NODES.router.x - 4, 290], -1, '#8ecae6', active && f.from === 'router');
        Object.entries(NODES).forEach(([id, n]) => D.node(Object.assign({ id, onclick: () => about(id), help: 'Click: what does the ' + n.label + ' do?', fill: '#18213a', stroke: '#3a4a6e' }, n)));
        D.highlight(f.lit || []);
        if (f.from) D.litWire([linkKey(f.from, f.to)]);
        if (f.path) D.token(f.path, { label: tokenLabel(f), color: tokenColor(f), dur: Math.min(900, P.speed * 0.75) });
        else if (f.at && f.pkt) { const n = NODES[f.at]; D.token([[n.x + n.w / 2, n.y - 14], [n.x + n.w / 2, n.y - 14]], { label: tokenLabel(f), color: tokenColor(f), dur: 0 }); }
        clear(dwrap).appendChild(D.svg);
      }
      function tokenLabel(f) { const p = f.pkt; if (!p) return ''; if (p.arp) return 'ARP'; if (p.app && p.app.name.startsWith('DHCP')) return p.app.name.split(' ')[1]; if (p.app && p.app.name.startsWith('DNS')) return 'DNS'; if (p.app && p.app.name.startsWith('HTTP')) return 'HTTP'; if (p.tls) return 'TLS'; if (p.tcp) return flagsStr(p.tcp.flags).replace(', ', '-').replace('ACK-ACK', 'ACK'); return 'pkt'; }
      function tokenColor(f) { const p = f.pkt; if (p.arp) return '#4f8cff'; if (p.tls && p.app && p.app.name.startsWith('HTTP')) return '#c77dff'; if (p.tls) return '#ff5d8f'; if (p.tcp) return '#ffc145'; return '#38c793'; }

      function about(id) {
        const n = NODES[id];
        aboutNode = id;
        NET.msg(L.explain, n.icon + ' ' + n.label, n.about + `<br><br>Works on layers: ${n.layers.map(x => 'L' + x).join(', ')}.` + (id === 'router' ? ' <br><b>NAT table now:</b> see the address changes in the steps marked NAT.' : ''), NET.btn('↩ Back to the current step', 'Return to the explanation of the current step.', () => { aboutNode = null; render(frames[P.i]); }));
      }

      let lastMsg = '';
      function render(f, i) {
        if (i === frames.length - 1 && !synOpen) openSyn(true);
        aboutNode = null;
        const mk = f.title.split(' (')[0]; if (mk !== lastMsg) { sel = null; lastMsg = mk; }
        drawDiagram(f);
        // phase bar
        clear(phases);
        const seen = [];
        frames.forEach((fr, k) => { if (!seen.includes(fr.phase)) { seen.push(fr.phase); phases.appendChild(h('button', { class: 'btn phase' + (fr.phase === f.phase ? ' on' : ''), 'data-help': 'Jump to the first step of the ' + fr.phase + ' phase.', onclick: () => P.go(k) }, (seen.length) + ' ' + fr.phase)); } });
        NET.msg(L.explain, f.title, f.msg);
        // device layer view
        const dev = L.side.querySelector('.devbox'); clear(dev);
        const n = NODES[f.at || 'phone'];
        dev.append(h('h5', null, (f.proc ? 'Inside ' : 'At ') + n.label + ': layers it reads'));
        const col = h('div', { class: 'devlayers' });
        for (let k = 7; k >= 1; k--) { const on = n.layers.includes(k); const Lk = NET.L(k); col.appendChild(h('div', { class: 'devl' + (on ? ' on' : ''), style: on ? { background: Lk.color + '30', borderColor: Lk.color, color: '#fff' } : null, 'data-help': `${Lk.name} layer: ${on ? 'this device processes it' : 'this device does not look at it'}` }, `L${k} ${Lk.name}`)); }
        dev.append(col);
        // packet
        clear(info);
        if (f.pkt) info.append(renderPacket(f, i)); else if (f.table) info.append(h('h5', { class: 'sub' }, 'The SYN segment, link by link'), NET.table(['Link', 'Frame: src → dst MAC', 'Packet: src → dst IP', 'TTL'], f.table.map(r => [r.link, r.l2, r.ip, r.ttl])));
        else info.append(h('p', { class: 'muted' }, 'No packet on the wire at this step. Click any device on the map to learn what it does.'));
      }

      function renderPacket(f, i) {
        const H = headers(f.pkt);
        // previous frame of the same message for diffing
        let prev = null; for (let k = i - 1; k >= 0; k--) { if (frames[k].title.split(' (')[0] === f.title.split(' (')[0] && frames[k].pkt) { prev = headers(frames[k].pkt); break; } if (frames[k].phase !== f.phase) break; }
        const pv = {}; (prev || []).forEach(hd => hd.fields.forEach(([k, v]) => pv[hd.id + k] = String(v)));
        const changed = hd => prev && hd.fields.some(([k, v]) => pv[hd.id + k] !== undefined && pv[hd.id + k] !== String(v));
        let focus = sel && H.find(x => x.id === sel) ? sel : (f.focus || (H.find(changed) || {}).id || (H.find(x => x.id === 'app') || H[0]).id);
        const wrap = h('div');
        const bar = h('div', { class: 'pbar' });
        H.forEach(hd => {
          const Lc = NET.L(hd.L).color;
          const seg = h('button', { class: 'pseg' + (hd.id === focus ? ' on' : '') + (changed(hd) ? ' chg' : '') + (hd.enc ? ' enc' : ''), style: { '--c': Lc, flexGrow: Math.max(1, Math.log2(2 + hd.size)) }, 'data-help': `${hd.name} (layer ${hd.L}, ${hd.size} bytes). Click to see its fields.` + (changed(hd) ? ' Changed since the previous hop.' : ''),
            onclick: () => { sel = hd.id; clear(info).append(renderPacket(f, i)); } }, h('b', null, 'L' + hd.L), ' ' + hd.name.replace(' header', '').replace(' (encrypted inside TLS)', ''), hd.enc ? ' 🔒' : '');
          bar.appendChild(seg);
        });
        const hd = H.find(x => x.id === focus);
        wrap.append(h('h5', { class: 'sub' }, 'The frame on the wire — click a header (● = changed since the last hop)'), bar);
        const rows = hd.fields.map(([k, v]) => [k, String(v)]);
        wrap.append(h('div', { class: 'fieldbox', style: { borderColor: NET.L(hd.L).color } }, h('b', { style: { color: NET.L(hd.L).color } }, hd.name), hd.enc ? h('span', { class: 'muted' }, '  — on the wire this is ciphertext; shown decrypted as the endpoints see it') : '',
          NET.table(null, rows, (ri, ci) => (ci === 1 && prev && pv[hd.id + rows[ri][0]] !== undefined && pv[hd.id + rows[ri][0]] !== rows[ri][1]) ? 'hi' : (ci === 0 ? 'k' : 'v'))));
        return wrap;
      }
      rebuild();
      return { destroy: () => P.destroy() };
    }
  });
})();
