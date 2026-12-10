/* Hand-checked tests for js/logic/found3-logic.js. Run: node tests/logic.test.js
   Expected values come from the book's worked examples where one exists. */
const F3 = require('../js/logic/found3-logic.js');
let pass = 0, fail = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g === w) pass++; else { fail++; console.log('FAIL', name, '\n  got ', g, '\n  want', w); } };

// Chord, Tanenbaum & Wetherall 5e sec. 7.5.4, Fig. 7-71(b): node 1's finger table
eq('fingers(1) starts', F3.fingers(1).map(f => f.start), [2, 3, 5, 9, 17]);
eq('fingers(1) nodes', F3.fingers(1).map(f => f.node), [4, 4, 7, 12, 20]);
eq('fingers(4) nodes', F3.fingers(4).map(f => f.node), [7, 7, 12, 12, 20]);
eq('fingers(12) starts', F3.fingers(12).map(f => f.start), [13, 14, 16, 20, 28]);
eq('fingers(12) nodes', F3.fingers(12).map(f => f.node), [15, 15, 20, 20, 1]);
// "look up key = 3 at node 1 ... the desired node is 4"
eq('lookup 1 -> 3', F3.lookup(1, 3), { path: [1], owner: 4 });
// "look up key = 16 at node 1 ... node 12 ... node 15 ... returns the IP address of 20"
eq('lookup 1 -> 16', F3.lookup(1, 16), { path: [1, 12, 15], owner: 20 });
eq('successor wraps', F3.successor(28), 1);
eq('lookup wraps 27 -> 2', F3.lookup(27, 2).owner, 4);

// DNS: zone of a name and the chain of delegations (sec. 7.1.3: cs.vu.nl is its own zone)
eq('zoneOf flits', F3.zoneOf('flits.cs.vu.nl'), 'cs.vu.nl');
eq('zoneOf eng.washington', F3.zoneOf('eng.washington.edu'), 'washington.edu');
eq('chain', F3.zoneChain('flits.cs.vu.nl'), ['.', 'nl', 'vu.nl', 'cs.vu.nl']);
const cold = F3.resolve('flits.cs.vu.nl', []);
eq('cold: 4 servers asked', cold.queries, 4);
const warm = F3.resolve('www.cs.vu.nl', cold.cacheAfter);
eq('warm sibling: only cs.vu.nl asked', warm.queries, 1);
const again = F3.resolve('flits.cs.vu.nl', cold.cacheAfter);
eq('repeat: answered from cache', again.queries, 0);

// Scales: printer stays in the LAN, transit path is longest
eq('printer', F3.route('printer', 'ftth').map(s => s.scale), ['LAN']);
eq('transit km', F3.routeKm(F3.route('transit', 'dsl')), 0.02 + 3 + 1 + 150 + 6000 + 800 + 0.5);
eq('prop 1000 km', F3.propMs(1000), 5);

// P2P capacity, sec. 7.5.4: a site's fixed capacity is shared; P2P stays at the user rate
eq('cs 10 users 100 Mbps', F3.perUserMbps(10, 100).cs, 1);
eq('cs 1000 users 100 Mbps', F3.perUserMbps(1000, 100).cs, 0.1);

// Swarm: with unlimited seed both policies finish; with the seed leaving after one
// copy of each chunk, rarest-first still finishes and in-order loses chunks.
const r1 = F3.swarm({ policy: 'rarest' }), r2 = F3.swarm({ policy: 'inorder' });
eq('rarest completes', r1.complete, true);
eq('inorder completes', r2.complete, true);
const b1 = F3.swarm({ policy: 'rarest', seedBudget: 8 }), b2 = F3.swarm({ policy: 'inorder', seedBudget: 8 });
eq('rarest + seed leaves completes', b1.complete, true);
eq('inorder + seed leaves stuck', b2.complete, false);
eq('inorder lost some chunks', b2.lost.length > 0, true);
// every move in every round obeys one upload and one download per peer
const okCaps = [r1, r2, b1, b2].every(res => res.rounds.every(rd => new Set(rd.moves.map(m => m.from)).size === rd.moves.length && new Set(rd.moves.map(m => m.to)).size === rd.moves.length));
eq('capacity rule', okCaps, true);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
