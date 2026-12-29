import { z } from "zod";

import type { Query, ToolDefinition } from "@corpus-query-tool/engine-api";

import type { Claim, Corpus } from "../corpus";
import { DATE_FILTERS, FILTERS, type Filters, checkFilters, filtersOf, selectClaims } from "../filters";

export type ToolSuccess<Name extends string, Params, Result> = {
  ok: true;
  query: { tool: Name; params: Params };
  // Ids of all selected claims, for the GUI. Agents only get the result.
  selection: string[];
  result: Result;
};

export type ToolError = { ok: false; query: Query; error: string };

// Joins Zod issues into one message, naming the parameter at fault.
function formatError(error: z.ZodError): string {
  const messages: string[] = [];
  for (const issue of error.issues) {
    const param = issue.path.length > 0 ? `"${issue.path.join(".")}": ` : "";
    messages.push(`${param}${issue.message}.`);
  }
  return messages.join(" ");
}

/**
 * Builds a tool. Every tool selects claims with the common filters, then
 * describes the selection: the filters are added to the params of the tool.
 * The schema of all params validates queries, gives their canonical form, and
 * gives the JSON Schema for MCP.
 */
export function defineTool<
  Name extends string,
  Params extends z.ZodRawShape,
  Result,
  DatedParams extends z.ZodRawShape = Record<never, never>,
  Completed = z.output<z.ZodObject<Params>>,
>(tool: {
  name: Name;
  description: string;
  // Only in a corpus with dates
  datedOnly?: boolean;
  // Only the params of this tool. They can depend on the corpus, such as the
  // values they accept or their defaults.
  params: (corpus: Corpus) => Params;
  // The params of this tool that only exist in a corpus with dates
  datedParams?: DatedParams;
  // Checks the params of this tool that depend on each other, and gives their
  // defaults that depend on other params. Returns them, or an error message.
  complete?: (corpus: Corpus, params: z.output<z.ZodObject<Params>>) => Completed | string;
  // Describes the selected claims. Dated params are undefined in a corpus
  // without dates.
  execute: (
    corpus: Corpus,
    selection: Claim[],
    params: Completed & { [K in keyof DatedParams]?: z.output<DatedParams[K]> },
  ) => Result;
}) {
  // The canonical params, as the tool gets them. Dated params are undefined
  // in a corpus without dates.
  type CanonicalParams = Filters & Completed & { [K in keyof DatedParams]?: z.output<DatedParams[K]> };

  // The filters of the corpus come first: those of its own fields after those
  // of any corpus, then the params of the tool.
  function schemaOf(corpus: Corpus) {
    const filters = filtersOf(corpus);
    const params = tool.params(corpus);
    if (corpus.dated) return z.strictObject({ ...filters, ...tool.datedParams, ...params });
    return z.strictObject({ ...filters, ...params }).omit(DATE_FILTERS);
  }

  return {
    name: tool.name,
    datedOnly: tool.datedOnly ?? false,
    // Only a type, for ToolInput: the params as callers send them, in a corpus
    // with dates. The schema itself depends on the corpus.
    input: {} as z.input<z.ZodObject<typeof FILTERS & DatedParams & Params, z.core.$strict>>,
    define(corpus: Corpus): ToolDefinition {
      return {
        name: tool.name,
        description: tool.description,
        // MCP expects the params as agents send them:
        // `io: "input"` describes the schema before defaults and transforms
        inputSchema: z.toJSONSchema(schemaOf(corpus), { io: "input" }),
      };
    },
    run(corpus: Corpus, params: Query["params"]): ToolSuccess<Name, CanonicalParams, Result> | ToolError {
      const parsed = schemaOf(corpus).safeParse(params);
      if (!parsed.success) {
        return { ok: false, query: { tool: tool.name, params }, error: formatError(parsed.error) };
      }

      // Sound: the schema is made of them, but TypeScript cannot follow it
      // through the generic params.
      const parsedParams = parsed.data as Filters & z.output<z.ZodObject<Params>>;

      const error = checkFilters(corpus, parsedParams);
      if (error) return { ok: false, query: { tool: tool.name, params }, error };

      // Sound: without complete, Completed is the type of the parsed params.
      let data = parsedParams as unknown as CanonicalParams;
      if (tool.complete) {
        const completed = tool.complete(corpus, parsedParams);
        if (typeof completed === "string") return { ok: false, query: { tool: tool.name, params }, error: completed };
        data = { ...data, ...completed };
      }

      // Zod keeps a key that was given, even when its value becomes undefined,
      // such as an empty text filter. The canonical query leaves it out.
      const canonicalParams = { ...data };
      for (const [name, value] of Object.entries(canonicalParams)) {
        if (value === undefined) delete canonicalParams[name as keyof typeof canonicalParams];
      }

      const selection = selectClaims(corpus, data);
      return {
        ok: true,
        query: { tool: tool.name, params: canonicalParams },
        selection: selection.map((claim) => claim.id),
        result: tool.execute(corpus, selection, data),
      };
    },
  };
}
