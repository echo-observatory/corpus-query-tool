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
- MCP bundles (`.mcpb`) of Mode A and Mode B: extensions that Claude Desktop
  installs in one click. They run on the Node of the AI app, on every OS.

## Use

The demo, built from the example corpus, is at
https://echo-observatory.github.io/corpus-query-tool/. Its "How to use with an
AI agent" help shows how to add the corpus to an AI app, such as Claude
Desktop, LM Studio or Jan.

The latest release
(https://github.com/echo-observatory/corpus-query-tool/releases/latest) has
the MCP server (Mode B): as a Claude Desktop extension, and as binaries for
Linux, macOS and Windows. It runs any corpus published under
`https://echo-observatory.github.io/`, from the URL of its GUI. The `preview`
pre-release has Mode A, with the demo corpus inside, in the same forms.

To publish a corpus for these binaries, build its release (see below), and
host the release folder with GitHub Pages, under
`https://echo-observatory.github.io/`.

## Packages

- `packages/engine-api`: the stable API between engines and the programs that
  run them. It decides whether a Mode B server can run a given release, even
  one built years apart. It strictly follows semver.
- `packages/map-graph`: sums up a 2D point cloud, such as the claim map, as a
  graph of zones, so that agents and humans can read the same map. Pure
  logic, no IO.
- `packages/engine`: answers queries. Pure logic, no IO. Embedded in the GUI
  and the servers, and bundled into each release as `engine.js`.
- `packages/gui`: the web GUI. Shows one query and its result.
- `packages/server`: the MCP server and local web server, for Mode A and
  Mode B.
- `packages/builder`: builds a release from a corpus snapshot, and the Mode A
  and Mode B binaries.

## Stack

- TypeScript everywhere.
- Monorepo with npm workspaces and Lerna.
- Libraries are built with preconstruct. The GUI is built with Vite.
- The GUI uses React, sigma.js, Bootstrap (with SASS) and react-icons.
- Mode A and Mode B binaries are built with Node SEA.
- Tests run with Vitest. They live in a `__tests__` folder next to the code
  they test, as `*.spec.ts` files. Test helpers go in the same folder.

## Local use

```sh
npm install           # also runs "preconstruct dev", to link packages to their
                      # sources, and builds engine.js, the GUI and the
                      # example corpus
npm run dev           # runs the MCP server and the GUI in dev mode (see below)
npm run build-engine  # builds engine.js, the engine that releases ship
npm run build-gui     # builds the GUI that releases ship
npm run build-server  # builds the main scripts of the Mode A and Mode B binaries
npm run build-example # builds the example corpus again, into .dev/release
npm run inspect       # opens MCP Inspector on the dev MCP server
npm start             # runs the GUI in dev mode
npm run build         # builds libraries, engine.js, the GUI and the server
npm test              # runs tests
npm run lint          # lints the code
```

To build a release from a corpus snapshot (zip or folder):

```sh
npm run build-release -- <snapshot> <release folder>
```

It refuses a release folder that is not empty. Add `--force` to replace it.
The corpus version comes from the `version` of `datapackage.json`. If the
snapshot has none, give one with `--corpus-version <version>`.
It ships the engine and the GUI built by `npm run build-engine` and
`npm run build-gui`. A release folder is a static website: any web server
can serve its GUI. It holds the GUI files, `engine.js`, the data (`data/`)
and the manifest (`manifest.json`).

To build the Mode A binary of a release, for the OS this runs on:

```sh
npm run build-server
npm run build-mode-a -- <release folder> <binary>
```

The binary is a copy of the Node that runs this command, with the release
embedded (on Windows, its name ends with `.exe`). It takes the same
`--public-url` option as `mode-a`. At its first start, it writes its release
into the cache folder of the OS (such as `~/.cache/corpus-query-tool` on
Linux), and loads its `engine.js` from there.

With an output that ends with `.mcpb`, it builds the MCP bundle of the
release instead, for every OS. The bundle holds the main script and the
release folder. The AI app runs the script with its own Node (22.12 or later),
which loads the `engine.js` of the release folder.

To build the Mode B binary, for the OS this runs on:

```sh
npm run build-server
npm run build-mode-b -- [--allowed-site <url>]... <binary>
```

With an output that ends with `.mcpb`, it builds the MCP bundle instead, for
every OS: the main script, and the allowed sites if any. The AI app asks the
user for the public URL, and runs the script with its own Node (22.12 or
later).

It runs as `<binary> <public URL> [--reset]`. At its first start with a URL,
it downloads the release published there into the cache, checks each file
against the manifest, and pins the release to the URL. Later starts use the
pinned release, with no network: a corpus does not change under an agent
without notice. `--reset` downloads the release that the URL serves now, and
pins it instead. Results get public links only while the URL still serves the
pinned release. A release that needs a newer engine API is refused, with a
message to update the binary.

In an AI app, which cannot pass `--reset`, the `update_corpus` tool does the
same. The new release is used at the next start. When the URL serves another
release at start, the instructions of the server ask the agent to offer it.

Mode B runs the `engine.js` that it downloads. So a binary only downloads
from its allowed sites: URL prefixes, given with `--allowed-site` at build. A
binary built without any allows every site: build one for your own corpora,
or for local tests. The Mode B binaries published by this repo only allow
`https://echo-observatory.github.io/`.

## Development

### Example corpus

`examples/wikinews-tech-500/` is a corpus snapshot of 500 Wikinews
technology articles. Its data is public. It only holds the files the builder
reads, so its `datapackage.json` lists resources that are not there.

### Dev mode

`npm install` builds the example corpus into `.dev/release`. After a change
to the builder, to `map-graph` or to the example corpus, build it again with
`npm run build-example`, then restart `npm run dev`.

`npm run dev` runs two processes:

- `server` serves `.dev/release` over MCP, at
  `http://127.0.0.1:7300/mcp`. It restarts when the server, engine or
  `engine-api` sources change. Its results have links to the GUI below.
- `gui` runs the GUI with Vite, at `http://localhost:5173/` (the port must be
  free), and updates the page when the GUI sources change. It serves
  `.dev/release` as the release the GUI reads. Add a query to the URL hash,
  such as `#?tool=search_claims`.

In dev mode, MCP runs over HTTP, so the server runs on its own and any MCP
client can reach it with one URL. Mode A and Mode B use STDIO instead: the
AI app starts them. Tools give the same results in both.

### Connecting an MCP client

Run `npm run dev` first, then use one of:

- MCP Inspector, to call tools by hand, without an LLM: `npm run inspect`.
- Claude Code: `claude mcp add --transport http corpus-dev http://127.0.0.1:7300/mcp`.
- Jan: Settings > MCP Servers > "+ Add MCP Server", with the `HTTP`
  transport and the URL above. The model needs tool calling enabled.
- LM Studio: add `"corpus-dev": { "url": "http://127.0.0.1:7300/mcp" }` to
  the `mcpServers` of `~/.lmstudio/mcp.json`.

Claude Desktop only runs STDIO servers. To use it with the sources, run a
release with the `mode-a` CLI: set the command to `node`, with the absolute
paths of `packages/server/bin/mode-a.js` and of a release folder (such as
`.dev/release`) as arguments. `mode-a` also serves the GUI of the release on
`127.0.0.1`, on a free port, under `/<release hash>/`, and results link to it.
It writes the URL of the GUI to stderr. With `--public-url <url>`, where the
same release is published, results also get public links. At start, `mode-a`
checks the release hash in the manifest at this URL: if it differs, or if the
URL cannot be reached, results only get local links, and the reason goes to
stderr.

### Publishing

Packages are versioned with lerna, in independent mode: run `npx lerna
version`, then push, with its tags (`git push --follow-tags`). Later commits,
such as a changelog, can go in the same push or a later one.

Two workflows run on each push to `main`, but only build what a new version
brings:

- `Demo` (`.github/workflows/demo.yml`): when any package version changed
  since the last publication, it publishes the demo, built on the pushed
  commit. It builds the example release once, with the GUI of the demo
  (`VITE_DEMO=true`: it says that it is a demo, and links to the Mode A
  binaries of its corpus), and publishes it on GitHub Pages. It then builds
  the Mode A binaries that embed this release
  (`wikinews-tech-500-mcp-<os>-<arch>.<ext>`, named after the corpus id) and
  its MCP bundle (`wikinews-tech-500-mcp.mcpb`), in the `preview` pre-release, which each run replaces. Running it by hand
  publishes the demo again.
- `MCP server` (`.github/workflows/mcp-server.yml`): when the version of
  `@corpus-query-tool/server` has no release yet, it builds the Mode B
  binaries (`corpus-query-tool-mcp-<os>-<arch>.<ext>`) and its MCP bundle
  (`corpus-query-tool-mcp.mcpb`) on the tag of this version, and publishes them in a release of this tag, as the latest release.
  Their file names have no version, so that
  `https://github.com/echo-observatory/corpus-query-tool/releases/latest/download/<file>`
  always gives the latest ones.

Binaries are built for Linux x64, macOS arm64 and Windows x64, each on its own
runner (`.github/actions/build-binary`). They are archived as `.zip` on
Windows, and as `.tar.gz` elsewhere, which keeps them executable. The macOS
binaries only have an ad-hoc signature, and the Windows ones none. MCP
bundles are built once, on Linux: they hold no binary.

GitHub Pages must be set to deploy from GitHub Actions, in the settings of the
repository.
