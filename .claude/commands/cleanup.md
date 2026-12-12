---
description: After a PR is merged - update main and delete the finished local branch
---
1. Run `git status`. If there are uncommitted changes, stop and tell Dean; don't discard anything.
2. Note the current branch name. Check on GitHub that its PR is merged (`gh api repos/deanymar/dog-stop-inventory/pulls?head=deanymar:<branch>&state=all --jq '.[0].merged_at'`). If it isn't merged, stop and say so.
3. `git switch main && git pull && git fetch --prune`.
4. Delete the local branch with `git branch -D <branch>` (squash merges aren't detected by `-d`; step 2 already confirmed it's merged).
5. List any other local branches whose PRs are merged or closed and offer to delete them. Report the result in one line.
