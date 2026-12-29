import type { FieldDescription } from "../corpus";
import { defineTool } from "./tool";

// The fields that the results of the tools carry, by table, under their
// release names. The release may hold others, which no tool returns yet.
const RESULT_FIELDS = {
  claims: ["id", "actor", "text", "from", "to"],
  actors: ["id", "name", "kind"],
  map: ["cluster"],
};

function describeFields(fields: FieldDescription[], names: string[]) {
  return fields
    .filter(({ name }) => names.includes(name))
    .map(({ name, source, type, description }) => ({ name, source, type, description }));
}

export const corpusDescription = defineTool({
  name: "corpus_description",
  description:
    "Describes the corpus: what it is, how its statements, claims and map were made, its attributes (such as " +
    "the topic anchor, the centre of its discussion), and what each field of the other tools' results means, " +
    "with the name of the field it comes from. Call it before analysing the corpus. Also returns the number of " +
    "claims that match all filters.",
  params: () => ({}),
  execute: ({ description }, selection) => ({
    title: description.title,
    description: description.description,
    methods: description.methods,
    attributes: description.attributes.map(({ name, value, description }) => ({ name, value, description })),
    fields: {
      claims: describeFields(description.fields.claims, RESULT_FIELDS.claims),
      actors: describeFields(description.fields.actors, RESULT_FIELDS.actors),
      map: describeFields(description.fields.map, RESULT_FIELDS.map),
    },
    claims: selection.length,
  }),
});
