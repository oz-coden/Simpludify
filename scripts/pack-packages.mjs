import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { dependencyOrder } from "./sdk-packages.mjs";

const root = resolve(import.meta.dirname, "..");
const selected = process.argv.slice(2);
const targets = dependencyOrder(selected.length ? selected : undefined);
const npmCli = process.env.npm_execpath;
if (!npmCli) throw new Error("Run through npm (npm run pack:packages)");
process.chdir(root);
const output = resolve("test-results/packages");
mkdirSync(output, { recursive: true });
execFileSync(process.execPath, ["scripts/build-packages.mjs", ...targets], {
  stdio: "inherit",
});
for (const name of targets) {
  const data = execFileSync(
    process.execPath,
    [
      npmCli,
      "pack",
      `./packages/${name}`,
      "--ignore-scripts",
      "--json",
      "--pack-destination",
      output,
    ],
    { encoding: "utf8" },
  );
  writeFileSync(`${output}/${name}-pack.json`, data);
  console.log(
    `${JSON.parse(data)[0].filename}: ${JSON.parse(data)[0].integrity}`,
  );
}
