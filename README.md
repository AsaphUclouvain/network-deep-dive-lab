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

## Design and themes

The look is shared with the System Design Flows site: warm paper (light) and charcoal (dark) palettes, a serif display face, 1px rules and no thick bars. The theme button sits top right and the choice is shared by the three sites.

- `css/style.css` holds the component styles, written with fixed colours. **Do not link it directly.** After editing it, run `node tools/theme-css.js`: it writes `css/themed.css`, where every colour is a variable with a light and a dark value, and every border is thinned to 1px. `node tools/theme-css.js --check` fails if `themed.css` is out of date.
- `css/site.css` is this site's own design layer (top bar, overview with the OSI index, cards, simulation and lesson pages). The OS lab and System Design Flows have their own looks; nothing is shared between the three.
- `js/theme.js` maps the fixed colours the simulations draw with to the current theme (same mapping as the CSS), and `js/chrome.js` draws the top bar and the line icons.
