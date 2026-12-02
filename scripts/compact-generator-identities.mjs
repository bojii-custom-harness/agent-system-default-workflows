import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
const id = process.argv[2] ?? "workflow-generator";
const from = id === "workflow-updater" ? "2.0.5" : "2.0.6";
const version = id === "workflow-updater" ? "2.0.6" : "2.0.7";
const path = `workflows/${id}.json`;
let workflow = JSON.parse(await readFile(path, "utf8"));
if (workflow.version !== from) throw new Error(`Expected ${id} ${from}`);
const names = new Map(workflow.nodes
  .filter(node => node.type === "resource.agent" && node.data.mode === "managed")
  .map(node => [node.data.name, `${id}-${node.id}-v${version.replaceAll(".", "-")}`]));
for (const name of names.values()) if (name.length > 100) throw new Error("Registry name exceeds 100 characters");
let text = JSON.stringify(workflow);
for (const [old, name] of names) text = text.replaceAll(old, name);
workflow = JSON.parse(text);
workflow.version = version;
const bytes = JSON.stringify(workflow, null, 2) + "\n";
await writeFile(path, bytes);
const manifest = JSON.parse(await readFile("workflows/manifest.json", "utf8"));
const entry = manifest.workflows.find(item => item.id === workflow.id);
entry.version = workflow.version;
entry.sha256 = createHash("sha256").update(bytes).digest("hex");
await writeFile("workflows/manifest.json", JSON.stringify(manifest, null, 2) + "\n");
