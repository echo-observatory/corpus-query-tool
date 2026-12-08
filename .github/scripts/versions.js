// Prints the name and version of each package, one per line, sorted: the
// publish workflow compares them with the last published ones.
const { readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const packages = join(__dirname, "../../packages");
const lines = readdirSync(packages).map((folder) => {
  const { name, version } = JSON.parse(readFileSync(join(packages, folder, "package.json"), "utf8"));
  return `${name}@${version}`;
});
console.log(lines.sort().join("\n"));
