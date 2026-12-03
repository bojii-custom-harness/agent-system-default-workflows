import { readFile, writeFile } from "node:fs/promises";
const root = new URL("../", import.meta.url);
for (const path of ["workflows/manifest.json", "source.json", "catalog.json"]) {
  const url = new URL(path, root);
  const value = JSON.parse(await readFile(url, "utf8"));
  if (path === "source.json") value.workflowCount = 11;
  else {
    const key = path === "catalog.json" ? "entries" : "workflows";
    value[key] = value[key].filter((entry) => entry.id !== "workflow-mcp-finder");
  }
  await writeFile(url, JSON.stringify(value, null, 2) + "\n");
}
