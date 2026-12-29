import { type Claim, type Corpus, type CorpusField, type FieldDescription, getFieldValue } from "../corpus";
import { NO_VALUE, STANDARD_COLUMNS, filterValueOf } from "../fields";
import { defineTool } from "./tool";

// The fields of the map that the results of the tools carry.
const MAP_FIELDS = ["cluster"];

// The number of selected claims with each value of a field with categories:
// all of its values, then claims without one, if any.
function countValues(field: CorpusField, selection: Claim[]) {
  const counts = new Map<string, number>(field.values.map((value) => [value, 0]));
  for (const claim of selection) {
    const value = filterValueOf(getFieldValue(claim, field));
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const values = [...counts].map(([value, claims]) => ({ value, claims }));
  return values.filter(({ value, claims }) => value !== NO_VALUE || claims > 0);
}

// A field of the results, and for the corpus's own fields, how to use it.
function describeFields({ fields }: Corpus, table: "claims" | "actors", list: FieldDescription[], selection: Claim[]) {
  return list.map(({ name, source, type, description }) => {
    const described = { name, source, type, description };
    const field = STANDARD_COLUMNS[table].includes(name)
      ? undefined
      : fields.find((f) => f.table === table && f.name === name);
    if (!field) return described;
    const { use, param } = field;
    if (use === "result") return { ...described, use };
    if (use === "search") return { ...described, use, param };
    return { ...described, use, param, values: countValues(field, selection) };
  });
}

export const corpusDescription = defineTool({
  name: "corpus_description",
  description: `Describes the corpus: what it is, how its statements, claims and map were made, its attributes (such as the
topic anchor, the centre of its discussion), and what each field of the other tools' results means, with the name of the
field it comes from. Call it before analysing the corpus.

Fields of claims and actors beyond the id, text, actor, dates, name and kind are the corpus's own. Each says how to use
it, under the name param:
- use "filter": a filter of all tools, and a field claims_time_series groups by. values: the number of claims that match
  all filters with each value, "${NO_VALUE}" for claims without one.
- use "search": the full-text search looks into it with a field, as param:term.
- use "result": it is only returned.

Also returns the number of claims that match all filters.`,
  params: () => ({}),
  execute: (corpus, selection) => {
    const { description } = corpus;
    return {
      title: description.title,
      description: description.description,
      methods: description.methods,
      attributes: description.attributes.map(({ name, value, description }) => ({ name, value, description })),
      fields: {
        claims: describeFields(corpus, "claims", description.fields.claims, selection),
        actors: describeFields(corpus, "actors", description.fields.actors, selection),
        map: description.fields.map
          .filter(({ name }) => MAP_FIELDS.includes(name))
          .map(({ name, source, type, description }) => ({ name, source, type, description })),
      },
      claims: selection.length,
    };
  },
});
