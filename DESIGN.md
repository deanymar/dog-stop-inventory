# DESIGN.md: how The Dog Stop Order Tracker should look

**Read this before changing anything visual.** `CLAUDE.md` points here, and `/design` starts from here.

**Version 2.0 (Dec 25 2026).** Based on *The DOG System UI Style Guide v1.0* (The Dog Stop, Dec 24 2026), which matches the look of the
manager's Operations Hub apps. The previous rules are kept in `DESIGN-v1-backup.md` for revert.

**Status: APPLIED to all 11 pages** (PRs #78 to #90, one PR per page, each page scoped under `<body class="ds">` with its own style block).
`style.css` is still the v1 file and is not used for the v2 colours yet. Light mode only. Section 8 decisions are provisional until Dean signs
them off. The palette was reviewed by Dean on Dec 25 2026 and he said he likes it so far.

## 0. Scope
- **Applies to:** the look of every page (colors, type, spacing, components, layout).
- **Does not change:** features, data, labels that staff rely on, roles, business rules, `sitePath()`, or the `app.js` globals.
- **Brand:** The Dog Stop, The Colony, TX. Wordmark only. No logos, no emoji, no dog clip art.

## 1. Principles
1. **Warm, dependable, organized.** Red masthead, warm off-white canvas, white panels, restrained gold. Not childish, corporate or trendy.
2. **Most of the screen stays neutral.** About 80% neutral, 15% red, 5% gold. Do not paint every card red.
3. **Action and status must read at a glance.** Primary actions are solid red. Status always has a word.
4. **Phone first.** Check 360, 390, 768 and 1200 px wide.
5. **Change tokens, not pages.** Colors and sizes live in one place. Pages use the tokens.

## 2. Color tokens (ESTABLISHED, from the guide)
Use only the tokens below. No hard-coded hex values in pages. No `#fff` in pages; use the surface token.

| Token | Hex | Use |
|---|---|---|
| `--red` | `#AF192B` | masthead, primary button, active nav, station top rule |
| `--red-dark` | `#8C1121` | primary button hover or pressed |
| `--gold` | `#DCB768` | 5px masthead underline, premium/VIP accent only |
| `--ink` | `#252328` | main text, names, headings, data |
| `--muted` | `#686368` | supporting text |
| `--line` | `#E5E0DC` | dividers and borders |
| `--background` | `#F6F5F3` | page canvas |
| `--surface` | `#FFFFFF` | cards, forms, panels |
| `--header-subtext` | `#FFE9EA` | secondary text on the red masthead |
| `--red-tint` | `#FBE8EA` | icon tile background, secondary-button hover |
| `--vip-accent` | `#B78B3D` | VIP card top border |
| `--vip-tint` | `#F6EAD4` | VIP icon background |
| `--vip-text` | `#7E5311` | VIP icon and small text |
| `--vip-action` | `#855907` | VIP action button (white text) |
| `--disabled-surface` | `#FDFCFB` | unavailable card |
| `--disabled-fill` | `#EEEBE7` | disabled button background |
| `--disabled-text` | `#625C56` | disabled button text |
| `--credit` | `#625950` | footer credit |
| `--focus` | `#1664C0` | keyboard focus ring only |

**Naming note (Dec 25 2026):** the pages use short names for the same colours (`--bg` for `--background`, `--card` for `--surface`,
`--mute` for `--muted`). Both work. Renaming to the long names is a later tidy-up, not a blocker.

**Semantic status colors (RECOMMENDED in the guide):** each one is a text color on a light background. Always pair with a word.

| Role | Text | Background |
|---|---|---|
| Success / complete | `#166534` | `#DCFCE7` |
| Pending / caution | `#854D0E` | `#FEF3C7` |
| Error / urgent | `#991B1B` | `#FEE2E2` |
| Info / scheduled | `#1E40AF` | `#DBEAFE` |
| Inactive / neutral | `#57534E` | `#E7E5E4` |

**Match-strength colours (receipt scanner only, exception):** Weak, Possible, Likely and Strong on the suggestion boxes keep their old
values (`#b3382c`, `#d9b20f`, `#5f9e3a`, `#1f6b34`). They carry meaning and need Dean's decision before they change.

Rules:
- **C1.** Text meets **4.5:1** contrast; large text and essential UI outlines meet **3:1** (WCAG 2.2 AA).
- **C2.** Gold `#DCB768` is never small text on white or the text on a white button. Use `--vip-text` or dark brown for gold-on-light text.
- **C3.** Blue is for focus and info only, never brand.
- **C4.** Status is never color alone: word + color (and icon where useful).
- **C5.** Success, warning and error stay separate from brand red and VIP gold. A VIP badge is not a completion status.
- **C6.** No gradients, no glass or blur, no dark-mode default, no new colors beyond the tables above.

## 3. Typography (ESTABLISHED)
- **Font:** `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif`. No web fonts, nothing imported for decoration.
- **Base:** 16 px (1rem). Use `rem` so browser zoom and text settings work.
- **Wordmark:** 1rem, weight 800, uppercase, letter-spacing .06em (brand line only).
- **Location:** .9rem, weight 400.
- **Page title (H1):** `clamp(2rem, 5vw, 3rem)`, weight 700, letter-spacing -.045em, line-height 1.1.
- **Section title (H2):** 1.25rem, weight 700, letter-spacing -.025em.
- **Station/card title (H3):** `clamp(1.4rem, 3vw, 1.85rem)`, weight 700, letter-spacing -.035em, line-height 1.15.
- **Body:** 1rem, weight 400, line-height 1.5.
- **Button:** .96rem, weight 700.
- **Footer / metadata:** .83rem, weight 400. Credit: .83rem, weight 650.
- **Operational additions (RECOMMENDED):** card/table label 14–16px, 600. Form input 16px minimum. Status badge 13–14px, 600. Large KPI 28–40px, 700–800, tabular numerals.
- **T1.** Form inputs are **16 px minimum** (stops iPhone zoom).
- **T2.** No all-caps paragraphs. The uppercase wordmark is the only all-caps text.
- **T3.** Numbers in tables and KPIs use tabular numerals.

## 4. Layout and spacing (ESTABLISHED)
- **Masthead:** full width, `--red`, white text, 5px `--gold` bottom border. Compact on the staff pages (14px padding) to save phone space.
- **Inner wrapper:** max-width **1080px**, centered, 24px side padding on desktop, 16px at 620px and below.
- **Main:** flex 1, 24px top, 40px bottom (16px / 30px at 620px and below).
- **Station/card grid:** 2 equal columns, 18px gap (14px at 620px and below). One column at 620px and below.
- **Footer:** aligned with wrapper, 1px `--line` top border, 18px top padding, 24px bottom plus safe-area inset, flex wrap, space-between, 8px / 16px gap.
- **Spacing scale (RECOMMENDED):** 4, 8, 12, 16, 20, 24, 28, 32, 40, 48.
- **Wide workspace (RECOMMENDED):** dense management tables and maps may use up to 1440px (`.wrap--wide`). Do not squeeze tables into 1080px if it hurts legibility.
- **Breakpoints:** ≤620px one column; 621–1023px two columns where content fits; ≥1024px multi-column where useful.
- **L1.** No horizontal page overflow. Wide tables scroll inside their own container.
- **L2.** Respect `env(safe-area-inset-*)`. No hover-only controls.
- **L3.** Avoid a permanent sidebar on phones and small tablets. Use a compact menu.

## 5. Components
**Masthead and navigation**
- Same red band, gold rule, white brand and title for every page. Station pages use their own name instead of "Operations Hub".
- Staff pages: a clear "Return to Operations Hub" (or "Home") link.
- Set a descriptive `<title>` and a real `<h1>` on each page.
- The header menu is still controlled by `fitNav()` (D33), not a media query. Menu and profile buttons are 44px tap targets.

**Buttons**
- **Primary:** `--red` fill, white text, weight 700, min-height **48px**, radius **9px**, padding 12px 19px. Hover `--red-dark`. VIP primary uses `--vip-action`.
- **Secondary:** white fill, 1px `--line-strong` border, `--red-dark` text. Hover `--red-tint`.
- **Tertiary:** text button, neutral or red label.
- **Danger:** explicit label, red or dark red, confirmation before irreversible actions. Keep it apart from the primary action.
- **Disabled:** `--disabled-fill` background, `--disabled-text` text, `disabled` attribute, no hover or press effect. Say why where it helps.
- **Loading:** spinner plus action-specific text, block repeat submits, keep the button width.
- One primary action per task area.
- Every button has an accessible name. No icon-only destructive buttons without a label or title.
- **Tap size:** staff controls at least **48×48 CSS px** (guide house standard). Row icon buttons (edit, delete) are 44px. Kiosk primary actions 56–64px high.

**Forms and search**
- Labels above fields, always visible (not placeholder-only). Label 14–16px, 600.
- Inputs: 48px min height, 16px text, 12px horizontal padding, 1px warm neutral border, 9px radius, white background.
- Focus: `--focus` outline, 3px, 4px offset.
- Required fields have a clear indicator, not only red text. Errors sit next to the field and the entered value is kept.
- Select or radio for defined choices; checkboxes for independent multi-select.
- Search is prominent for records, with clear filters and an empty-result message.

**Cards and panels**
- White surface, 1px `--line` border, 16px radius for station cards, 12px for regular panels, padding 24px (16–20px on phones).
- Station card: 5px top `--red` rule (VIP: `--vip-accent`), min-height 265px (215px on phones), vertical flex, action at the bottom.
- Icon tile: 60×60px (52px on phones), 15px corners, `--red-tint` fill, `--red` icon, 30px. VIP uses `--vip-tint` and `--vip-text`. Station cards only.
- Base shadow `0 4px 14px #2823280A`. Hover lift `translateY(-2px)` with `0 8px 23px #28232818`, only on hover-capable devices. Press `scale(.985)`.
- Unavailable card: `--disabled-surface` background, show the real availability.

**Tables and queues**
- White panel, thin warm dividers, 14–16px text, row min-height 52–60px, 10–14px vertical and 12–16px cell padding.
- Header: dark ink on warm neutral background, sticky when useful. Avoid heavy grids and zebra stripes unless they help reading.
- Selected or attention rows get a tinted background **and** a text label.
- Dog name and key service on the first line; metadata below on phones.
- Actions go at the end of the row, consistently.
- Counts come from real records. No decorative KPIs.

**Status badges**
- Small inline tag, 13–14px, weight 600, padding 4–6px vertical and 8–10px horizontal, radius 6–8px.
- Use the semantic palette. Examples: Scheduled (info), In progress (pending), Complete (success), Needs review (pending), Overdue (error), Unavailable (neutral).
- Same meaning, same color, everywhere. Label the service when a dog has several.

**Dialogs, alerts, empty and loading states**
- Dialog: white card, 16px radius, 24px padding, meaningful heading, clear primary and secondary action. Focus moves in, Escape closes when safe, focus returns to the opener. Full screen on phones for long forms.
- Inline alert: light semantic background, dark text, icon and message.
- Errors do not auto-close.
- Empty state: say what is missing and what to do next. No illustrations.
- Loading: skeleton or small spinner. Do not shift major controls.
- Never fabricate counts or success.
- Unsaved changes: prompt before leaving when it matters.
- **Still required by our code:** use `msg()` for messages and `ask()` for confirmations. Never `alert()`, `confirm()` or `prompt()`.

**Icons and photos**
- One consistent stroke icon set, 20–24px inline, 28–32px in station tiles. Always pair with a text label for important destinations.
- Photos only where they help the task (dog or property photos). Never decorative backgrounds. No fake client photos in mockups.

**Footer**
- Left: "Internal operations · The Dog Stop – The Colony". Right: "A DOG System ©" in `--credit`, weight 650.
- Wraps or stacks on narrow screens.
- Customer-facing pages omit "Internal operations".
- **Not used on any page yet.** Dean to confirm (section 8, item 8).

## 6. Motion and accessibility
- Reduced motion: no transform animation. `prefers-reduced-motion` turns transitions off.
- Hover and focus must not be the only way to reach a control.
- Keyboard order follows reading order. Labels on all inputs. `aria-live` only where it helps (async results).
- Test 200% zoom, long names, orientation changes and safe-area insets.

## 7. Technical guardrails (still required)
- Plain HTML, CSS and JS. No build step, no framework, no CSS library, no web fonts, no new CDN, no chart library (charts are hand-drawn SVG, D10).
- Escape all user and database text with `H()`. Errors go through `nice()` in plain English.
- Do not rename `app.js` globals (`sb, S, $, H, Q, W, D, ask, msg, bindDel, refresh, nice, money, today, role`) or element ids used by `tests/qa.js`.
- `sitePath()` (`site.html?s=<site_code>`) is printed on QR labels. Never change it.
- Keep the WHAT / WHY / SOURCE header with a phase tag on every file and non-obvious change. Each v2 page header has a `[DESIGN v2, Dec 25 2026]` line.
- Move repeated inline `style="..."` into classes as each page is touched.
- Viewport meta: `width=device-width, initial-scale=1`.

## 8. Items that conflict with the old rules (need Dean's decision)
| # | Old rule (v1) | Guide (v2) | Used now | Status |
|---|---|---|---|---|
| 1 | Touch targets 44px | 48px house standard | 48px on buttons; 44px on icon and header buttons | Provisional |
| 2 | Light and dark mode both first class | `color-scheme: light`, no dark-mode default | Light only | Provisional. Dark mode is a separate decision later |
| 3 | Accent is teal (`#0f6b6b`) | Brand red `#AF192B` | Red | Provisional |
| 4 | Amber for "look at this" | Gold for premium, pending/caution `#854D0E` | Pending uses `#854D0E` on `#FEF3C7` | Provisional |
| 5 | No all-caps labels | Uppercase wordmark only | Wordmark only | Provisional |
| 6 | No emoji icons, no icon tiles | Icon tiles in `--red-tint` | Station cards only | Provisional |
| 7 | Max width 980px | Max width 1080px (1440px for wide tables) | 1080px. 1440px not used yet | Provisional |
| 8 | Footer credit not used | "A DOG System ©" on internal pages | Not used | Open |
| 9 | Teal status colours (`--w`, `--d`) | Semantic status palette above | Pages use the amber and red values from the guide | Provisional |
| 10 | Match-strength colours (receipt boxes) | Not in the guide | Old values kept | Open |

## 9. How a change is made
1. Triage first (`/design`). Name the single page or token set being changed. One branch and one PR per page: `feature/design-<page>`.
2. Every PR: before and after screenshots at 360, 768 and 1200 px. Note which guide sections it touches.
3. Contrast checked for every text and background pair the PR uses.
4. `cd tests && npm test` ends `N / N passed`. Update `CODE_MAP.md` and the README decision row if a rule changes.
5. Dean approves and merges. A visual change goes live within minutes of merging, so look locally first (`npx serve .`, phone width included).
6. Keep the page's QA sheet updated (`tests/QA_SHEET_<PAGE>.md`).

## 10. Final acceptance (per page)
- [ ] Features, data, roles and business rules unchanged.
- [ ] Colors come only from the token table above. No hard-coded hex or `#fff` in pages (the page style blocks are a known deviation until the palette is approved and moved into `style.css`).
- [ ] Masthead: red background, 5px gold underline.
- [ ] Status shows a word and color, and meanings match across pages.
- [ ] Inputs 16px, buttons 48px, focus outline visible.
- [ ] No horizontal page overflow; tables scroll inside their container.
- [ ] Checked at 360, 390, 768 and 1200 px, and on a phone in light mode.
- [ ] Footer and return-to-hub link present where they belong.
- [ ] Tests pass. Dean has approved the page.

## 11. Known gaps (Dec 25 2026)
- `style.css` still holds the v1 teal look. The v2 look lives in each page's style block. Moving the tokens into `style.css` is a later PR, after the palette is approved.
- Dark mode is not defined for v2.
- Footer credit is not used on any page.
- The match-strength colours on the receipt scanner keep their old values.
