import { readFile, writeFile } from "node:fs/promises";
const root = new URL("../", import.meta.url);
const read = async (path) => JSON.parse(await readFile(new URL(path, root), "utf8"));
const write = (path, value) => writeFile(new URL(path, root), JSON.stringify(value, null, 2) + "\n");
const id = "workflow-mcp-finder";
const template = await read("workflows/workflow-plugin-finder.json");
await write(`workflows/${id}.json`, {
  ...template, id, uuid: "00000000-0000-4000-8000-000000000015",
  version: "1.0.0", name: "Find MCP Server", description: "依情境尋找既有 MCP 服務並產生 OpenCode V2 原生配置，由後端轉換成節點。",
});
const manifest = await read("workflows/manifest.json");
if (!manifest.workflows.some((entry) => entry.id === id)) {
  const entry = manifest.workflows.find((entry) => entry.id === "workflow-plugin-finder");
  manifest.workflows.push({ ...entry, id, uuid: "00000000-0000-4000-8000-000000000015", version: "1.0.0", sourceVersion: "1.0.0", file: `workflows/${id}.json` });
  manifest.workflows.sort((a, b) => a.id.localeCompare(b.id));
}
await write("workflows/manifest.json", manifest);
const source = await read("source.json");
source.workflowCount = manifest.workflows.length;
await write("source.json", source);
