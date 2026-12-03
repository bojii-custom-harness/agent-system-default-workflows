import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const implementationPath = process.argv[2];
if (!implementationPath) throw new Error("Pass the reviewed resource-inventory.ts implementation path");
const path = "workflows/workflow-generator.json";
let workflow = JSON.parse(await readFile(path, "utf8"));
if (!["2.0.7", "2.0.8"].includes(workflow.version)) throw new Error("Expected predecessor or unpublished 2.0.8");
const implementation = await readFile(implementationPath, "utf8");
const scoring = implementation.slice(implementation.indexOf("function resourceScore("), implementation.indexOf("function requestMentionsResource("));
if (!scoring.includes("tokens.every")) throw new Error("Expected reviewed native inventory scoring");
const inventory = workflow.nodes.find(node => node.id === "resource-inventory");
inventory.data.content = inventory.data.content.replace(/function resourceScore\([\s\S]*?(?=function requestMentionsResource\()/, scoring);
const resolver = workflow.nodes.find(node => node.id === "inventory-resolver");
const superseded = ["request-driven selection matrix", "Deterministic reference parity", "再套用完整語意加權", "Resolver 語意映射", "mandatory question tool matching", "工具意圖分離", "request-required inventory-backed reference matching", "Native capability selection:"];
resolver.data.content = resolver.data.content.split("\n\n").filter(paragraph => !superseded.some(prefix => paragraph.startsWith(prefix))).join("\n\n");
resolver.data.content += "\n\nNative capability selection: read/edit/glob/grep/shell/webfetch/websearch/question are native ordered permission actions, and subagent is a direct child delegation action. They do not require catalog Tool matches. Legacy write/apply_patch/bash/task names are not native V2 actions. Copy the inventory tool's requiredMatches exactly; partial resource-name token overlap alone is not proof that a catalog capability is needed. Describe native capability needs and their actual consuming role in requestSummary so the architect grants them on the correct Agent.\n";
const names = new Map(workflow.nodes.filter(node => node.type === "resource.agent" && node.data.mode === "managed")
  .map(node => [node.data.name, `workflow-generator-${node.id}-v2-0-8`]));
names.set(inventory.data.name, "workflow-resource-inventory-v2-0-8");
for (const node of workflow.nodes) {
  if (node.data.artifact?.entry && typeof node.data.content === "string") {
    node.data.artifact.files[node.data.artifact.entry] = node.data.content;
  }
}
let text = JSON.stringify(workflow);
for (const [old, name] of names) text = text.replaceAll(old, name);
workflow = JSON.parse(text);
workflow.version = "2.0.8";
const bytes = JSON.stringify(workflow, null, 2) + "\n";
await writeFile(path, bytes);
const manifest = JSON.parse(await readFile("workflows/manifest.json", "utf8"));
const item = manifest.workflows.find(entry => entry.id === workflow.id);
item.version = workflow.version;
item.sha256 = createHash("sha256").update(bytes).digest("hex");
await writeFile("workflows/manifest.json", JSON.stringify(manifest, null, 2) + "\n");
const baseline = JSON.parse(await readFile("source-baseline.json", "utf8")).workflows.find(entry => entry.id === workflow.id);
const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === "object"
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
console.log(createHash("sha256").update(JSON.stringify(canonical({ ...workflow, version: baseline.sourceVersion }))).digest("hex"));
