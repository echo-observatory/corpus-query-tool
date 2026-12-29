import type { Snapshot } from "./snapshot";

export type Sharing = "public" | "restricted";
export type Purpose = "analysis" | "method";

export interface Field {
  name: string;
  type: string;
  description: string;
  sharing?: string;
  purpose?: string;
  constraints?: Record<string, unknown>;
}

export interface Resource {
  name: string;
  // Only on conventional and extra resources: the label and purpose of
  // their fields that carry none
  sharing?: string;
  purpose?: string;
  schema: { fields: Field[] };
}

export interface CorpusAttribute {
  name: string;
  value: unknown;
  description: string;
  sharing?: string;
  purpose?: string;
}

export interface Revision {
  revision: number;
  at: string;
  tool: { name: string; version?: string };
  description: string;
  writes: string[];
  reads: string[];
}

export interface Descriptor {
  name: string;
  created: string;
  title?: string;
  description?: string;
  version?: string;
  snapshot: {
    spec_version: string;
    statement_inference?: { description?: string };
    claim_inference?: { description?: string };
    corpus_attributes?: CorpusAttribute[];
    revisions?: Revision[];
  };
  resources: Resource[];
}

// The snapshot format major version the builder reads.
const SUPPORTED_MAJOR = "2";

/**
 * Reads datapackage.json, and refuses unsupported snapshot format versions.
 */
export async function readDescriptor(snapshot: Snapshot): Promise<Descriptor> {
  // The snapshot is assumed valid: its producer runs the reference validator.
  const descriptor = (await new Response(snapshot.readFile("datapackage.json")).json()) as Descriptor;

  const version = descriptor.snapshot?.spec_version;
  const major = version?.split(".")[0];
  if (major === "1") {
    throw new Error(
      `Unsupported snapshot spec_version "${version}": only ${SUPPORTED_MAJOR}.x is supported. ` +
        "A 1.x bundle can't be raised to 2.x: make it again with obs-corpus-assembler, then docs-to-map.",
    );
  }
  if (major !== SUPPORTED_MAJOR) {
    throw new Error(`Unsupported snapshot spec_version "${version}": only ${SUPPORTED_MAJOR}.x is supported.`);
  }

  return descriptor;
}

export function resourceOf(descriptor: Descriptor, name: string): Resource {
  const found = descriptor.resources.find((r) => r.name === name);
  if (!found) throw new Error(`The snapshot has no "${name}" resource.`);
  return found;
}
