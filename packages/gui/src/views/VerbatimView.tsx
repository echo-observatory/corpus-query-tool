import hljs from "highlight.js/lib/core";
import jsonLanguage from "highlight.js/lib/languages/json";
import { Fragment } from "react";

import { type ToolName, type ToolResponse, isResultOf } from "@corpus-query-tool/engine";
import { formatForAgents } from "@corpus-query-tool/engine-api";

hljs.registerLanguage("json", jsonLanguage);

// The page without its query, as the links of agents start
const GUI_URL = window.location.origin + window.location.pathname;

// Columns have these colors in turn (see index.scss).
const COLUMN_COLORS = 6;

/**
 * What agents get, with only its layout changed to be readable.
 */
export function VerbatimView({ response }: { response: ToolResponse<ToolName> }) {
  const text = formatForAgents(response, GUI_URL);

  return (
    <pre className="m-0 p-3 text-break" style={{ whiteSpace: "pre-wrap" }}>
      {response.ok ? <Result response={response} json={JSON.stringify(JSON.parse(text), null, 2)} /> : text}
    </pre>
  );
}

function Result({ response, json }: { response: ToolResponse<ToolName>; json: string }) {
  if (!isResultOf(response, "map_claims")) return <Json text={json} />;

  // The GDF is shown as a multi-line string of JavaScript, with its line breaks.
  const { graph } = response.result;
  const [before, after] = json.split(JSON.stringify(graph));
  return (
    <>
      <Json text={before} />
      {"`\n"}
      <Gdf text={graph} />
      {"`"}
      <Json text={after} />
    </>
  );
}

// The text can be a part of a JSON. highlight.js escapes its HTML.
function Json({ text }: { text: string }) {
  return <span dangerouslySetInnerHTML={{ __html: hljs.highlight(text, { language: "json" }).value }} />;
}

// One color per column, as editors do for CSV files
function Gdf({ text }: { text: string }) {
  return text.split("\n").map((line, row) => (
    <Fragment key={row}>
      {row > 0 && "\n"}
      {line.split(",").map((value, column) => (
        <Fragment key={column}>
          {column > 0 && ","}
          <span className={`gdf-column-${column % COLUMN_COLORS}`}>{value}</span>
        </Fragment>
      ))}
    </Fragment>
  ));
}
