import type { CorpusAttribute, Field, Purpose, Resource, Sharing } from "./descriptor";

// The standard resources: their fields are labelled one by one, and a label
// or purpose on the resource itself means nothing.
const STANDARD_RESOURCES = ["source_documents", "inferred_actors", "inferred_statements", "inferred_claims"];

// The purposes of the standard fields the builder reads (specification 2.1,
// section 5): they hold whatever the descriptor says.
const STANDARD_PURPOSES: Record<string, Record<string, Purpose>> = {
  inferred_claims: {
    id: "method",
    actor_id: "method",
    text: "analysis",
    text_short: "analysis",
    inferred_at: "method",
    inference_tool: "method",
    inference_version: "method",
    start_date: "analysis",
    end_date: "analysis",
    articulation: "analysis",
    context: "analysis",
  },
  inferred_actors: { id: "method", canonical_name: "analysis", kind: "analysis" },
  claim_map: { claim_id: "method", x: "analysis", y: "analysis", radius: "method", cluster: "analysis" },
};

function isSharing(value: unknown): value is Sharing {
  return value === "public" || value === "restricted";
}

function isPurpose(value: unknown): value is Purpose {
  return value === "analysis" || value === "method";
}

/**
 * The label of a field (specification 2.1, section 4.6): its own, else its
 * conventional or extra resource's, else restricted.
 */
export function sharingOf(resource: Resource, field: Field): Sharing {
  if (isSharing(field.sharing)) return field.sharing;
  if (!STANDARD_RESOURCES.includes(resource.name) && isSharing(resource.sharing)) return resource.sharing;
  return "restricted";
}

/**
 * The purpose of a field (specification 2.1, section 4.7): a standard field's
 * is set by the specification. Another field's is its own, else its
 * conventional or extra resource's, else analysis.
 */
export function purposeOf(resource: Resource, field: Field): Purpose {
  const standard = STANDARD_PURPOSES[resource.name]?.[field.name];
  if (standard) return standard;
  if (isPurpose(field.purpose)) return field.purpose;
  if (!STANDARD_RESOURCES.includes(resource.name) && isPurpose(resource.purpose)) return resource.purpose;
  return "analysis";
}

export function attributeSharingOf(attribute: CorpusAttribute): Sharing {
  return isSharing(attribute.sharing) ? attribute.sharing : "restricted";
}

export function attributePurposeOf(attribute: CorpusAttribute): Purpose {
  return isPurpose(attribute.purpose) ? attribute.purpose : "analysis";
}
