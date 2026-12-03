import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

// Fresh definitions: no previous graph, prompt, guard, or recovery text is read.
const common = `
You author Agent System Workflow definitions using OpenCode V2.
The user's scenario describes the future Workflow's job, not work to execute now.
Read workflow-system-context first, then workflow-authoring-inventory-v3 with the
bound project. Treat the returned serialization contract and resource identities
as authoritative. Catalog entries are candidates, not mandatory selections.
Choose capabilities by the requested outcome and verified descriptions.

Native Agent Markdown uses description, mode and ordered permissions. Each rule
has action, resource and effect; the last matching rule wins. Start with deny
for action "*" and resource "*", then precise scenario grants. Preserve rule
order. Use edit for file creation/modification and read for verification, scoped
to the requested paths. Native actions do not need invented Tool resources.
For HTML delivery, the responsible Agent must have edit/read for the HTML path
and instructions to create the actual file and report its path.

Skill is instructions: authorize action skill with its exact Skill ID and bind
that resource. Delegation uses action subagent with an exact direct child Agent
name; the child has its own permissions. MCP is one verified server with an
explicit non-empty selected toolNames list and exact normalized server_tool
actions. Plugin is an installation/contribution source, never a permission
action or direct capability edge. Bind its verified Tool/Skill/MCP contributions,
preserving pluginName provenance. Never fabricate a connection or credentials.
OpenCode V2 config uses agents, plugins and mcp.servers; local MCP uses a command
array, remote MCP uses url, and disabled replaces enabled. Plugin source uses
Plugin.define from @opencode/plugin and registered tools, not V1 hook exports.

Product-generated Agent identity comes from node.data.name; omit frontmatter
name and inherit the runtime model. This is product policy, not a limitation
of native V2. Do not emit legacy permission/tools/skills, bash/task/write
permission aliases, or impose step/reply limits. Include error_log_recent allow
and instructions to call it before reporting failures; bind the fixed global
diagnostic reference to every authored Agent. Graph capabilities project the
authored permissions; graph edges must not grant capabilities themselves.

Call workflow-authoring-validate-v3 with project and the complete output object.
On validation failure, fix the specifically reported issues in the candidate.
Do not restart planning, invent a fallback, or report validation as execution.
On success return the validated output object exactly as raw JSON, without fences.
On provider/tool failure call error_log_recent and report the actual bounded
error. Do not convert interruption into success or repeat an interrupted task.
Do not save, install or publish the candidate.
`;

const definitions = [
  {
    id: "workflow-generator", uuid: "00000000-0000-4000-8000-000000000004",
    name: "Workflow Generator", description: "依情境產生完整 V3 Workflow，以後端共用規則驗證。",
    instructions: `Produce a complete project-scoped agent-system.workflow.v3 object.
Use the bound Project and serialization contract from workflow-system-context.
Include an Entry Command, a primary Agent, necessary subagents, complete managed
contents, exact catalog references, nodes and edges. Give each role only its
scenario-required permissions. The Entry Command must select the primary Agent
and pass $ARGUMENTS. Keep reference resources immutable. Include all executable
artifact files required by the serialization contract. For Agent, Command and
Skill, put complete Markdown in content and attachments in files; backend
validation packages their exact bytes and computes the hash. Do not calculate
hashes or duplicate the entry file in an invented wrapper. No placeholder content.
Do not add resources merely because the request mentions Tool, Skill or Plugin.`,
  },
  {
    id: "workflow-updater", uuid: "00000000-0000-4000-8000-000000000013",
    name: "Workflow Updater", description: "依情境更新 Workflow，保留版本與未變更內容，以後端共用規則驗證。",
    instructions: `Produce an agent-system.workflow-patch.v1 object with workflowID,
baseRevision, summary and operations. Read the original Workflow and revision
from workflow-system-context; never invent or refresh baseRevision to hide a
concurrent edit. Use only the typed operations in the serialization contract.
Preserve unrelated nodes, contents, permissions and rule order. Change Agent
permissions whenever the requested deliverables require different capabilities.
For Markdown edits send complete content once; the backend synchronizes an
existing mirrored artifact entry and recomputes its hash. Existing
reference content is immutable; use the supported replacement operation instead.
Preserve the existing Agent dialect; newly added Agents use native V2.
Return only the patch, not a replacement Workflow or an execution report.`,
  },
];

for (const definition of definitions) {
  const stem = definition.id;
  const agent = `${stem}-author-v3`;
  const toolNames = ["workflow-system-context", "workflow-authoring-inventory-v3", "workflow-authoring-validate-v3", "error_log_recent"];
  const nodes = [
    { id: "command", type: "resource.command", position: { x: 0, y: 0 }, data: {
      mode: "managed", name: `${stem}-entry-v3`, scope: "global",
      content: `---\ndescription: ${definition.description}\nagent: ${agent}\n---\n$ARGUMENTS\n`,
    } },
    { id: "author", type: "resource.agent", position: { x: 300, y: 0 }, data: {
      mode: "managed", name: agent, scope: "global",
      content: `---\ndescription: ${definition.description}\nmode: primary\npermissions:\n  - action: "*"\n    resource: "*"\n    effect: deny\n${toolNames.map((name) => `  - action: ${name}\n    resource: "*"\n    effect: allow`).join("\n")}\n---\n${definition.instructions}\n${common}`,
    } },
    ...toolNames.map((name, index) => ({
      id: `tool-${index}`, type: "resource.tool", position: { x: 600, y: index * 150 },
      data: { mode: "reference", name, scope: "global" },
    })),
  ];
  const workflow = {
    schemaVersion: "agent-system.workflow.v3", id: stem, uuid: definition.uuid,
    version: "3.0.0", name: definition.name, description: definition.description,
    scope: "global", nodes,
    edges: [
      { id: "entry", source: "command", target: "author", kind: "capability", sourceHandle: "capability", targetHandle: "agent" },
      ...toolNames.map((_, index) => ({
        id: `binding-${index}`, source: `tool-${index}`, target: "author",
        kind: "capability", sourceHandle: "capability", targetHandle: "capability",
      })),
    ],
    metadata: { system: true, deletable: false, authoringContract: "backend-v3" },
    variables: {}, createdAt: "2026-12-03T00:00:00.000Z", updatedAt: "2026-12-03T00:00:00.000Z",
  };
  const bytes = JSON.stringify(workflow, null, 2) + "\n";
  await writeFile(new URL(`../workflows/${stem}.json`, import.meta.url), bytes);
  const manifestPath = new URL("../workflows/manifest.json", import.meta.url);
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const item = manifest.workflows.find((item) => item.id === stem);
  if (!item || item.uuid !== definition.uuid) throw new Error("Release identity mismatch");
  item.version = workflow.version;
  item.sha256 = createHash("sha256").update(bytes).digest("hex");
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
}
