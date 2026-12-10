/* Every registered simulation must have at least one source in js/refs.js.
   Run: node tests/refs.test.js */
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'js', 'sims');
const ids = [];
for (const f of fs.readdirSync(dir)) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/NET\.register\(\{\s*id:\s*'([^']+)'/g)) ids.push(m[1]);
global.NET = { h: () => null };
eval(fs.readFileSync(path.join(__dirname, '..', 'js', 'refs.js'), 'utf8'));
const missing = ids.filter(id => !(NET.REFS[id] && NET.REFS[id].length));
const stale = Object.keys(NET.REFS).filter(id => !ids.includes(id));
const badUrl = Object.values(NET.REFS).flat().filter(r => r[1] && !/^https:\/\//.test(r[1]));
console.log(`${ids.length} simulations, ${ids.length - missing.length} with sources`);
if (missing.length) console.log('MISSING:', missing.join(', '));
if (stale.length) console.log('STALE (no such simulation):', stale.join(', '));
if (badUrl.length) console.log('BAD URL:', badUrl);
process.exit(missing.length || stale.length || badUrl.length ? 1 : 0);
