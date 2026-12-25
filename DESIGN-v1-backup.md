# DESIGN.md: how The Dog Stop Order Tracker should look

**Read this before changing anything visual:** colors, fonts, spacing, buttons, forms, tables, alerts, page layout, charts, or any
copy a person reads on screen. `CLAUDE.md` points here, and the `/design` command starts from here.

Status (Dec 11 2026): rules agreed with Dean. **The palette in section 2 is a proposal, not yet applied.** Nothing in `style.css` has
been changed. Approve the look (a mockup first, then one small PR) before it goes into code.

## 0. The brief in four lines
- **What:** an internal tool. Staff log orders and usage, the purchaser watches lead times and stock, the admin manages people.
- **Who and where:** site staff on **phones**, often standing up, sometimes outdoors; a purchaser and an admin on a laptop.
- **Main job:** read a number or an alert at a glance, and enter data with as few taps as possible, without mistakes.
- **Feel:** calm, plain, trustworthy. A clean tool, not a marketing page. Dean's words: **no AI slop, nice colors, simple.**

## 1. Principles
1. **Simple beats clever.** If a visual choice needs explaining, remove it.
2. **One accent.** Teal means "act here" and "all good". Amber means "look at this". Red means "problem". Nothing else gets a color.
3. **Spend boldness in one place: status.** The one expressive thing in this app is how it shows state (fine, check, problem). Make that
   unmistakable and consistent. Everything else stays quiet.
4. **Phone first.** Design and check at 360 px wide, then widen. If it works with a thumb, it works with a mouse.
5. **Structure carries meaning.** Borders, dividers and badges exist because they tell the reader something. No decoration.
6. **Change tokens, not pages.** A look is changed in `:root` in `style.css`. A page that needs its own color is a sign something is wrong.

## 2. Color (proposed tokens)
Colors live **only** in `:root` in `style.css` (existing rule). Pages use `var(--name)`; no hex values anywhere else. All contrast
numbers below were measured (WCAG formula, Dec 11 2026); re-measure after any change.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f5f6f3` | `#141a1e` | page background (cool grey-green, not cream) |
| `--card` | `#ffffff` | `#1c2429` | cards, header, popups |
| `--ink` | `#1b2a2f` | `#e6ebe8` | text |
| `--mute` | `#55646c` | `#98a6ae` | secondary text, labels (5.65 / 7.02 on page bg) |
| `--line` | `#d8ddd9` | `#2d383f` | quiet dividers and card edges only |
| `--line-strong` | `#838f96` | `#66757d` | **borders of inputs, selects, buttons** (3.3 or better on cards) |
| `--a` | `#0f6b6b` | `#46b5b0` | the accent: primary buttons, links, "OK" |
| `--a-soft` | `#e3f0ee` | `#1f3a3a` | selected or hovered row, accent pill background |
| `--on-a` | `#ffffff` | `#0d1417` | text on an `--a` fill (6.30 / 7.52) |
| `--w` | `#e3a82b` | `#e0a640` | amber **fills only** (bars, badges, left edge) |
| `--w-soft` | `#fbf0d9` | `#3a2f17` | amber message or row background |
| `--w-ink` | `#7a4f00` | `#f0c36b` | amber **text** (7.13 on white; 9.54 dark) |
| `--on-w` | `#1b2a2f` | `#0d1417` | text on a `--w` fill (6.98 / 8.59) |
| `--d` | `#b3382c` | `#e8776b` | red: errors, destructive buttons, left edge (5.97 on white) |
| `--d-soft` | `#f8e3e0` | `#3d2220` | red message background |
| `--d-ink` | `#a32f24` | `#f0a198` | red text on `--d-soft` (5.71 / 7.08) |
| `--on-d` | `#ffffff` | `#0d1417` | text on a `--d` fill (5.97 / 6.45) |

Rules:
- **C1.** Body text and labels need **4.5:1** contrast; large text and UI outlines need **3:1**. No exceptions for "it's just a label".
- **C2.** Text on a colored fill uses the matching `--on-*` token. **Never hard-code `#fff`.** (Today white on the dark-mode accent is 2.47:1.)
- **C3.** Amber is a fill, never text on white. If amber text is needed, use `--w-ink`.
- **C4.** Never rely on color alone. Every state also has a **word** (and, if useful, a left edge). Red against green fails for many people and
  in sunlight.
- **C5.** One accent. No second brand color, no purple, no gradients, no tinted-glass blur. Light and dark mode are both first class: check both.
- **C6.** Charts use `--a` for data and `--w` for the one thing to notice. No rainbow palettes. Label values directly instead of using a legend.

## 3. Type
- **T1.** System font stack only (existing rule: no web fonts, nothing external can fail to load). Personality comes from size, weight and spacing.
- **T2.** Scale: **13** (small, minimum for anything read), **15** (body), **17** (section heading), **20** (stat number), **24** (page title).
  Weights **400, 600, 700** only. Nothing under 13 px except a count inside a badge.
- **T3.** **Form fields are 16 px or larger**, or iPhones zoom in when you tap one. (Today fields inherit 15 px.)
- **T4.** Numbers in tables and stat tiles use `font-variant-numeric: tabular-nums` and are right-aligned in tables, so columns scan.
- **T5.** Sentence case everywhere. **No ALL-CAPS labels**, no letter-spaced eyebrows above headings, no accenting one word of a heading.
- **T6.** Prose lines stay under about 70 characters (help text, popups). Line height 1.45 for body.

## 4. Space, shape, depth
- **S1.** Spacing steps: **4, 8, 12, 16, 24, 32**. No other values.
- **S2.** Two corner radii: **6 px** (controls, pills, small things) and **10 px** (cards, popups). Avatars are round. (Today there are 3, 6, 8, 10 and 50%.)
- **S3.** Flat by default: a 1 px `--line` border, no shadow. A shadow appears **only** on things that float (menus, popups, the message bar), one value.
- **S4.** **Cards group related content. They are not a layout default.** A table does not go inside a card inside a card. A list of unlike things is not
  a grid of identical cards.
- **S5.** Page width stays `max-width: 980px`, centered, left-aligned text. No hero banners, no full-bleed sections.

## 5. Components
- **Buttons.** One **primary** (`--a` fill, `--on-a` text) per screen at most. Others are plain outlined buttons using `--line-strong`. Destructive = `--d`.
  The label says what happens ("Save changes", "Reset password"), never "Submit" or "OK", and the same action keeps the same name through the flow.
  No arrows (`→`) on labels.
- **Tap size.** On phones every control is **44 px tall at least**, including the small edit/delete icons in table rows and the menu and profile
  buttons (today 36 px and smaller). Use `@media (pointer: coarse)` for this, not screen width.
- **Inputs.** `--line-strong` border, 16 px text, visible label above (not placeholder-only), the `:focus-visible` outline stays.
- **Status (the signature).** One pattern everywhere: a pill or row marker with a **word + color + 4 px left edge** using `--a`, `--w` or `--d`.
  Use the app's existing words. A new state needs a word first, then a color.
- **Tables.** No zebra stripes. Quiet row dividers, header in `--mute`, scroll sideways **inside** the card on phones (existing behaviour).
- **Messages.** The top bar (`msg()`) stays. Errors say what went wrong and how to fix it in plain English (existing `nice()`); no "Oops", no apologies, no
  exclamation marks. Empty screens say what to do next ("No orders yet. Add one from the Log tab.").
- **Popups.** `ask()` and `askText()` (for typed values) only. Never `alert()`, `confirm()` or `prompt()`.
- **Icons.** Simple outline icons, one stroke weight, only where a word would be too long. No emoji, no icons in colored circles, no paw prints, bones
  or cartoon dogs as decoration. A plain wordmark is enough branding.

## 6. Layout and phones
- **L1.** Build and check at **360, 390, 768 and 1200 px**, in light and dark.
- **L2.** One column on phones. The most important number or alert comes first; filters and secondary actions below.
- **L3.** Staff pages (log, scan, site) put the main action in thumb reach and need no horizontal scrolling except tables.
- **L4.** The mobile menu is controlled by `fitNav()` (D33), not a media query. Changing the header means retesting it at narrow widths.
- **L5.** Never change `sitePath()` (`site.html?s=<site_code>`). It is printed on QR labels in the field.

## 7. Motion
- **M1.** None by default. No entrance animations, no count-up numbers, no hover lift on cards, no parallax.
- **M2.** Allowed: 120 to 150 ms color or opacity changes for hover, focus, and opening or closing a menu or popup, because they answer a tap.
- **M3.** Everything respects `prefers-reduced-motion`.

## 8. Words on screen
Sentence case, plain verbs, active voice, no filler. Name things the way staff say them (order, delivery, stock), not how the database is built
(row, record, entity). No "Welcome back!", no marketing lines, no cleverness. Middle-dot strings ("A · B · C") and "WORD — fragment" labels are out.

## 9. The AI-slop list (do not add, and remove if found)
Warm cream background with a terracotta accent. Near-black background with one neon accent. Gradient fills or gradient text. Glass or blur panels.
Glow. The same soft shadow under every card. Identical rounded cards for unlike content. ALL-CAPS tracked labels. Numbered `01 / 02 / 03` markers on
things that are not a sequence. Monospace "tech" labels. Hero sections. Fade-and-slide entrances. Emoji as icons. Dog-themed clip art. Stock photos.

## 10. Technical guardrails (from CLAUDE.md, repeated because they break the site)
- Plain HTML, CSS and JS. No build step, no framework, no CSS library, no web fonts, no new CDN, no chart library (charts are hand-drawn SVG, D10).
- Escape all user and database text with `H()`. Don't rename `app.js` globals or element ids that `tests/qa.js` uses.
- Keep the WHAT / WHY / SOURCE header comments, with a phase tag, on every file and every non-obvious change.
- Repeated inline `style="..."` (found on every page and in generated markup) should move into classes in `style.css` as pages are touched.

## 11. How a design change is made
1. Triage first (`/design`, same as `/feature`): which rule is being changed, which pages are affected, one branch, one PR. Branch name: `feature/design-<thing>`.
2. **Order of work, one PR each:** (1) tokens in `:root` and the dark-mode fixes; (2) controls: 16 px inputs, `--line-strong`, 44 px taps;
   (3) status pills, alerts and messages; (4) tables and stat tiles; (5) header, menu and profile; (6) page by page, phone pages first.
3. Every PR shows **before and after screenshots** at 360 and 1200 px, light and dark, and a note of which rules it touches.
4. Contrast re-measured for any color that changed. `cd tests && npm test` ends `N / N passed`. Update `CODE_MAP.md`; add a README decision row if a rule changes.
5. Dean merges. A visual change goes live within minutes of merging, so look at it locally first (`npx serve .`, phone width included).

## 12. Known problems today (measured from `style.css` and the Account page, Dec 11 2026; not every page has been viewed)
| # | Problem | Rule |
|---|---|---|
| 1 | Dark mode: white text on the accent is 2.47:1 (primary buttons, avatars); white on red 2.88; white on amber 2.17 | C1, C2 |
| 2 | Amber used as **text** on white (2.95:1): password strength hint, scan hints, People and Stock-low pages | C3 |
| 3 | Input and button borders are `--line`, about 1.3 to 1.4:1 against the page, so fields blend in | C1, section 5 |
| 4 | Form fields inherit 15 px, so iPhones zoom on tap | T3 |
| 5 | Row action buttons (edit, delete) have no minimum height; menu and profile buttons are 36 px; other buttons 38 px | tap size |
| 6 | Six places use 12 px text for things people read | T2 |
| 7 | Five different corner radii (3, 6, 8, 10, round) | S2 |
| 8 | Three different shadow values on floating layers | S3 |
| 9 | Inline `style=` attributes on every page and in generated markup | section 10 |
| 10 | Some states may be shown by color alone (for example the highlighted bar in the weekly chart) | C4 |
