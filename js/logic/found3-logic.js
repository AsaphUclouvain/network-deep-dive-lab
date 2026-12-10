/* found3-logic.js — pure logic for Foundations 9–11 (names, scales, peer-to-peer).
   No DOM here: every function takes plain values and returns plain values,
   so tests/logic.test.js can check them against hand-worked answers.
   Sources are listed next to each function. */
(function (root) {
  'use strict';
  const F3 = {};

  // ---------------------------------------------------------------------------
  // DNS name space (Tanenbaum & Wetherall, Computer Networks 5e, sec. 7.1.1–7.1.3;
  // RFC 1034 sec. 4.3.2 for the resolution algorithm).
  // A tiny tree with zone cuts. Each zone lists the records it serves.
  // ---------------------------------------------------------------------------
  F3.ZONES = {
    '.': { ns: 'a.root-servers.net', ttl: 518400, delegates: ['nl', 'be', 'edu', 'com'] },
    'nl': { ns: 'ns1.dns.nl', ttl: 172800, delegates: ['vu.nl'] },
    'vu.nl': { ns: 'ns.vu.nl', ttl: 86400, delegates: ['cs.vu.nl'] },
    'cs.vu.nl': { ns: 'ns.cs.vu.nl', ttl: 86400, records: { 'flits.cs.vu.nl': ['A', '130.37.16.112'], 'www.cs.vu.nl': ['CNAME', 'soda.cs.vu.nl'], 'soda.cs.vu.nl': ['A', '130.37.20.20'] } },
    'be': { ns: 'a.ns.dns.be', ttl: 172800, delegates: ['uclouvain.be'] },
    'uclouvain.be': { ns: 'ns1.uclouvain.be', ttl: 3600, records: { 'www.uclouvain.be': ['A', '192.0.2.80'], 'uclouvain.be': ['MX', '10 mx.uclouvain.be'] } },
    'edu': { ns: 'a.edu-servers.net', ttl: 172800, delegates: ['washington.edu'] },
    'washington.edu': { ns: 'ns.washington.edu', ttl: 3600, delegates: ['cs.washington.edu'], records: { 'eng.washington.edu': ['A', '198.51.100.7'] } },
    'cs.washington.edu': { ns: 'ns.cs.washington.edu', ttl: 3600, records: { 'www.cs.washington.edu': ['A', '198.51.100.40'] } },
    'com': { ns: 'a.gtld-servers.net', ttl: 172800, delegates: [] }
  };
  // The zone that is authoritative for a name: the longest zone apex that is a suffix of it.
  F3.zoneOf = function (name) {
    let best = '.';
    for (const z of Object.keys(F3.ZONES)) if (z !== '.' && (name === z || name.endsWith('.' + z)) && z.length > best.length) best = z;
    return best;
  };
  // Chain of zones from the root down to the authoritative zone.
  F3.zoneChain = function (name) {
    const target = F3.zoneOf(name), chain = ['.'];
    let cur = '.';
    while (cur !== target) {
      const next = (F3.ZONES[cur].delegates || []).find(d => target === d || target.endsWith('.' + d));
      if (!next) break;
      chain.push(next); cur = next;
    }
    return chain;
  };
  /* Iterative resolution by a recursive resolver.
     cache: Set of zone names whose NS records the resolver still holds, plus
     'ans:'+name when it holds the final answer. Returns { steps, cacheAfter }.
     Each step: { from, to, q, a, kind } where kind is 'query' | 'referral' | 'answer' | 'cache'. */
  F3.resolve = function (name, cache) {
    cache = new Set(cache || []);
    const steps = [{ from: 'stub', to: 'resolver', kind: 'query', q: name + ' A?', a: '' }];
    if (cache.has('ans:' + name)) {
      steps.push({ from: 'resolver', to: 'stub', kind: 'cache', q: '', a: 'answer from cache (TTL not expired); no server contacted' });
      return { steps, cacheAfter: cache, queries: 0 };
    }
    const chain = F3.zoneChain(name);
    // start at the deepest zone whose NS the resolver has cached
    let start = 0;
    chain.forEach((z, i) => { if (cache.has(z)) start = i; });
    let queries = 0;
    for (let i = start; i < chain.length; i++) {
      const z = chain[i], Z = F3.ZONES[z];
      queries++;
      if (i < chain.length - 1) {
        const child = chain[i + 1];
        steps.push({ from: 'resolver', to: z, kind: 'referral', q: name + ' A?', a: `referral: ${child} NS ${F3.ZONES[child].ns} (TTL ${F3.ZONES[child].ttl} s)` });
        cache.add(child);
      } else {
        const rec = (Z.records || {})[name];
        steps.push({ from: 'resolver', to: z, kind: 'answer', q: name + ' A?', a: rec ? `${name} ${rec[0]} ${rec[1]}` : 'NXDOMAIN (no such name)' });
        cache.add('ans:' + name);
      }
    }
    steps.push({ from: 'resolver', to: 'stub', kind: 'answer', q: '', a: 'final answer handed back to the application' });
    return { steps, cacheAfter: cache, queries };
  };

  // ---------------------------------------------------------------------------
  // Network scales and the path across the Internet
  // (Tanenbaum & Wetherall sec. 1.2, Fig. 1-6 for the scale classes;
  //  sec. 1.5.1, Fig. 1-29 for access networks, POPs, backbones, IXPs, transit and tier-1 ISPs).
  // ---------------------------------------------------------------------------
  F3.ACCESS = {
    dsl: { home: 'DSL modem', isp: 'DSLAM', medium: 'telephone pair' },
    cable: { home: 'Cable modem', isp: 'CMTS', medium: 'cable-TV coax' },
    ftth: { home: 'ONT', isp: 'OLT', medium: 'optical fibre' }
  };
  // Segments a packet crosses for each destination. scale is the Fig. 1-6 class.
  F3.route = function (dest, access) {
    const A = F3.ACCESS[access] || F3.ACCESS.ftth;
    const lan = { seg: 'lan', who: 'Your home LAN (Wi-Fi + switch)', scale: 'LAN', km: 0.02 };
    const acc = { seg: 'access', who: `Access link: ${A.home} → ${A.isp} over ${A.medium}`, scale: 'MAN', km: 3 };
    const pop = { seg: 'pop', who: 'Your ISP\'s POP (point of presence)', scale: 'MAN', km: 1 };
    const bb = { seg: 'backbone', who: 'Your ISP\'s backbone', scale: 'WAN', km: 150 };
    if (dest === 'printer') return [lan];
    if (dest === 'neighbour') return [lan, acc, pop, { seg: 'access2', who: 'Neighbour\'s access link', scale: 'MAN', km: 3 }, { seg: 'lan2', who: 'Neighbour\'s home LAN', scale: 'LAN', km: 0.02 }];
    if (dest === 'peer') return [lan, acc, pop, bb, { seg: 'ixp', who: 'IXP: a LAN of ISP routers; the two ISPs peer (settlement-free)', scale: 'LAN', km: 0.1 }, { seg: 'isp2', who: 'Content ISP / data centre network', scale: 'WAN', km: 200 }, { seg: 'dc', who: 'Server farm LAN', scale: 'LAN', km: 0.5 }];
    if (dest === 'transit') return [lan, acc, pop, bb, { seg: 'tier1', who: 'Tier-1 transit provider (paid for by your ISP)', scale: 'WAN', km: 6000 }, { seg: 'isp2', who: 'Destination ISP backbone', scale: 'WAN', km: 800 }, { seg: 'dc', who: 'Server farm LAN', scale: 'LAN', km: 0.5 }];
    return [lan];
  };
  F3.routeKm = segs => Math.round(segs.reduce((a, s) => a + s.km, 0) * 100) / 100;
  // One-way propagation delay in ms at about 2e8 m/s in fibre and copper (Tanenbaum sec. 2.2: ~2/3 c).
  F3.propMs = km => Math.round(km / 200 * 100) / 100;

  // ---------------------------------------------------------------------------
  // Peer-to-peer capacity (Tanenbaum & Wetherall sec. 7.5.4: N users with 1 Mbps
  // each give N Mbps of upload; a site's capacity is fixed).
  // ---------------------------------------------------------------------------
  F3.perUserMbps = function (n, serverMbps, userMbps) {
    userMbps = userMbps || 1;
    return { cs: Math.min(userMbps, serverMbps / n), p2p: userMbps };
  };

  // ---------------------------------------------------------------------------
  // BitTorrent chunk trading (Tanenbaum & Wetherall sec. 7.5.4; Cohen 2003,
  // "Incentives Build Robustness in BitTorrent"; BEP 3, bittorrent.org).
  // Rounds: every holder uploads at most one chunk per round, every peer
  // downloads at most one. policy 'inorder' asks for the lowest missing chunk,
  // 'rarest' for the missing chunk with the fewest copies. When seedBudget is a
  // number, the seed leaves after that many uploads.
  // ---------------------------------------------------------------------------
  F3.swarm = function (opts) {
    const P = opts.peers || 5, C = opts.chunks || 8, policy = opts.policy || 'rarest', budget = opts.seedBudget == null ? Infinity : opts.seedBudget;
    const has = [Array(C).fill(true)].concat(Array.from({ length: P }, () => Array(C).fill(false))); // index 0 = seed
    let seedUp = 0, seedHere = true;
    const rounds = [];
    const copies = c => has.reduce((a, row, i) => a + ((i === 0 && !seedHere) ? 0 : row[c] ? 1 : 0), 0);
    const done = () => has.slice(1).every(r => r.every(Boolean));
    for (let r = 0; r < 60 && !done(); r++) {
      const busy = new Set(), moves = [];
      const snap = has.map(row => row.slice());
      for (let k = 0; k < P; k++) {
        const p = 1 + ((k + r) % P); // rotate who asks first, for fairness
        if (has[p].every(Boolean)) continue;
        const missing = [];
        for (let c = 0; c < C; c++) if (!has[p][c]) missing.push(c);
        const holdersOf = c => snap.map((row, i) => i).filter(i => i !== p && !busy.has(i) && snap[i][c] && (i !== 0 || (seedHere && seedUp < budget)));
        let order = missing.slice();
        if (policy === 'rarest') order.sort((a, b) => copies(a) - copies(b) || a - b);
        let pick = null;
        for (const c of order) {
          const hs = holdersOf(c);
          if (hs.length) { const peerFirst = hs.filter(i => i !== 0); pick = { c, from: peerFirst.length ? peerFirst[0] : 0 }; break; }
        }
        if (!pick) continue;
        busy.add(pick.from);
        moves.push({ to: p, from: pick.from, chunk: pick.c });
        if (pick.from === 0) seedUp++;
      }
      moves.forEach(m => { has[m.to][m.chunk] = true; });
      if (seedHere && seedUp >= budget) seedHere = false;
      rounds.push({ moves, has: has.map(row => row.slice()), seedHere });
      if (!moves.length) break;
    }
    const lost = [];
    for (let c = 0; c < C; c++) if (copies(c) === 0) lost.push(c);
    return { rounds, complete: done(), lost, seedUploads: seedUp };
  };

  // ---------------------------------------------------------------------------
  // Chord DHT lookup on the ring of Tanenbaum & Wetherall Fig. 7-71 (m = 5,
  // nodes 1, 4, 7, 12, 15, 20, 27). Stoica et al., SIGCOMM 2001.
  // ---------------------------------------------------------------------------
  F3.CHORD = { m: 5, nodes: [1, 4, 7, 12, 15, 20, 27] };
  const inOpenClosed = (x, a, b, M) => { x = (x - a + M) % M; b = (b - a + M) % M; return x > 0 && (b === 0 ? true : x <= b); }; // x in (a, b]
  const inOpen = (x, a, b, M) => { x = (x - a + M) % M; b = (b - a + M) % M; return x > 0 && x < (b === 0 ? M : b); }; // x in (a, b)
  F3.successor = function (k, ring) { ring = ring || F3.CHORD; const M = 1 << ring.m; k = ((k % M) + M) % M; const s = ring.nodes.find(n => n >= k); return s == null ? ring.nodes[0] : s; };
  F3.fingers = function (k, ring) {
    ring = ring || F3.CHORD; const M = 1 << ring.m;
    return Array.from({ length: ring.m }, (_, i) => { const start = (k + (1 << i)) % M; return { i, start, node: F3.successor(start, ring) }; });
  };
  // Returns the list of nodes visited and the node that holds the key.
  F3.lookup = function (startNode, key, ring) {
    ring = ring || F3.CHORD; const M = 1 << ring.m;
    const path = [startNode]; let k = startNode;
    for (let guard = 0; guard < 2 * ring.m + 2; guard++) {
      const succ = F3.successor(k + 1, ring);
      if (key === k) return { path, owner: k };
      if (inOpenClosed(key, k, succ, M)) return { path, owner: succ };
      // closest finger whose start strictly precedes key (Tanenbaum's rule)
      const cand = F3.fingers(k, ring).filter(f => inOpen(f.start, k, key, M));
      const best = cand.length ? cand.reduce((a, b) => ((b.start - k + M) % M > (a.start - k + M) % M ? b : a)) : { node: succ };
      k = best.node === k ? succ : best.node;
      path.push(k);
    }
    return { path, owner: null };
  };

  root.NET = root.NET || {};
  root.NET.F3 = F3;
  if (typeof module !== 'undefined') module.exports = F3;
})(typeof window !== 'undefined' ? window : globalThis);
