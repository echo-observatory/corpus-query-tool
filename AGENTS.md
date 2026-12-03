# AGENTS.md

## About this repo

A query tool for corpora of claims, for humans (a web GUI that shows results on the claim map) and AI agents (MCP tools).
It takes a snapshot bundle with the `claim_map` resource that `docs-to-map` adds, and builds releases from it.

## Pipeline context

The `pipeline` repo's README (https://github.com/echo-observatory/pipeline) is the single source for how the components fit together.
Read it before any work that touches another component or a shared interface.
Do not copy its content into this repo.

## Conventions

- Work starts from an issue or a simple and straightforward task. For now, commits go directly to `main`.
- Commit messages are `[scope] Third-person verb + description` (50 characters at most), with an optional body and a `Details:` list. Scopes: `engine-api`, `map-graph`, `engine`, `gui`, `server`, `builder`, `all`. No agent attribution (no `Co-Authored-By`, no "Generated with ..." lines) in commits or PRs.
- Never commit secrets, `.env` files or raw corpus data. The only exception is `examples/wikinews-tech-500/`, that contains public data.
- Repo names are lowercase-kebab.
- Before every commit and before opening a PR, read and follow `COMMIT_CHECKLIST.md`.

## Documentation

`README.md` is the documentation for this repo: purpose, inputs, outputs, and how to set up, run and test.
Read it before working here, and keep it up to date as part of every change that affects it.
Do not repeat that content in this file.
