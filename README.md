# Network Deep-Dive Lab

Interactive networking simulations organised by OSI layer, plus a flagship "journey of a packet" from a phone to a web server.
Plain HTML/CSS/vanilla JavaScript. Nothing to install.

## Open it
1. Unzip the folder.
2. Double-click `index.html` (any modern browser: Chrome, Edge, Firefox, Safari).
3. Start with "Journey of a packet", then pick a layer from the tower on the right.

Hover or focus any button to see what it does.

## Live site
https://asaphuclouvain.github.io/network-deep-dive-lab/

## What is inside
47 simulations: 11 fundamentals lessons (start here), one per OSI layer group, the packet journey and the capstone.

## Sources
Every simulation lists its sources under the theory panel. They are kept in one place, `js/refs.js`:
Tanenbaum & Wetherall, *Computer Networks* 5th ed. (section numbers), the RFCs, IEEE standards and original papers.

## Code layout
- `js/core.js`, `js/learn.js`: shared drawing helpers, the step player, glossary and lesson frame.
- `js/logic/`: pure logic with no DOM (for now the fundamentals 9 to 11), tested by `tests/logic.test.js`.
- `js/sims/`: one file per layer group: drawing and explanations.
- `js/refs.js`: sources for every simulation.

## Tests
- `node tests/logic.test.js`: hand-checked answers (for example, the Chord lookups of Tanenbaum Fig. 7-71).
- `node tests/refs.test.js`: fails if a simulation has no source.
- `python3 tests/full.py 1400` and `python3 tests/full.py 390`: Playwright clicks every control of every simulation in headless Chromium and checks for errors and horizontal overflow.
