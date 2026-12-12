---
description: Triage and plan a visual change against DESIGN.md before touching code (usage - /design <what to change>)
---
A visual change was requested: $ARGUMENTS

1. Read `DESIGN.md` fully, then `CONTRIBUTING.md` sections 1-3 and `CODE_MAP.md` for the files involved. Read the current `style.css` `:root`.
2. Triage and show Dean **before coding** (recommend one option):
   - Which `DESIGN.md` rules (by id, e.g. C2, T3, S2) this change touches, and whether it changes a rule (then a README decision row is needed).
   - Which pages and files, which step of "How a design change is made" (section 11), and the branch name `feature/design-<thing>`.
   - Website only, so it ships on merge. Say what he should look at on a phone before merging.
3. If the palette or look is not yet approved by Dean (see Status at the top of `DESIGN.md`), stop at a mockup or plan. Do not edit `style.css` colors.
4. When approved: change tokens in `:root` first; never add hex values elsewhere; keep house comment headers; no new CDN, font or library.
5. Verify: `cd tests && npm test` ends `N / N passed`; re-measure contrast for any changed color (WCAG formula); serve locally and check
   360, 390, 768 and 1200 px in light and dark; confirm `fitNav()` still works if the header changed.
6. Update `CODE_MAP.md`, `DESIGN.md` (status and known problems list) and README section 8 if a decision was made. Show before and after screenshots in the PR.
7. Do not push to `main`. Dean merges.
