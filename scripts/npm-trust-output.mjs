// Loaded only for npm 11.21.3 trust list --json. Leave npm's terminal and
// browser interaction intact. Only the publisher fields cross the IPC channel.
// npm emits browser prompts on "buffer" and trust records on "standard".
const publishers = [];
process.on("output", (level, value) => {
  if (level === "standard" && value) {
    const { type, repository, file, environment, permissions } =
      JSON.parse(value);
    publishers.push({ type, repository, file, environment, permissions });
  }
  // A successful empty list emits no records. Require npm's final JSON flush
  // to distinguish it from a broken bridge or an interrupted process.
  if (level === "flush" && value?.json && !value.jsonError)
    process.send(publishers);
});
