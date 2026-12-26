import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { once } from "node:events";

export async function listPublishers(cli, cwd, pkg, registry) {
  // npm's OTP handler requires both stdin and stdout to be terminals.
  const child = fork(
    cli,
    ["trust", "list", pkg, "--json", `--registry=${registry}`],
    {
      cwd,
      stdio: ["inherit", "inherit", "inherit", "ipc"],
      execArgv: [
        "--import",
        new URL("./npm-trust-output.mjs", import.meta.url).href,
      ],
    },
  );
  const replies = [];
  child.on("message", (records) => replies.push(records));
  const [code] = await once(child, "close");
  assert(
    code === 0 && replies.length === 1 && Array.isArray(replies[0]),
    `Cannot verify ${pkg}. Run in an interactive terminal and complete npm authentication.`,
  );
  return replies[0];
}
