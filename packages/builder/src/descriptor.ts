import type { Snapshot } from "./snapshot";

export interface Field {
  name: string;
  type: string;
  description: string;
}

export interface Descriptor {
  name: string;
  title?: string;
  description?: string;
  version?: string;
  snapshot: {
    spec_version: string;
    claim_inference?: { description?: string };
  };
  resources: { name: string; schema: { fields: Field[] } }[];
}

// The snapshot format major version the builder reads.
const SUPPORTED_MAJOR = "1";

/**
 * Reads datapackage.json, and refuses unsupported snapshot format versions.
 */
export async function readDescriptor(snapshot: Snapshot): Promise<Descriptor> {
  // The snapshot is assumed valid: its producer runs the reference validator.
  const descriptor = (await new Response(snapshot.readFile("datapackage.json")).json()) as Descriptor;

  const version = descriptor.snapshot?.spec_version;
  if (version?.split(".")[0] !== SUPPORTED_MAJOR) {
    throw new Error(`Unsupported snapshot spec_version "${version}": only ${SUPPORTED_MAJOR}.x is supported.`);
  }

  return descriptor;
}

export function fieldsOf(descriptor: Descriptor, resource: string): Field[] {
  const found = descriptor.resources.find((r) => r.name === resource);
  if (!found) throw new Error(`The snapshot has no "${resource}" resource.`);
  return found.schema.fields;
}
