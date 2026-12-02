# Corpus Query Tool

Explore a research corpus of claims, as a human or through an AI agent.

Each corpus is built into a release. A release can be queried:

- by an AI agent, through MCP tools (Mode A or Mode B);
- by a human, in a web GUI that shows each query and its result on a map.

Every agent result comes with a link to the same result in the GUI, so humans
can check what the agent saw.

## Inputs

A corpus snapshot bundle (https://github.com/echo-observatory/obs-corpus-snapshot),
as a zip or a folder, with the `claim_map` resource that `docs-to-map` adds.
The builder only reads `datapackage.json` and three tables: inferred claims,
inferred actors and the claim map.

## Outputs

- A release: a static folder with the GUI, the engine and the data. It works
  wherever it is hosted.
- Mode A binaries, one per OS, that embed a release and run it as an MCP
  server.
- A Mode B binary, that downloads a release from some public URL and runs it as
  an MCP server.

## Packages

- `packages/engine-api`: the stable API between engines and the programs that
  run them. It decides whether a Mode B server can run a given release, even
  one built years apart. It strictly follows semver.
- `packages/engine`: answers queries. Pure logic, no IO. Shared by all other
  packages.
- `packages/gui`: the web GUI. Shows one query and its result.
- `packages/server`: the MCP server and local web server, for Mode A and
  Mode B.
- `packages/builder`: builds a release (and Mode A binaries) from a corpus
  snapshot.

## Stack

- TypeScript everywhere.
- Monorepo with npm workspaces and Lerna.
- Libraries are built with preconstruct. The GUI is built with Vite.
- Mode A and Mode B binaries are built with Node SEA.
- Tests run with Vitest. They live in a `__tests__` folder next to the code
  they test, as `*.spec.ts` files. Test helpers go in the same folder.

## Local use

```sh
npm install    # also runs "preconstruct dev", to link packages to their sources
npm start      # runs the GUI in dev mode
npm run build  # builds libraries and the GUI
npm test       # runs tests
npm run lint   # lints the code
```

To build a release from a corpus snapshot (zip or folder):

```sh
npm run build-release -- <snapshot> <release folder>
```

It refuses a release folder that is not empty. Add `--force` to replace it.

For now, it only writes the release data (`data/`).
