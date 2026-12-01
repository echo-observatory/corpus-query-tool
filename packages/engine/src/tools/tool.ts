import { z } from "zod";

import type { Query, ToolDefinition } from "@corpus-query-tool/engine-api";

import type { Corpus } from "../corpus";

export type ToolSuccess<Name extends string, Params, Result> = {
  ok: true;
  query: { tool: Name; params: Params };
  result: Result;
};

export type ToolError = { ok: false; query: Query; error: string };

export interface Tool<Name extends string, Schema extends z.ZodType<Query["params"]>, Result> {
  name: Name;
  definition: ToolDefinition;
  // Zod schema of the params, read only by the types ToolInput and ToolParams.
  params: Schema;
  run(corpus: Corpus, params: Query["params"]): ToolSuccess<Name, z.output<Schema>, Result> | ToolError;
}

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
 * Builds a tool from a Zod schema of its parameters:
 * The schema validates queries, gives their canonical form, and gives the JSON Schema for MCP.
 */
export function defineTool<Name extends string, Schema extends z.ZodType<Query["params"]>, Result>(tool: {
  name: Name;
  description: string;
  params: Schema;
  execute: (corpus: Corpus, params: z.output<Schema>) => Result;
}): Tool<Name, Schema, Result> {
  return {
    name: tool.name,
    params: tool.params,
    definition: {
      name: tool.name,
      description: tool.description,
      // MCP expects the params as agents send them:
      // `io: "input"` describes the schema before defaults and transforms
      inputSchema: z.toJSONSchema(tool.params, { io: "input" }),
    },
    run(corpus, params) {
      const parsed = tool.params.safeParse(params);
      if (!parsed.success) {
        return { ok: false, query: { tool: tool.name, params }, error: formatError(parsed.error) };
      }
      return {
        ok: true,
        query: { tool: tool.name, params: parsed.data },
        result: tool.execute(corpus, parsed.data),
      };
    },
  };
}
