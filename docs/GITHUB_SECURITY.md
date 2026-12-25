# GitHub security: Dog Kennel Assignment

Repo: `deanymar/dog-kennel-assignment` (private). Settings live in GitHub, not in git, so this file records what to check and what Dean has confirmed.
Status key: [ ] not confirmed, [x] confirmed by Dean (add date).

## Repo settings to confirm (Settings in GitHub)
- [ ] **Repository is private.** Confirmed at creation (Dec 25 2026).
- [ ] **Branch protection on `main`:** require a pull request before merging; no direct pushes; require the QA check once one exists.
- [ ] **Block force pushes and deletion of `main`.**
- [ ] **Secret scanning** on.
- [ ] **Push protection** on (stops secrets being pushed).
- [ ] **Dependabot alerts** on (no auto-update PRs unless you want them).
- [ ] **Two-factor authentication** on the GitHub account that owns the repo.
- [ ] **Collaborators:** list only people who should have write access. Currently: Dean only.
- [ ] **Deploy:** GitHub Pages set to deploy from `main`, root folder.

## Repo contents that count as security
- `config.js` holds only the project URL and the publishable key. Secret keys (`sb_secret_...`) and service tokens never go in the repo.
- Database access rules live in Supabase row-level security, not in the browser. See `supabase/SECURITY_REVIEW.md`.
- `supabase/` holds structure only: no real rows, no staff names or usernames.

## Notes
- The order tracker repo (`deanymar/dog-stop-inventory`) has its own `supabase/SECURITY_REVIEW.md` and its own GitHub settings. Check them separately.
- If a secret is ever pushed by mistake: rotate it in Supabase first, then remove it from git history. Do not rely on deleting the commit alone.
