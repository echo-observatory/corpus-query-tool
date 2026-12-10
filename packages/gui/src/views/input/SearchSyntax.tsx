// Examples of the search syntax, as [query, what it matches].
const EXAMPLES = [
  ["harbour", "claims with the word, in their text or the name of their actor"],
  ["climate tax", "claims with both words, anywhere"],
  ['"carbon tax"', "claims with the exact phrase"],
  ["tax OR levy", "claims with either word"],
  ["tax NOT nuclear", "claims with tax, but not nuclear. -nuclear is the same"],
  ["(tax OR levy) AND carbon", "groups terms with parentheses"],
  ["actor:apple", "claims of actors whose name has apple"],
  ["text:apple", "claims whose text has apple, whatever their actor"],
  ["regul*", "regul, then any letters. ? stands for one letter"],
  ["/reg(ul|ex)/", "a regular expression"],
];

/**
 * The documentation of the full-text search syntax.
 */
export function SearchSyntax() {
  return (
    <>
      <p>
        The full-text search finds words in the claims and in the names of their actors. It ignores case and accents:{" "}
        <code>cafe</code> finds <em>Café</em>. Terms match parts of words: <code>tax</code> finds <em>taxes</em>.
      </p>
      <table className="table table-sm">
        <tbody>
          {EXAMPLES.map(([query, meaning]) => (
            <tr key={query}>
              <td className="text-nowrap">
                <code>{query}</code>
              </td>
              <td>{meaning}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mb-0">
        Quote terms with punctuation, such as <code>"it's"</code> or <code>"50%"</code>: out of quotes, punctuation is
        part of the syntax. Texts are rephrasings in English, and this is not a semantic search: it only finds the exact
        words.
      </p>
    </>
  );
}
