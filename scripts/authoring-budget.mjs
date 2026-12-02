import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const versions = {
  "workflow-agent-writer": "2.0.5",
  "workflow-generator": "2.0.6",
  "workflow-updater": "2.0.5",
  "workflow-node-prompt-writer": "2.0.3",
};
const contract = [
  "Authoring phase boundary: the user's scenario describes the FUTURE generated Agent/Workflow's job.",
  "For example, 'create and verify cms.html' means author the complete Agent Markdown, native edit/read permissions and execution instructions; do not create cms.html during authoring.",
  "Your deliverable is the exact resource/graph/patch/prompt output contract defined above, not the scenario's HTML or a report that HTML has not been written.",
  "Use the authoring context, Skill, inventory and validation tools required by this role; a missing execution tool on this authoring Agent is not evidence that the future Agent cannot receive that native permission.",
  "Complete the authoring and validation sequence without imposing a fixed step or response-time limit on generated Agents unless explicitly requested by the user.",
].join(" ");
const manifest = JSON.parse(await readFile("workflows/manifest.json", "utf8"));
for (const [id, version] of Object.entries(versions)) {
  const path = `workflows/${id}.json`;
  const workflow = JSON.parse(await readFile(path, "utf8"));
  if (workflow.version === version) continue;
  workflow.version = version;
  const renamed = new Map();
  for (const node of workflow.nodes) {
    if (node.type !== "resource.agent" || node.data?.mode !== "managed") continue;
    const content = node.data.content.replace(/^steps:\s*\d+\r?\n/m, "");
    const closing = content.indexOf("\n---", 4);
    if (closing === -1) throw new Error(`Missing Agent frontmatter: ${node.id}`);
    node.data.content = `${content.slice(0, closing + 4)}\n${contract}\n${content.slice(closing + 4)}`;
    const old = node.data.name;
    node.data.name = `${old}-authoring-${version.replaceAll(".", "-")}`;
    renamed.set(old, node.data.name);
  }
  // Agent names are distinct; rewrite command and delegation references.
  const replace = (value) => {
    if (typeof value === "string") {
      for (const [old, name] of renamed) value = value.replaceAll(old, name);
      return value;
    }
    if (Array.isArray(value)) return value.map(replace);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replace(item)]));
    return value;
  };
  // Names already changed above must not be replaced a second time.
  for (const node of workflow.nodes) {
    const currentName = node.data?.name;
    if (node.data) node.data = replace(node.data);
    if (currentName) node.data.name = currentName;
  }
  const serialized = JSON.stringify(workflow, null, 2) + "\n";
  await writeFile(path, serialized);
  const entry = manifest.workflows.find(entry => entry.id === id);
  entry.version = version;
  entry.sha256 = createHash("sha256").update(serialized).digest("hex");
}
await writeFile("workflows/manifest.json", JSON.stringify(manifest, null, 2) + "\n");
