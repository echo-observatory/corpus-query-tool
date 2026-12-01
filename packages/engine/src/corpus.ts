import type { EngineHost } from "@corpus-query-tool/engine-api";

import { parseCsv } from "./csv";

export interface Actor {
  id: string;
  name: string;
  kind: string | null;
}

export interface Claim {
  id: string;
  actor: Actor;
  text: string;
  from: string | null;
  to: string | null;
}

export interface Corpus {
  claims: Claim[];
}

async function readRows(host: EngineHost, path: string): Promise<Record<string, string>[]> {
  const rows: Record<string, string>[] = [];
  const reader = parseCsv(await host.readFile(path)).getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    rows.push(value);
  }
  return rows;
}

export async function loadCorpus(host: EngineHost): Promise<Corpus> {
  const actors = new Map<string, Actor>();
  for (const row of await readRows(host, "data/actors.csv")) {
    actors.set(row.id, { id: row.id, name: row.name, kind: row.kind || null });
  }

  const claims: Claim[] = [];
  for (const row of await readRows(host, "data/claims.csv")) {
    const actor = actors.get(row.actor);
    if (!actor) throw new Error(`Claim "${row.id}" has an unknown actor "${row.actor}".`);
    claims.push({ id: row.id, actor, text: row.text, from: row.from || null, to: row.to || null });
  }

  return { claims };
}
