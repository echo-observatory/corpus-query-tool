# Commit checklist

## Before every commit

Check each item. If one fails, fix it or say so before committing.

- [ ] The commit is atomic: one logical change, no unrelated edits or formatting churn.
- [ ] The message follows `[scope] Third-person verb + description`, with no agent attribution.
- [ ] Nothing staged looks like a secret, a `.env` file or raw data.
- [ ] `README.md` is still accurate (purpose, inputs, outputs, setup and commands) and updated in the same commit if the change affects it.
- [ ] If `packages/engine-api` changed, its next version follows semver: minor for additions, major for anything else.
- [ ] If the repo's role, inputs or outputs changed, its line in the `pipeline` README is updated (a separate PR in that repo).
- [ ] The code runs, or the existing tests pass.

## Before opening a PR

- [ ] The PR description references the issue (`Closes #<number>`).

## Before merging a PR

- [ ] The diff has been skimmed by the human who is committing. They are responsible for it.
