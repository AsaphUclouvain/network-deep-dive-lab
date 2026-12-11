# Decisions

Each entry: what we decided, why, and what we rejected.

## D1. The Network lab has its own look, not a copy of System Design Flows (2026-12-11)

**What.** The site got its own design layer, `css/site.css`, with a direction called "signal":

- deep ink-blue neutrals and an indigo accent, with a cyan-to-pink signal gradient for highlights;
- a rounded humanist sans with heavy headlines, pill-shaped buttons and soft 16px cards;
- a top bar with three destinations (Overview, Fundamentals, Packet journey) that become icon tabs on phones;
- a hero whose picture is one Ethernet frame cut into the headers each layer adds (L2, L3, L4, L7 and the FCS),
  under an animated carrier wave; each header jumps to its layer;
- an overview with a sticky OSI index beside the sections on desktop (a scrolling chip strip on tablets and
  phones) that lights up the section in view; the fundamentals are a numbered route, each layer a card grid.

The old shared `css/modern.css` (the same file in all three labs) is gone, and so is the shared top bar in
`js/chrome.js`. The "other labs" links now sit in the footer.

**Why.** The previous update copied the System Design Flows layout and its warm palette into this site and the OS
lab, so the three sites looked the same. System Design Flows stays exactly as it is; each lab should be
recognisable on its own. The OS lab uses a graphite and lime look with a left rail, so this site deliberately has
no rail, no graphite and no lime.

**Rejected.**

- Keeping one shared design file with a per-site accent colour: the sites would still look like one template.
- A left rail like the OS lab: it would make the two labs look related again, and this site's content is
  naturally a ladder of seven layers, which fits a short index.

## D2. Each site owns its copy of the theme mapping (2026-12-11)

**What.** `js/theme.js` keeps the mapping that recolours the simulations' drawings for light and dark, but the
neutral hue and chroma are now this site's own (`NEUTRAL` at the top of the mapping: an ocean blue). In the dark
theme the sims keep their navy; in the light theme neutrals become airy white and blue-grey.
`css/themed.css` is regenerated from it with `node tools/theme-css.js`.

**Why.** The neutrals decide most of a page's mood. With one copy shared between sites, every drawing in every lab
came out in the same warm paper tone.

**Rejected.** A shared library across the three repos: they are separate static sites on GitHub Pages with no
build step, and a shared file would make every change to one site risk the others.
