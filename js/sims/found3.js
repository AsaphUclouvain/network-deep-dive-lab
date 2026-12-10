/* found3.js — Foundations 9–11: names (DNS name space), network scales, peer-to-peer.
   Drawing and words only; the logic lives in js/logic/found3-logic.js (NET.F3). */
(function () {
  'use strict';
  const { h, s, T } = NET;
  const F3 = NET.F3;
  const svgEl = (W, H, minW) => { const e = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'diagram', preserveAspectRatio: 'xMidYMid meet' }); if (minW) e.style.minWidth = minW + 'px'; return e; };
  const txt = (x, y, t, a) => s('text', Object.assign({ x, y, 'font-size': 11, fill: '#93a0bd' }, a || {}), t);
  const rect = (svg, x, y, w, hh, o) => { o = o || {}; svg.append(s('rect', { x, y, width: w, height: hh, rx: o.rx == null ? 8 : o.rx, fill: o.fill || '#1b2438', stroke: o.stroke || '#3a4a6e', 'stroke-width': o.sw || 1.5, 'stroke-dasharray': o.dash || null })); };
  const line = (svg, x1, y1, x2, y2, o) => { o = o || {}; svg.append(s('line', { x1, y1, x2, y2, stroke: o.c || '#4a5a80', 'stroke-width': o.w || 2, 'stroke-dasharray': o.dash || null })); };
  const ON = '#38c793', HOT = '#ffc145', ACC = '#6d93ec', DIM = '#3a4a6e';

  // =====================================================================
  // 9. Names: the DNS name space
  // =====================================================================
  NET.register({
    id: 'f-names', cat: 'found', icon: '\ud83d\udcd6', title: 'Names: how the DNS tree is split into zones',
    desc: 'People type names, packets need IP addresses. See how the DNS name space is a tree cut into zones, who is the authority for each zone, and why a resolver with a warm cache asks far fewer servers.',
    tags: 'basics fundamentals dns domain name space tree zone delegation authoritative resolver referral cache ttl record a aaaa mx ns cname root tld',
    theory: `<p><b>The name space is a tree.</b> Each node is a label of up to 63 characters; a full name is the path from a leaf up to the unnamed root, written left to right: <code>flits.cs.vu.nl.</code> (the final dot is the root). Below the root sit the top-level domains: generic ones such as <code>com</code>, <code>edu</code>, <code>org</code>, and one per country such as <code>nl</code> or <code>be</code>.</p>
      <p><b>Zones are the unit of administration.</b> The tree is cut into non-overlapping zones; each zone has a primary name server (records on its disk) and secondary servers that copy from it. A parent zone delegates a child by holding <code>NS</code> records that point to the child's servers. Where to cut is the parent administrator's choice: in the book's example, <code>washington.edu</code> serves <code>eng.washington.edu</code> itself but delegates <code>cs.washington.edu</code> to the department.</p>
      <p><b>Resource records.</b> Each record is (name, TTL, class, type, value). Common types: <code>A</code> (IPv4 address), <code>AAAA</code> (IPv6), <code>MX</code> (mail server with a preference), <code>NS</code> (name server of a zone), <code>CNAME</code> (alias), <code>PTR</code> (reverse lookup), <code>SOA</code> (zone parameters), <code>TXT</code>. The TTL says how many seconds a resolver may cache the record.</p>
      <p><b>Iterative vs recursive.</b> Your stub resolver asks one recursive resolver and waits (a recursive query). That resolver asks root, TLD and authoritative servers one after another; each either answers or returns a <i>referral</i> to the servers of a lower zone (iterative queries). Every referral is cached for its TTL, so the next lookup in the same zone skips the upper levels.</p>
      <p>Sources: Tanenbaum &amp; Wetherall, <i>Computer Networks</i> 5e, sec. 7.1.1 (name space), 7.1.2 (resource records), 7.1.3 (name servers, Fig. 7-5 zones); RFC 1034 sec. 4.2–4.3 (zones, resolution) and RFC 1035 sec. 3.2 (record types). The IP addresses in the simulation are examples (192.0.2.0/24 and 198.51.100.0/24 are documentation ranges from RFC 5737), except where the book gives none.</p>`,
    mount(el) {
      const L = NET.lesson(el, this, {
        intro: `<h3>Names for people, numbers for packets</h3>
          <p>Routers forward on ${T('ip')}s, but nobody wants to remember <code>130.37.16.112</code>. DNS maps names to addresses (and to mail servers, aliases and more). The clever part is not the lookup, it is how the work is <b>split</b> so that no single server holds the whole Internet.</p>
          <ul><li>The name space is a <b>tree</b>: <code>flits.cs.vu.nl</code> is read right to left: root → <code>nl</code> → <code>vu</code> → <code>cs</code> → <code>flits</code>.</li>
          <li>The tree is cut into <b>zones</b>. Each zone has its own ${T('authns', 'authoritative servers')}. A parent only knows <i>who</i> runs each child zone (an <code>NS</code> record), not the child's names.</li>
          <li>Your ${T('resolver', 'recursive resolver')} walks down the zones, following referrals, and <b>caches</b> each one for its TTL.</li></ul>
          <div class="keyidea"><b>Key idea.</b> Delegation is what makes DNS scale: the root servers only know the TLDs, a TLD only knows its children, and each organisation runs the names it owns.</div>
          <p>Pick a name below and step through the lookup. Then look up a <b>second name in the same zone</b> without resetting the cache, and count how many servers are asked.</p>`,
        quiz: [
          { q: 'The root server is asked for <code>flits.cs.vu.nl</code>. What does it return?', opts: ['The IP address of flits', 'A referral: the NS records of the nl zone', 'An error, because it does not know the name'], a: 1, why: 'The root only holds delegations for the top-level domains. It sends the resolver one level down.' },
          { q: 'The resolver has just resolved <code>flits.cs.vu.nl</code>. Now it is asked for <code>www.cs.vu.nl</code>. How many servers must it contact?', opts: ['Four again', 'One: the cs.vu.nl server, because the referral to it is still cached', 'None'], a: 1, why: 'The NS records for cs.vu.nl were cached with their TTL, so the resolver goes straight to that zone\'s server. It has never seen www, so it still needs one query.' },
          { q: 'Who decides that <code>cs.washington.edu</code> is a separate zone?', opts: ['IANA', 'The administrator of washington.edu, by delegating it', 'The edu registry'], a: 1, why: 'Zone cuts below a domain are chosen by that domain\'s administrator, who adds NS records for the child (book sec. 7.1.3).' }
        ],
        see: [['dns', 'the same lookup with packets, ports and message formats'], ['f-homerouter', 'the home router often forwards your DNS queries'], ['journey', 'the DNS step at the start of a page load']]
      });
      const NAMES = [['flits.cs.vu.nl', 'flits.cs.vu.nl (book example)'], ['www.cs.vu.nl', 'www.cs.vu.nl (alias, same zone)'], ['www.uclouvain.be', 'www.uclouvain.be'], ['eng.washington.edu', 'eng.washington.edu (no zone cut)'], ['www.cs.washington.edu', 'www.cs.washington.edu (delegated)'], ['nosuch.vu.nl', 'nosuch.vu.nl (does not exist)']];
      let cache = new Set(), res = null, asked = [];
      const nameSel = NET.select(NAMES, 'flits.cs.vu.nl', run);
      const g1 = h('div', { class: 'group' });
      L.controls.append(h('div', { class: 'group' }, NET.field('Name to look up', nameSel, 'Choose a name. The resolver cache is kept between lookups.'), NET.btn('↺ Empty the cache', 'Forget every cached referral and answer (as if all TTLs expired)', () => { cache = new Set(); asked = []; run(); })), g1);
      const P = NET.Player(g1, { render });
      function run() {
        const before = new Set(cache);
        res = F3.resolve(nameSel.value, before);
        cache = res.cacheAfter;
        asked.unshift(nameSel.value + ': ' + res.queries + (res.queries === 1 ? ' server' : ' servers'));
        P.load(res.steps.map((st, i) => ({ st, i, before })), 0);
      }
      // tree layout
      const TREE = { '.': [380, 26], com: [80, 96], edu: [240, 96], be: [440, 96], nl: [640, 96], 'washington.edu': [240, 166], 'uclouvain.be': [440, 166], 'vu.nl': [640, 166], 'cs.washington.edu': [130, 236], 'eng.washington.edu': [310, 236], 'www.uclouvain.be': [440, 236], 'cs.vu.nl': [640, 236], 'flits.cs.vu.nl': [585, 306], 'www.cs.vu.nl': [695, 306], 'www.cs.washington.edu': [130, 306], 'nosuch.vu.nl': [790, 236] };
      const PARENT = n => n === '.' ? null : (n.includes('.') ? n.slice(n.indexOf('.') + 1) : '.');
      function render(fr) {
        const W = 850, H = 350, svg = svgEl(W, H, 620);
        const name = nameSel.value, chain = F3.zoneChain(name);
        const curZone = fr.st.to !== 'stub' && fr.st.to !== 'resolver' ? fr.st.to : null;
        const visited = new Set(res.steps.slice(0, fr.i + 1).filter(x => x.to !== 'stub' && x.to !== 'resolver').map(x => x.to));
        // zone boxes
        const zoneBox = { 'cs.vu.nl': [535, 216, 210, 110], 'vu.nl': [590, 146, 100, 42], 'washington.edu': [190, 146, 180, 112], 'cs.washington.edu': [70, 216, 120, 110], 'uclouvain.be': [380, 146, 120, 110] };
        Object.entries(zoneBox).forEach(([z, [x, y, w, hh]]) => { const on = visited.has(z); rect(svg, x, y, w, hh, { rx: 14, fill: on ? '#38c79310' : 'none', stroke: z === curZone ? HOT : on ? ON : '#4f8cff55', dash: '5 4', sw: z === curZone ? 2.5 : 1.3 }); });
        // edges
        const shown = n => n !== 'nosuch.vu.nl' || name === n;
        Object.keys(TREE).filter(shown).forEach(n => { const p = PARENT(n); if (p && TREE[p]) { const [x1, y1] = TREE[p], [x2, y2] = TREE[n]; const onPath = name === n || name.endsWith('.' + n) || n === name; line(svg, x1, y1 + 12, x2, y2 - 12, { c: onPath ? ACC : DIM, w: onPath ? 2.5 : 1.5 }); } });
        Object.entries(TREE).filter(([n]) => shown(n)).forEach(([n, [x, y]]) => {
          const label = n === '.' ? '(root)' : n.split('.')[0];
          const onPath = name === n || name.endsWith('.' + n) || n === '.';
          const isZone = !!F3.ZONES[n], isCur = n === curZone, isTarget = n === name;
          const w = Math.max(54, label.length * 7.5 + 18);
          rect(svg, x - w / 2, y - 12, w, 24, { rx: 12, fill: isCur ? '#3a2f14' : isTarget ? '#1d3a30' : onPath ? '#22325a' : '#1b2438', stroke: isCur ? HOT : isTarget ? ON : onPath ? ACC : DIM });
          svg.append(txt(x, y + 4, label, { 'text-anchor': 'middle', fill: '#e6ebf5', 'font-size': 11.5, 'font-weight': isZone ? 700 : 500, class: 'mono' }));
        });
        svg.append(txt(12, 340, 'Dashed boxes are zones below the TLDs. Bold labels are zone apexes with their own name servers.', { 'font-size': 10 }));
        // message log
        const rows = res.steps.slice(0, fr.i + 1).map((st, i) => [String(i + 1), st.from === 'stub' ? 'your app → resolver' : st.to === 'stub' ? 'resolver → your app' : 'resolver → ' + (st.to === '.' ? 'root' : st.to) + ' server', st.q || '—', st.a || '(waiting)']);
        NET.clear(L.stage);
        L.stage.append(h('div', { class: 'scroll-x' }, svg), h('div', { class: 'devcard', style: { marginTop: '8px' } }, h('h5', null, 'Messages so far'), h('div', { class: 'scroll-x' }, NET.table(['#', 'who asks whom', 'question', 'reply'], rows))));
        const st = fr.st;
        let text;
        if (st.from === 'stub') text = `Your application calls the stub resolver, which sends one <b>recursive</b> query for <code>${name}</code> to the resolver (your ISP's, or a public one) and waits. The resolver's cache currently holds ${fr.before.size ? [...fr.before].filter(x => !x.startsWith('ans:')).map(z => '<code>' + z + '</code>').join(', ') + ' referrals' + ([...fr.before].some(x => x.startsWith('ans:')) ? ' and some final answers' : '') : 'nothing'}.`;
        else if (st.kind === 'cache') text = `The resolver already has the answer for <code>${name}</code> and its TTL has not run out, so it replies at once. <b>Zero</b> servers were contacted.`;
        else if (st.kind === 'referral') text = `The resolver asks the <b>${st.to === '.' ? 'root' : st.to}</b> server. It is not the authority for <code>${name}</code>, so it returns a <b>referral</b>: ${st.a}. The resolver caches it.`;
        else if (st.to === 'stub') text = `Done. This lookup needed <b>${res.queries}</b> ${res.queries === 1 ? 'query' : 'queries'} to name servers (cold cache: ${chain.length}). Now choose another name in the same zone and look again.`;
        else text = `The <b>${st.to}</b> server is authoritative for the zone that contains <code>${name}</code>, so it answers: <code>${st.a}</code>.` + (st.a.includes('CNAME') ? ' A CNAME is an alias: the resolver would now look up the canonical name, here in the same zone.' : '') + (st.a.includes('NXDOMAIN') ? ' An authoritative "no such name" is also cached, for the time given in the zone\'s SOA record.' : '');
        NET.msg(L.explain, 'Step ' + (fr.i + 1) + ' of ' + res.steps.length, text, asked.length > 1 ? h('div', { class: 'devcard', style: { marginTop: '8px' } }, h('h5', null, 'Servers asked per lookup'), h('div', { html: asked.slice(0, 5).map(x => '<div class="mono" style="font-size:12px">' + x + '</div>').join('') })) : null);
      }
      run();
      return { destroy: () => P.destroy() };
    }
  });

  // =====================================================================
  // 10. Scales: from your room to the planet
  // =====================================================================
  NET.register({
    id: 'f-scales', cat: 'found', icon: '\ud83c\udf0d', title: 'From your room to the planet: LAN, MAN, WAN, Internet',
    desc: 'Networks are classified by size: personal, local, metropolitan, wide area, and the internetwork that joins them. Follow a packet to four destinations and see which kinds of network it crosses, who owns each one, and why the path is often not the shortest.',
    tags: 'basics fundamentals scale pan lan man wan internetwork internet isp pop backbone ixp peering transit tier 1 access network dsl dslam cable cmts ftth ont olt last mile propagation delay',
    theory: `<p><b>Classification by scale.</b> The book orders networks by the distance between the machines: about 1 m (personal area network), 10 m to 1 km (room, building, campus: LAN), 10 km (city: MAN), 100 to 1000 km (country, continent: WAN) and 10,000 km (planet: the Internet, an internetwork). Distance matters because different technologies work at different scales.</p>
      <p><b>Getting into the Internet.</b> The access network, or "last mile", joins a home to its ISP: DSL over the phone line (DSL modem to a DSLAM), cable (cable modem to a CMTS at the headend), or fibre to the home. Packets enter the ISP at its <b>POP</b> (point of presence). The ISP's long-distance links between POPs in different cities form its <b>backbone</b>.</p>
      <p><b>Between ISPs.</b> ISPs exchange traffic at <b>IXPs</b> (Internet exchange points): basically a room of routers, one or more per ISP, joined by a LAN. Two ISPs that exchange traffic without paying each other <b>peer</b>; a small ISP that pays a larger one to reach the rest of the Internet buys <b>transit</b>. Tier-1 ISPs pay no one for transit. The path a packet takes follows these business choices, so it is often not the shortest one.</p>
      <p><b>Propagation delay.</b> Signals travel at roughly 2/3 of the speed of light in copper and fibre, about 200 km per millisecond, so 1000 km of cable adds about 5 ms each way before any queueing.</p>
      <p>Sources: Tanenbaum &amp; Wetherall, <i>Computer Networks</i> 5e, sec. 1.2 (Fig. 1-6, classification by scale), 1.2.1–1.2.5 (PAN, LAN, MAN, WAN, internetworks), 1.5.1 (Fig. 1-29, access networks, POP, backbone, IXP, peering, transit, tier-1), 2.2 (propagation speed in guided media). Distances in the simulation are illustrative, not measured.</p>`,
    mount(el) {
      const L = NET.lesson(el, this, {
        intro: `<h3>One Internet, many networks</h3>
          <p>"The Internet" is not one network. It is thousands of networks, owned by different companies, glued together by routers. Each one has a size, and the size decides the technology:</p>
          <ul><li><b>PAN</b> (about 1 m): Bluetooth earbuds and your phone.</li>
          <li><b>LAN</b> (a room to a campus): your home Wi-Fi and switch, the university network. One owner, one ${T('broadcast')} domain or a few.</li>
          <li><b>MAN</b> (a city): the cable or fibre network that connects homes to the ISP.</li>
          <li><b>WAN</b> (a country or continent): an ISP's ${T('backbone', 'backbone')} of long fibre links between routers in different cities.</li>
          <li><b>Internetwork</b> (the planet): all of the above, joined where ISPs meet.</li></ul>
          <div class="keyidea"><b>Key idea.</b> Your packet crosses networks owned by different organisations. Where they meet, either they <b>peer</b> (exchange traffic for free) or one <b>buys transit</b> from the other, and that decides the route.</div>
          <p>Choose a destination and an access technology below, then follow the highlighted path.</p>`,
        quiz: [
          { q: 'You print a document on the printer in the next room. Which networks does the data cross?', opts: ['LAN only', 'LAN, the access network and the ISP', 'It goes through the ISP\'s DNS first'], a: 0, why: 'Both machines are in the same LAN (same subnet), so the frames go through your switch or access point and never leave the house.' },
          { q: 'What is an IXP?', opts: ['The ISP\'s customer support centre', 'A building where many ISPs connect their routers to a shared LAN to exchange traffic', 'The modem in your home'], a: 1, why: 'At an IXP, ISP routers meet on a LAN. Peering there lets two ISPs hand traffic to each other directly.' },
          { q: 'Why can the path to a server be longer than the straight line?', opts: ['Because routers choose randomly', 'Because ISPs route according to their peering and transit agreements, not geometry', 'Because light is slower in fibre'], a: 1, why: 'An ISP sends traffic to a peer if it has one, otherwise to its paid transit provider, even if that is far away (book sec. 1.5.1).' }
        ],
        see: [['f-homerouter', 'what happens in the box at the edge of your LAN'], ['dijkstra', 'how routers inside one network pick paths'], ['traceroute', 'see the hops of a real path']]
      });
      const DEST = [['printer', 'The printer in the next room'], ['neighbour', 'A neighbour on the same ISP'], ['peer', 'A video site whose network peers with your ISP'], ['transit', 'A server abroad, reached by paid transit']];
      const dSel = NET.select(DEST, 'peer', draw), aSel = NET.select([['ftth', 'Fibre to the home'], ['dsl', 'DSL (phone line)'], ['cable', 'Cable TV']], 'ftth', draw);
      L.controls.append(h('div', { class: 'group' }, NET.field('Destination', dSel, 'Where the packet goes'), NET.field('Access network', aSel, 'How your home connects to the ISP')));
      function draw() {
        const segs = F3.route(dSel.value, aSel.value), used = new Set(segs.map(x => x.seg)), A = F3.ACCESS[aSel.value];
        const W = 910, H = 380, svg = svgEl(W, H, 680);
        // scale bands
        const bands = [['LAN', 10, 150, '#4f8cff'], ['MAN', 160, 330, '#38c793'], ['WAN', 340, 768, '#c77dff'], ['LAN', 772, 906, '#4f8cff']];
        bands.forEach(([n, x1, x2, c]) => { svg.append(s('rect', { x: x1, y: 14, width: x2 - x1, height: 330, rx: 12, fill: c + '0d', stroke: c + '55', 'stroke-dasharray': '6 5' })); svg.append(txt((x1 + x2) / 2, 32, n, { 'text-anchor': 'middle', fill: c, 'font-weight': 700, 'font-size': 12 })); });
        const node = (x, y, label, sub, seg, icon) => { const on = used.has(seg); rect(svg, x - 64, y - 24, 128, 48, { fill: on ? '#1d3a30' : '#1b2438', stroke: on ? ON : DIM }); svg.append(txt(x, y - 4, (icon ? icon + ' ' : '') + label, { 'text-anchor': 'middle', fill: on ? '#e6ebf5' : '#93a0bd', 'font-size': 11.5, 'font-weight': 600 })); if (sub) svg.append(txt(x, y + 12, sub, { 'text-anchor': 'middle', 'font-size': 9.5 })); };
        const link = (x1, y1, x2, y2, seg, label) => { const on = used.has(seg); line(svg, x1, y1, x2, y2, { c: on ? HOT : DIM, w: on ? 3.5 : 2 }); if (label) svg.append(txt((x1 + x2) / 2, (y1 + y2) / 2 - 6, label, { 'text-anchor': 'middle', 'font-size': 9.5, fill: on ? '#ffd27a' : '#6b7894' })); };
        // home
        node(80, 80, 'Laptop', '', 'lan', '\ud83d\udcbb'); link(80, 104, 80, 166, 'lan');
        node(80, 190, 'Home router', A.home + ' + Wi-Fi', 'lan', '\ud83d\udcf6');
        node(80, 300, 'Printer', 'same LAN', dSel.value === 'printer' ? 'lan' : 'x', '\ud83d\udda8\ufe0f'); link(80, 214, 80, 276, dSel.value === 'printer' ? 'lan' : 'x');
        // access network ends at the POP (Fig. 1-29: the DSLAM / CMTS sits in the POP)
        node(245, 190, 'ISP POP', A.isp + ' via ' + A.medium, 'pop'); link(144, 190, 181, 190, 'access');
        node(245, 80, 'Neighbour', 'same POP', 'access2', '\ud83c\udfe0'); link(245, 166, 245, 104, 'access2');
        // backbone, IXP, tier1
        node(420, 190, 'ISP backbone', 'routers in many cities', 'backbone'); link(309, 190, 356, 190, 'backbone');
        node(560, 100, 'IXP', 'peering LAN', 'ixp'); link(470, 166, 520, 124, 'ixp', 'peer');
        node(560, 290, 'Tier-1 ISP', 'pays no one', 'tier1'); link(470, 214, 520, 266, 'tier1', 'transit $');
        node(700, 190, 'Other ISP', 'content / destination', 'isp2'); link(600, 112, 660, 170, 'isp2'); link(600, 278, 660, 212, used.has('tier1') ? 'isp2' : 'x');
        node(838, 190, 'Server farm', 'data centre LAN', 'dc', '🗄️'); link(764, 190, 774, 190, 'dc');
        const km = F3.routeKm(segs);
        svg.append(txt(12, 368, `Path: ${segs.length} network${segs.length > 1 ? 's' : ''}, about ${km} km of cable, so about ${F3.propMs(km)} ms of one-way propagation delay (at ~200 km/ms).`, { 'font-size': 11, fill: '#c9d3ea' }));
        NET.clear(L.stage);
        L.stage.append(h('div', { class: 'scroll-x' }, svg), h('div', { class: 'devcard', style: { marginTop: '8px' } }, h('h5', null, 'Networks crossed, in order'), h('div', { class: 'scroll-x' }, NET.table(['#', 'network', 'scale', 'cable (illustrative)'], segs.map((x, i) => [String(i + 1), x.who, x.scale, x.km < 1 ? Math.round(x.km * 1000) + ' m' : x.km + ' km'])))));
        const why = {
          printer: 'The printer is on the same LAN, so the frame goes laptop → Wi-Fi access point → printer. The router does not route it and nothing leaves the house.',
          neighbour: `Your packet leaves through the ${A.home}, crosses the ${A.medium} to the ${A.isp}, and reaches your ISP's POP. Your neighbour is a customer of the same POP, so the ISP sends it straight back down their access link. Even next door, the data goes through the ISP.`,
          peer: 'Your ISP and the video site\'s network both have routers at an IXP and have agreed to <b>peer</b>, so your ISP hands the packet over there, at no charge to either side. Big content networks peer with many access ISPs to be close to their users.',
          transit: 'Your ISP has no peering with the destination\'s network, so it sends the packet to the <b>tier-1 transit provider</b> it pays. The tier-1 carries it across its long-haul backbone and delivers it. This path is longer, crosses more owners, and costs your ISP money per megabit.'
        };
        NET.msg(L.explain, DEST.find(d => d[0] === dSel.value)[1], why[dSel.value]);
      }
      draw();
    }
  });

  // =====================================================================
  // 11. Peer-to-peer: swarms and DHTs
  // =====================================================================
  NET.register({
    id: 'f-p2p', cat: 'found', icon: '\ud83e\udd1d', title: 'Peer-to-peer: swarms, rarest-first and Chord',
    desc: 'In client-server, one site serves everyone. In peer-to-peer, every peer is also a server. Compare how capacity scales, trade chunks in a BitTorrent-style swarm (in-order vs rarest-first), and look up a key on a Chord ring with finger tables.',
    tags: 'basics fundamentals p2p peer-to-peer client server bittorrent torrent tracker swarm seed leecher chunk rarest first choke unchoke dht distributed hash table chord finger table successor',
    theory: `<p><b>Self-scaling.</b> Take N users with 1 Mbps of upload each: together they can upload N Mbps, and the book shows that a pipelined tree of peers can use all of it even to spread one file. A web site's capacity is fixed: shared by N users, each gets at most capacity/N. That is why P2P is called self-scaling.</p>
      <p><b>BitTorrent.</b> A torrent file names a <i>tracker</i> and lists the content's equal-sized chunks with a SHA-1 hash of each. A new peer asks the tracker for members of the <i>swarm</i>, then trades chunks with them. Peers that have the whole file are <i>seeders</i>. Peers exchange lists of the chunks they have and fetch <b>rare chunks first</b>, so every chunk is soon available at many peers and nobody depends on the seeder. A peer keeps uploading to the few peers that give it the best download rate (they are <i>unchoked</i>) and occasionally tries a random peer; free-riders end up choked.</p>
      <p><b>Chord DHT.</b> Peers and keys are hashed onto a ring of 2<sup>m</sup> identifiers. A key is stored at <code>successor(key)</code>, the first node at or after it. Each node keeps a finger table of m entries: entry i points to <code>successor(k + 2<sup>i</sup>)</code>. To look up a key, a node forwards the request to the finger whose start most closely precedes the key; each hop about halves the remaining distance, so a lookup takes about log<sub>2</sub> N hops.</p>
      <p>Simplifications in the swarm: one upload and one download per peer per round, all peers equally fast, no choking. The ring is the book's example, Fig. 7-71: m = 5, nodes 1, 4, 7, 12, 15, 20 and 27.</p>
      <p>Sources: Tanenbaum &amp; Wetherall, <i>Computer Networks</i> 5e, sec. 7.5.4 (P2P capacity argument, BitTorrent, Fig. 7-70; Chord, Fig. 7-71); B. Cohen, "Incentives Build Robustness in BitTorrent" (2003); BEP 3, The BitTorrent Protocol Specification (bittorrent.org); I. Stoica et al., "Chord: A Scalable Peer-to-peer Lookup Service for Internet Applications", SIGCOMM 2001.</p>`,
    mount(el) {
      const L = NET.lesson(el, this, {
        intro: `<h3>Everyone is a client and a server</h3>
          <p>So far, every example had a client asking a server. In ${T('p2p')} systems, every participant (a <b>peer</b>) downloads <i>and</i> uploads. Three questions make it work:</p>
          <ul><li><b>Does it scale?</b> Yes: every new peer brings upload capacity, while a server's capacity is fixed.</li>
          <li><b>How are pieces shared?</b> In a BitTorrent ${T('tracker', 'swarm')}, peers trade chunks and fetch the <b>rarest</b> ones first.</li>
          <li><b>How do you find anything without a central server?</b> A ${T('dht')} such as Chord spreads the index over the peers and finds any key in about log<sub>2</sub>N hops.</li></ul>
          <div class="keyidea"><b>Key idea.</b> Rarest-first is not about speed for one peer. It keeps every chunk alive in the swarm, so the swarm survives when the original seeder leaves.</div>
          <p>Use the <b>View</b> menu below to switch between the three experiments.</p>`,
        quiz: [
          { q: 'A site can send 100 Mbps in total. 1000 users with 1 Mbps links want the same file. How fast can each download from the site?', opts: ['1 Mbps', '0.1 Mbps', '100 Mbps'], a: 1, why: '100 Mbps shared by 1000 users is 0.1 Mbps each. In a swarm, each of them could also upload, so the total grows with the number of users.' },
          { q: 'The seeder leaves after uploading each chunk once. Which policy can still finish?', opts: ['In-order: everyone asks for chunk 0, then 1, ...', 'Rarest-first', 'Neither'], a: 1, why: 'With in-order, the seeder\'s uploads are spent on the same early chunks, so later chunks never reach the swarm. Rarest-first sends each upload to the chunk with the fewest copies. Try both in the swarm view.' },
          { q: 'On the book\'s Chord ring, node 1 looks up key 16. Which nodes are visited?', opts: ['1, 4, 7, 12, 15', '1, 12, 15, and the answer is 20', '1, then 20 directly'], a: 1, why: 'Node 1\'s closest finger before 16 has start 9 → node 12; node 12\'s closest finger before 16 has start 14 → node 15; 16 lies between 15 and its successor 20, so 20 holds the key.' }
        ],
        see: [['f-scales', 'peers are homes at the edge of these networks'], ['tcp-conn', 'peers trade chunks over TCP connections'], ['cwnd', 'many parallel connections share the bottleneck through congestion control']]
      });
      const view = NET.select([['cap', 'Capacity: server vs swarm'], ['swarm', 'Swarm: trading chunks'], ['chord', 'Chord: finding a key']], 'swarm', build);
      const extra = h('div', { class: 'group' });
      L.controls.append(h('div', { class: 'group' }, NET.field('View', view, 'Switch experiment')), extra);
      let P = null;
      function build() {
        if (P) { P.destroy(); P = null; }
        NET.clear(extra);
        ({ cap: buildCap, swarm: buildSwarm, chord: buildChord })[view.value]();
      }
      // ---- capacity
      function buildCap() {
        const n = h('input', { type: 'range', min: 1, max: 4, step: 0.05, value: 3, oninput: draw }), srv = NET.select([['100', '100 Mbps'], ['1000', '1 Gbps'], ['10000', '10 Gbps']], '1000', draw);
        extra.append(NET.field('Users (log scale)', n, 'Number of downloaders, from 10 to 10,000'), NET.field('Server capacity', srv, 'Total upload capacity of the site'));
        function draw() {
          const N = Math.round(Math.pow(10, +n.value)), S = +srv.value, r = F3.perUserMbps(N, S);
          const W = 640, H = 240, svg = svgEl(W, H, 480);
          const bar = (y, label, v, c) => { rect(svg, 190, y, 400, 34, { fill: '#121a2c', stroke: DIM }); rect(svg, 190, y, Math.max(2, 400 * v), 34, { fill: c, stroke: c }); svg.append(txt(180, y + 22, label, { 'text-anchor': 'end', fill: '#e6ebf5', 'font-size': 12 })); svg.append(txt(196 + Math.max(2, 400 * v), y + 22, (Math.round(v * 1000) / 1000) + ' Mbps', { fill: '#e6ebf5', 'font-size': 12, 'font-weight': 700 })); };
          bar(40, 'Client-server, each user', r.cs, '#ff8a5c'); bar(100, 'Swarm (ideal), each user', r.p2p, ON);
          svg.append(txt(190, 170, `${N.toLocaleString('en')} users × 1 Mbps upload = ${N.toLocaleString('en')} Mbps of swarm capacity`, { fill: '#c9d3ea', 'font-size': 11.5 }));
          svg.append(txt(190, 190, `Server: ${S.toLocaleString('en')} Mbps shared by ${N.toLocaleString('en')} = ${Math.round(S / N * 1000) / 1000} Mbps each (capped at the 1 Mbps link)`, { fill: '#c9d3ea', 'font-size': 11.5 }));
          svg.append(txt(190, 222, 'The ideal swarm ignores uneven links and churn; the book warns these are back-of-the-envelope numbers.', { 'font-size': 10 }));
          NET.clear(L.stage); L.stage.append(h('div', { class: 'scroll-x' }, svg));
          NET.msg(L.explain, 'Who runs out first?', r.cs >= 1 ? `With ${N.toLocaleString('en')} users the server still has enough capacity: the limit is each user's own 1 Mbps link. Add users until the server bar starts to shrink.` : `The server is the bottleneck: ${S.toLocaleString('en')} Mbps divided among ${N.toLocaleString('en')} users. In the swarm each new user also uploads, so capacity grows with demand. The book calls this <b>self-scaling</b>.`);
        }
        draw();
      }
      // ---- swarm
      function buildSwarm() {
        const pol = NET.select([['rarest', 'Rarest-first'], ['inorder', 'In-order (chunk 0, 1, 2...)']], 'rarest', run), seed = NET.select([['stay', 'Seeder stays'], ['leave', 'Seeder leaves after 8 uploads']], 'leave', run);
        const g = h('div', { class: 'group' });
        extra.append(NET.field('Peers ask for', pol, 'Which missing chunk a peer requests'), NET.field('Seeder', seed, 'Does the original seeder stay?'), g);
        P = NET.Player(g, { render });
        let res;
        function run() {
          res = F3.swarm({ policy: pol.value, seedBudget: seed.value === 'leave' ? 8 : null, peers: 5, chunks: 8 });
          const init = { moves: [], has: [Array(8).fill(true)].concat(Array.from({ length: 5 }, () => Array(8).fill(false))), seedHere: true };
          P.load([init].concat(res.rounds).map((rd, i) => ({ rd, i })), 0);
        }
        function render(fr) {
          const rd = fr.rd, W = 640, H = 300, svg = svgEl(W, H, 520), C = 8, cw = 44, x0 = 120, y0 = 40, rh = 36;
          for (let c = 0; c < C; c++) svg.append(txt(x0 + c * cw + cw / 2, y0 - 10, 'chunk ' + c, { 'text-anchor': 'middle', 'font-size': 9.5 }));
          rd.has.forEach((row, p) => {
            const y = y0 + p * rh, gone = p === 0 && !rd.seedHere;
            svg.append(txt(x0 - 10, y + 22, p === 0 ? (gone ? 'Seeder (left)' : 'Seeder') : 'Peer ' + p, { 'text-anchor': 'end', fill: gone ? '#6b7894' : '#e6ebf5', 'font-size': 12, 'font-weight': 600 }));
            row.forEach((v, c) => { const fresh = rd.moves.some(m => m.to === p && m.chunk === c); rect(svg, x0 + c * cw + 3, y + 4, cw - 6, rh - 8, { rx: 5, fill: gone ? '#151b29' : fresh ? '#3a2f14' : v ? '#1d3a30' : '#121a2c', stroke: gone ? '#2a3349' : fresh ? HOT : v ? ON : '#2a3349' }); });
          });
          const copies = Array.from({ length: C }, (_, c) => rd.has.reduce((a, row, i) => a + ((i === 0 && !rd.seedHere) ? 0 : row[c] ? 1 : 0), 0));
          copies.forEach((k, c) => svg.append(txt(x0 + c * cw + cw / 2, y0 + 6 * rh + 18, k + (k === 1 ? ' copy' : ' copies'), { 'text-anchor': 'middle', 'font-size': 9.5, fill: k === 0 ? '#ff8a96' : '#93a0bd' })));
          NET.clear(L.stage);
          L.stage.append(h('div', { class: 'scroll-x' }, svg), h('p', { class: 'cap' }, 'Green: has the chunk. Yellow: received it this round. Each peer uploads at most one chunk and downloads at most one per round.'));
          const last = fr.i === res.rounds.length;
          const mv = rd.moves.map(m => `${m.from === 0 ? 'Seeder' : 'Peer ' + m.from} → Peer ${m.to}: chunk ${m.chunk}`).join('<br>');
          let text = fr.i === 0 ? `The seeder has all 8 chunks; five peers have none. Policy: <b>${pol.value === 'rarest' ? 'rarest-first' : 'in-order'}</b>. ${seed.value === 'leave' ? 'The seeder will leave after 8 uploads, enough for exactly one copy of each chunk if none is wasted.' : 'The seeder stays for the whole run.'}` : `Round ${fr.i}:<br><span class="mono" style="font-size:12px">${mv || 'no trade possible'}</span>`;
          if (last) text += res.complete ? `<br><br><b>Everyone has the file after ${res.rounds.length} rounds.</b>` : `<br><br><b>Stuck.</b> Chunk${res.lost.length > 1 ? 's' : ''} ${res.lost.join(', ')} left with the seeder and exist nowhere in the swarm. ${pol.value === 'inorder' ? 'In-order wasted the seeder\'s uploads on early chunks that peers could have traded among themselves. Switch to rarest-first.' : ''}`;
          NET.msg(L.explain, fr.i === 0 ? 'Start' : 'Round ' + fr.i + ' of ' + res.rounds.length, text);
        }
        run();
      }
      // ---- chord
      function buildChord() {
        const nodes = F3.CHORD.nodes, M = 1 << F3.CHORD.m;
        const from = NET.select(nodes.map(n => [String(n), 'node ' + n]), '1', run), key = NET.select(Array.from({ length: M }, (_, k) => [String(k), 'key ' + k]), '16', run);
        const g = h('div', { class: 'group' });
        extra.append(NET.field('Start at', from, 'The node that receives the lookup'), NET.field('Key', key, 'The identifier being looked up (0–31)'), g);
        P = NET.Player(g, { render });
        let res;
        function run() { res = F3.lookup(+from.value, +key.value); P.load(res.path.map((n, i) => ({ n, i })).concat([{ n: res.owner, i: res.path.length, done: true }]), 0); }
        function render(fr) {
          const W = 720, H = 400, svg = svgEl(W, H, 560), cx = 200, cy = 200, R = 160;
          const pos = k => { const a = -Math.PI / 2 + 2 * Math.PI * k / M; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; };
          svg.append(s('circle', { cx, cy, r: R, fill: 'none', stroke: DIM, 'stroke-width': 1.5 }));
          const cur = fr.done ? null : fr.n, visited = res.path.slice(0, fr.i + 1);
          // fingers of current node
          if (cur != null) F3.fingers(cur).forEach(f => { const [x1, y1] = pos(cur), [x2, y2] = pos(f.node); svg.append(s('path', { d: `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`, fill: 'none', stroke: '#6d93ec88', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' })); });
          // path
          for (let i = 1; i < visited.length; i++) { const [x1, y1] = pos(visited[i - 1]), [x2, y2] = pos(visited[i]); svg.append(s('path', { d: `M${x1} ${y1} Q${(x1 + x2) / 2 * 0.6 + cx * 0.4} ${(y1 + y2) / 2 * 0.6 + cy * 0.4} ${x2} ${y2}`, fill: 'none', stroke: HOT, 'stroke-width': 3 })); }
          for (let k = 0; k < M; k++) {
            const [x, y] = pos(k), isNode = nodes.includes(k), isKey = k === +key.value;
            const fill = fr.done && k === res.owner ? '#1d3a30' : k === cur ? '#3a2f14' : visited.includes(k) ? '#2c2148' : isNode ? '#22325a' : '#121a2c';
            svg.append(s('circle', { cx: x, cy: y, r: isNode ? 13 : 7, fill, stroke: fr.done && k === res.owner ? ON : k === cur ? HOT : isKey ? '#ff8a96' : isNode ? ACC : '#2a3349', 'stroke-width': isKey ? 2.5 : 1.5 }));
            if (isNode || isKey || k % 4 === 0) { const [lx, ly] = [cx + (R + 24) * Math.cos(-Math.PI / 2 + 2 * Math.PI * k / M), cy + (R + 24) * Math.sin(-Math.PI / 2 + 2 * Math.PI * k / M)]; svg.append(txt(lx, ly + 4, String(k), { 'text-anchor': 'middle', fill: isNode ? '#e6ebf5' : isKey ? '#ff8a96' : '#6b7894', 'font-size': isNode ? 12 : 10, 'font-weight': isNode ? 700 : 400 })); }
          }
          svg.append(txt(cx, cy + 4, 'm = 5, 32 ids', { 'text-anchor': 'middle', 'font-size': 10 }));
          // finger table of current node
          const show = cur != null ? cur : res.owner;
          svg.append(txt(420, 40, `Finger table of node ${show}`, { fill: '#e6ebf5', 'font-size': 13, 'font-weight': 700 }));
          svg.append(txt(420, 64, 'i', { 'font-size': 11 })); svg.append(txt(460, 64, 'start = k + 2^i', { 'font-size': 11 })); svg.append(txt(590, 64, 'successor', { 'font-size': 11 }));
          const nextHop = cur != null && fr.i + 1 < res.path.length ? res.path[fr.i + 1] : null;
          F3.fingers(show).forEach((f, i) => { const y = 88 + i * 26, used = cur != null && f.node === nextHop; rect(svg, 412, y - 16, 290, 22, { rx: 5, fill: used ? '#3a2f14' : '#121a2c', stroke: used ? HOT : '#2a3349' }); svg.append(txt(420, y, String(i), { fill: '#e6ebf5', class: 'mono' })); svg.append(txt(460, y, `${show} + ${1 << i} = ${f.start}`, { fill: '#e6ebf5', class: 'mono' })); svg.append(txt(590, y, 'node ' + f.node, { fill: '#e6ebf5', class: 'mono' })); });
          svg.append(txt(412, 240, `Successor of node ${show}: node ${F3.successor(show + 1)}`, { 'font-size': 11.5, fill: '#c9d3ea' }));
          svg.append(txt(412, 262, `Key ${key.value} is stored at successor(${key.value}) = node ${F3.successor(+key.value)}`, { 'font-size': 11.5, fill: '#c9d3ea' }));
          NET.clear(L.stage); L.stage.append(h('div', { class: 'scroll-x' }, svg));
          let text;
          const k = +key.value;
          if (fr.done) text = `Node <b>${res.owner}</b> holds key ${k}. The lookup took <b>${res.path.length - 1}</b> forwarding hop${res.path.length - 1 === 1 ? '' : 's'} on a ring of ${nodes.length} nodes (log<sub>2</sub> ${nodes.length} ≈ ${Math.log2(nodes.length).toFixed(1)}). Its address goes back to node ${res.path[0]}.`;
          else if (nextHop == null) text = `At node <b>${cur}</b>: key ${k} lies between ${cur} and its successor ${F3.successor(cur + 1)}${k === cur ? ' (it is this node itself)' : ''}, so the search ends here: the owner is node ${res.owner}.`;
          else text = `At node <b>${cur}</b>: key ${k} is not between ${cur} and its successor ${F3.successor(cur + 1)}. In the finger table, the entry whose start most closely precedes ${k} points to node <b>${nextHop}</b>, so the request jumps there.`;
          NET.msg(L.explain, fr.done ? 'Found' : 'Hop ' + (fr.i + 1), text);
        }
        run();
      }
      build();
      return { destroy: () => { if (P) P.destroy(); } };
    }
  });
})();
