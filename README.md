<img src="packages/gui/src/favicon.svg" alt="" width="96">

# Corpus Query Tool

Corpus Query Tool lets AI agents analyze corpora of claims, and lets humans
check what the agents found. A claim is a statement made by an actor, such as
a person or an organization, at some point in time. The corpora come from the
ECHO pipeline, which extracts claims from collections of documents and places
them on a semantic map.

The tool is made for back-and-forth work. The agent queries the corpus
through MCP tools, and each of its results links to the same query in a web
GUI, which shows it as lists and on the map. The human checks the answer
there, explores further, and hands any query back to the agent.

It targets researchers and students, often with no technical skills: it
plugs into the AI app they already use (Claude Desktop, LM Studio, Jan...),
without code. It is made by [OuestWare](https://www.ouestware.com/en/) for
[ECHO Lab](https://echolab-dtu.github.io/).

## Inputs

The tool reads a
[corpus snapshot](https://github.com/echo-observatory/obs-corpus-snapshot) of
specification 2.x, as a zip or a folder, once `docs-to-map` has added its
`claim_map` resource. From it, the builder only reads `datapackage.json` and
three tables: the inferred claims, the inferred actors, and the claim map. It
assumes the snapshot is valid: its producer runs the reference validator.

A release is public, so it only carries what the snapshot labels `public`
(specification, section 4.6; an unlabelled field counts as restricted):

- The builder refuses a snapshot if any field it needs is not public: the
  claims' `id`, `actor_id` and `text`, the actors' `id` and
  `canonical_name`, and the fields of `claim_map`.
- Any other field that is not public is left out, and the builder says so.
  So are the corpus attributes that are not public.

Fields and corpus attributes there to retrace the method, whose `purpose`
is `method` (section 4.7), are left out too: they are noise to an analyst.
`--all-fields` keeps them. The ids that join the tables are always kept.

The builder also refuses:

- a 1.x snapshot: make it again with `obs-corpus-assembler`, then
  `docs-to-map`;
- a field it keeps whose name clashes with a param of the tools, or with
  another field's (see Outputs), and a field with categories whose values
  include `none`;
- a stale map: the last revision that wrote `claim_map` was computed from
  something that a later revision changed (section 4.5). Run `docs-to-map`
  again;
- claims that are not on the map.

## Outputs

Each corpus is built into a **release**: a static folder with the GUI, the
engine (`engine.js`), the data, and a manifest. Any web host can serve it, as
the public GUI of the corpus.

A release keeps the snapshot's descriptions, which the tool
`corpus_description` gives agents: what the corpus is, how its statements,
claims and map were made, its public corpus attributes (such as its topic
anchor), and what each field of the results means.

The tools use the fields a release keeps beyond the claims' id, actor, text
and dates and the actors' id and name, whatever their names, by their type
and constraints in the snapshot:

- A **category**, a `string` with an `enum` or a `boolean`, is a filter of
  all tools, named after its field (`actor_` before the name for actors,
  such as `actor_kind`), where `none` selects claims without a value.
  `claims_time_series` groups by it.
- Any other **string** is searched by its name, as in `context:tax`. A term
  without a field still only searches claims' texts and actors' names.
- **Other types** are only returned.

Claims and actors in results carry these fields, and `claims_list` picks
them with `fields`. The GUI has a filter per category, and shows a claim's
fields in lists. The map labels a claim with its `text_short` when it has
one. With `--all-fields`, method fields are used in the same way.

Agents reach a release through one of two MCP servers:

- **Mode A** embeds one release. One binary per OS.
- **Mode B** is generic: it downloads a release from its public URL, once.
  One binary per OS, for any number of corpora.

Both also come as MCP bundles (`.mcpb`), that Claude Desktop installs in one
click, on every OS.

## Use

To try it, open the [demo](https://echo-observatory.github.io/corpus-query-tool/),
built from the example corpus. Its "Use with an AI agent" help shows how to
add the corpus to an AI app.

To query any corpus published under `https://echo-observatory.github.io/`,
install Mode B from the
[latest release](https://github.com/echo-observatory/corpus-query-tool/releases/latest).
It asks for the URL of the corpus GUI.

To publish a new corpus, build its release (see [Build](#build)), and host
it with GitHub Pages under `https://echo-observatory.github.io/`.

The [`preview`](https://github.com/echo-observatory/corpus-query-tool/releases/tag/preview)
pre-release has Mode A, with the demo corpus inside.

## Packages

This repo is a monorepo of npm workspaces, and Lerna manages the versions of
its packages (see [Publishing](#publishing)).

| Package      | Role                                                             |
| ------------ | ---------------------------------------------------------------- |
| `engine-api` | The stable API between engines and servers. Strict semver.       |
| `map-graph`  | Sums up the claim map as a graph of zones. No IO.                |
| `engine`     | Answers queries. No IO. Shipped in each release as `engine.js`.  |
| `gui`        | The web GUI: one query and its result.                           |
| `server`     | The MCP server and local web server, for Mode A and Mode B.      |
| `builder`    | Builds releases, and the Mode A and Mode B binaries and bundles. |

## Stack

Everything is written in TypeScript.

### Shared

- `engine`, `engine-api` and `map-graph` have no IO: they give the same
  results in the browser and in Node.
- `engine.js` is built with Vite.

### Browser side

- The GUI uses React, sigma.js, and Bootstrap (with SASS).
- It is built with Vite.

### Node side

- The servers use the MCP TypeScript SDK.
- Binaries are built with Node SEA. MCP bundles run on the Node of the AI
  app.

### Tooling

- npm workspaces, Lerna for versions, preconstruct for the libraries.
- Tests run with Vitest, in `__tests__/*.spec.ts` next to the code they test.
- ESLint and Prettier.
- GitHub Actions publish the demo and the binaries.

## Commands

| Command                 | Does                                                          |
| ----------------------- | ------------------------------------------------------------- |
| `npm install`           | Links packages to their sources, builds the example corpus.   |
| `npm run dev`           | Dev mode: MCP server + GUI (see [Development](#development)). |
| `npm start`             | GUI only, in dev mode.                                        |
| `npm run inspect`       | MCP Inspector on the dev MCP server.                          |
| `npm test`              | Tests.                                                        |
| `npm run lint`          | Lint.                                                         |
| `npm run prettify`      | Formats the code.                                             |
| `npm run build-example` | Rebuilds the example corpus into `.dev/release`.              |
| `npm run build-release` | Builds a release (below).                                     |
| `npm run build-mode-a`  | Builds a Mode A binary or bundle (below).                     |
| `npm run build-mode-b`  | Builds a Mode B binary or bundle (below).                     |

Each build command first builds what it ships (engine, GUI, or server
scripts): there is nothing to run before.

## Build

### Build a release from a snapshot

```sh
npm run build-release -- [--force] [--corpus-version <v>] [--all-fields] <snapshot> <release folder>
```

- `--force` replaces a non-empty folder.
- `--corpus-version` is used if `datapackage.json` has no `version`. Without
  either, the version is the snapshot's identity: its creation and its last
  revision, as in bundle file names (`20261128T062536Z_r1`).
- `--all-fields` also keeps the fields there to retrace the method.

### Build Mode A for a release

```sh
npm run build-mode-a -- <release folder> <binary | bundle.mcpb>
```

- Binary: for the OS this runs on (`.exe` on Windows). It runs as
  `<binary> [--public-url <url>]`, like `mode-a` (see
  [Use the sources in Claude Desktop](#use-the-sources-in-claude-desktop)).
- Bundle (`.mcpb`): for every OS, holds the release. Needs Node 22.12+ in the
  AI app.

### Build Mode B

```sh
npm run build-mode-b -- [--allowed-site <url>]... <binary | bundle.mcpb>
```

- Binary: for the OS this runs on (`.exe` on Windows).
- Bundle (`.mcpb`): for every OS, asks the user for the corpus URL. Needs
  Node 22.12+ in the AI app.
- `--allowed-site`: a URL prefix that Mode B may download from. Without any,
  every site is allowed: only for your own corpora or local tests.

## How Mode B gets and updates a corpus

```sh
<binary> <public URL> [--reset]
```

- First start: downloads the release, checks it, caches it, and pins it to
  the URL.
- Later starts: uses the pinned release, offline. The corpus never changes
  under an agent without notice.
- `--reset`: downloads and pins the release that the URL serves now.
- In an AI app: the `update_corpus` tool does the same, for the next start.
  If the URL serves another release, the server asks the agent to offer it.
- Results get public links only while the URL serves the pinned release.
- A release that needs a newer engine API is refused.

The cache, also used by Mode A binaries:

- Linux: `~/.cache/corpus-query-tool`
- macOS: `~/Library/Caches/corpus-query-tool`
- Windows: `%LOCALAPPDATA%\corpus-query-tool`

## Development

### The example corpus

`examples/wikinews-tech-500/`: 500 Wikinews technology articles, public
data. Only the files the builder reads.

### Run the dev mode

`npm run dev` runs:

- `server`: MCP over HTTP at `http://127.0.0.1:7300/mcp`, on `.dev/release`.
  Restarts on server, engine, or `engine-api` changes.
- `gui`: Vite at `http://localhost:5173/` (port must be free). Add a query
  to the hash, such as `#?tool=claims_list`.

After a change to the builder, `map-graph` or the example corpus, run
`npm run build-example`, then restart `npm run dev`.

### Query the dev MCP server

| Client        | Setup                                                                                              |
| ------------- | -------------------------------------------------------------------------------------------------- |
| MCP Inspector | `npm run inspect`                                                                                  |
| Claude Code   | `claude mcp add --transport http corpus-dev http://127.0.0.1:7300/mcp`                             |
| Jan           | Settings > MCP Servers > "+ Add MCP Server", `HTTP`, `http://127.0.0.1:7300/mcp`. Tool calling on. |
| LM Studio     | `"corpus-dev": { "url": "http://127.0.0.1:7300/mcp" }` in `mcpServers` of `~/.lmstudio/mcp.json`   |

### Use the sources in Claude Desktop

Claude Desktop only runs STDIO servers. Add a server with:

- command: `node`
- args: absolute paths of `packages/server/bin/mode-a.js` and of a release
  folder (such as `.dev/release`), then optionally `--public-url <url>`.

`mode-a` serves the GUI on `127.0.0.1` (URL on stderr). With `--public-url`,
results also get public links if that URL serves the same release.

## Publishing

### Versions

```sh
npx lerna version
git push --follow-tags
```

### Workflows

Both run on each push to `main`, and only build what a new version brings.

| Workflow     | When                                               | Publishes                                                                     |
| ------------ | -------------------------------------------------- | ----------------------------------------------------------------------------- |
| `Demo`       | Any package version changed (or run by hand)       | Demo on GitHub Pages; Mode A binaries and bundle in the `preview` pre-release |
| `MCP server` | `@corpus-query-tool/server` version has no release | Mode B binaries and bundle, in the release of the version tag, marked latest  |

- File names have no version:
  `https://github.com/echo-observatory/corpus-query-tool/releases/latest/download/<file>`
  always gives the latest.
- Binaries: Linux x64 only for now, as `.tar.gz`. macOS and Windows builds
  are disabled: they often fail, and unsigned binaries likely do not run.
  Bundles are built once, on Linux.
- GitHub Pages must deploy from GitHub Actions (repository settings).
