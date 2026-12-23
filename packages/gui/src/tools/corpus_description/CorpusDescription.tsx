import type { ToolResult } from "@corpus-query-tool/engine";

type Result = ToolResult<"corpus_description">;

const METHODS: { key: keyof Result["methods"]; title: string }[] = [
  { key: "statements", title: "Statements" },
  { key: "claims", title: "Claims" },
  { key: "map", title: "Map" },
];

const TABLES: { key: keyof Result["fields"]; title: string }[] = [
  { key: "claims", title: "Claims" },
  { key: "actors", title: "Actors" },
  { key: "map", title: "Map" },
];

// An attribute's value: any JSON value.
function Value({ value }: { value: unknown }) {
  if (typeof value === "string") return <>{value}</>;
  return <code>{JSON.stringify(value)}</code>;
}

/**
 * The corpus as agents get it: what it is, how it was made, its attributes,
 * and what the fields of results mean.
 */
export function CorpusDescription({ result }: { result: Result }) {
  const { title, description, methods, attributes, fields, claims } = result;

  return (
    <div className="h-100 d-flex flex-column">
      <div className="bar">
        <span className="flex-grow-1">{claims === 1 ? "1 claim selected" : `${claims} claims selected`}</span>
      </div>

      <div className="flex-grow-1 overflow-auto p-3">
        <h2 className="h4">{title}</h2>
        {description && <p>{description}</p>}

        {METHODS.some(({ key }) => methods[key]) && <h3 className="h5 mt-4">How it was made</h3>}
        <dl>
          {METHODS.filter(({ key }) => methods[key]).map(({ key, title }) => (
            <div key={key}>
              <dt>{title}</dt>
              <dd>{methods[key]}</dd>
            </div>
          ))}
        </dl>

        {attributes.length > 0 && <h3 className="h5 mt-4">Attributes</h3>}
        <dl>
          {attributes.map(({ name, value, description }) => (
            <div key={name}>
              <dt className="font-monospace">{name}</dt>
              <dd>
                <Value value={value} />
                <div className="small text-secondary">{description}</div>
              </dd>
            </div>
          ))}
        </dl>

        <h3 className="h5 mt-4">Fields of the results</h3>
        {TABLES.filter(({ key }) => fields[key].length > 0).map(({ key, title }) => (
          <div key={key}>
            <h4 className="h6 mt-3">{title}</h4>
            <dl>
              {fields[key].map(({ name, source, type, description }) => (
                <div key={name}>
                  <dt>
                    <span className="font-monospace">{name}</span>
                    <span className="small text-secondary fw-normal">
                      {" "}
                      {type}, from <span className="font-monospace">{source}</span>
                    </span>
                  </dt>
                  <dd>{description}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}
