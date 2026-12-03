import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const specifications = {
  "workflow-generator": "Generate all native resource files needed for the requested custom Workflow. Include workflow.yaml with id/name/entry, an entry Command, and its primary Agent. The command frontmatter selects the Agent and its body passes $ARGUMENTS.",
  "workflow-updater": "Read the current resourceFiles from context. Return only changed or added native files. Preserve unrelated file bytes and ordered rules. Explicit removals go in workflow.yaml remove as managed resource paths. Backend owns revision checks and builds the update patch.",
  "workflow-agent-writer": "Read agentContext and the connected native resource files before editing the bound Agent. Follow the Skill's Single-Agent configuration editing procedure. Update only the target and its capabilities; prefer existing resources, or create separately named Agent/Tool/Skill copies. Every resulting direct Subagent must be described in the target prompt and authorized. Return complete native Markdown.",
  "workflow-command-writer": "Write the bound Command's complete native Markdown file. Select its existing Agent in frontmatter; put the executable prompt in the Markdown body and pass $ARGUMENTS as needed.",
  "workflow-tool-writer": "Make the requested scenario-specific adjustment to the bound Tool. Read its existing source first and follow the Skill's Bound Tool and Skill adjustments procedure. Return the complete changed native source, preserving unrelated behavior and resources.",
  "workflow-skill-writer": "Make the requested scenario-specific adjustment to the bound Skill. Read its existing SKILL.md and attachments first and follow the Skill's Bound Tool and Skill adjustments procedure. Preserve unrelated instructions and attachments.",
  "workflow-skill-creator": "Create a complete SKILL.md and any required scripts/references/assets. Use the requested Skill identity and scenario; all attachments belong under .opencode/skills/<name>/.",
  "workflow-skill-finder": "Accept any CLI command, URL or scenario as Skill discovery input. Follow the Skill discovery from CLI input procedure and the context skillDiscovery contract. Resolve the actual installer documentation and verified source; return workflow.yaml selections or original native Skill files. Project only. Backend turns selections into JSON nodes.",
  "workflow-plugin-finder": "Follow the Skill's Plugin installation and discovery procedure. Resolve official OpenCode V2 package configuration, import the explicitly authorized package, inspect and register actual contributions, refresh inventory, then return workflow.yaml references for the installed Plugin and requested Skills, Agents, Tools and MCP servers. Preserve package ownership. Configuration output alone does not complete an installation request.",
  "workflow-file-preview-editor": "Revise the supplied file according to the request and return its complete native contents in a named file block. Preserve unrelated contents and file format. Backend owns packaging and validation.",
};
const contract = `
## Process
0. Load the native-resource-authoring Skill before authoring any resource files.
1. Read workflow-system-context with the bound project. It contains the request,
   target file, and current native resource files.
2. Read workflow-authoring-inventory-v3 to identify existing Tools, Skills,
   Agents, MCP servers, and verified Plugin contributions needed by the scenario.
3. Return native files using the transport below. Backend compiles and validates
   JSON nodes, relationships, artifacts and layout. Final output contains files
   only; it is not a Workflow JSON object, resource envelope or JSON patch.

## File transport
Each file starts with a heading: ## File: <relative-path>
The next line opens a Markdown code fence. Put the exact file bytes inside and
close with the same fence. Use a longer fence when the file contains code fences.
Paths:
- .opencode/agents/<name>.md
- .opencode/commands/<name>.md
- .opencode/tools/<name>.ts (or .js)
- .opencode/skills/<name>/SKILL.md and its relative attachments
- opencode.json
- workflow.yaml
workflow.yaml supports only id, name, description, entry (Command name), remove
(managed file paths), references (type/name/scope/pluginName catalog selections),
and skills (name/source remote Skill selections). It contains no graph or layout.

## Native formats
Agents use YAML description, mode, ordered permissions and a Markdown prompt.
Identity comes from the filename. Inherit the runtime model. Use action/resource/
effect rules with last-match-wins ordering. Begin with */* deny, then grant the
capabilities needed for the requested work. For HTML delivery grant edit and read
on the HTML paths. Include error_log_recent allow and instructions to call it
before reporting failure. Use subagent with an exact child ID and skill with an
exact Skill ID. Every effective allow/ask becomes a backend-resolved graph
relationship without expanding its resource scope.
Commands use native Markdown with description and agent frontmatter.
Skills use SKILL.md plus attachments; uploaded files and remote imports are also
compiled by the backend.
MCP uses JSON opencode.json mcp.servers with remote type and URL. Configure
environment placeholders such as {env:MCP_TOKEN} in headers; remote MCP has no
local process environment field. Backend derives MCP tool selection from
verified tool names and permissions.
Plugins use JSON opencode.json plugins, with published npm packages and optional
options. V2 package contributions use domain transforms. Select only discovered
Tools/Agents/Skills/MCP resources, preserving pluginName. Local Plugin code and
MCP server implementations are outside this authoring contract.

## Completion
Return complete native file contents once. Backend produces all JSON nodes and
edges and runs canonical validation. Never execute the future custom Workflow,
install packages, modify Main config, or publish as part of authoring. On a real
tool/provider failure call error_log_recent and report the actual failure.
`;
const skillContent = await readFile(new URL("../skills/native-resource-authoring/SKILL.md", import.meta.url), "utf8");
const updatingInstructions = await readFile(new URL("../skills/native-resource-authoring/updating.md", import.meta.url), "utf8");
const lifecycleInstructions = await readFile(new URL("../skills/native-resource-authoring/workflow-lifecycle.md", import.meta.url), "utf8");
const agentWriterInstructions = await readFile(new URL("../skills/native-resource-authoring/agent-writer.md", import.meta.url), "utf8");
const adjustments = await readFile(new URL("../skills/native-resource-authoring/resource-adjustments.md", import.meta.url), "utf8");
const skillDiscovery = await readFile(new URL("../skills/native-resource-authoring/skill-discovery.md", import.meta.url), "utf8");
const serviceDiscovery = await readFile(new URL("../skills/native-resource-authoring/service-discovery.md", import.meta.url), "utf8");
const manifestPath = new URL("../workflows/manifest.json", import.meta.url);
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
for (const [id, task] of Object.entries(specifications)) {
  if (process.argv[2] && process.argv[2] !== id) continue;
  const path = new URL(`../workflows/${id}.json`, import.meta.url);
  const previous = JSON.parse(await readFile(path, "utf8"));
  const author = `${id}-files-v1`;
  const skillName = id === "workflow-plugin-finder" ? "plugin-install-discovery" : "native-resource-authoring";
  const toolNames = ["workflow-system-context", "workflow-authoring-inventory-v3", "error_log_recent", "webfetch", "websearch"];
  if (id === "workflow-plugin-finder") toolNames.push("find-plugin-import-v3", "find-plugin-register", "find-plugin-parameters-v2");
  const authorContract = id === "workflow-plugin-finder"
    ? contract.replace("Never execute the future custom Workflow,\ninstall packages, modify Main config, or publish as part of authoring.", "Use the Plugin Skill procedure to import only the explicitly authorized package through find-plugin-import-v3; preserve its Project and target isolation. Do not execute the future Workflow or publish it.")
    : contract;
  const workflow = {
    schemaVersion: "agent-system.workflow.v3", id, uuid: previous.uuid,
    version: id === "workflow-plugin-finder" ? "4.0.4" : id === "workflow-updater" ? "4.0.3" : ["workflow-generator", "workflow-agent-writer", "workflow-tool-writer", "workflow-skill-writer", "workflow-skill-finder"].includes(id) ? "4.0.2" : "4.0.1", name: previous.name, description: id === "workflow-agent-writer" ? "依目前 Agent、相連入口與子代理職責及使用者情境更新單一 Agent 原生配置，優先復用既有資源。" : previous.description,
    scope: "global",
    nodes: [
      { id: "command", type: "resource.command", position: { x: 0, y: 0 }, data: {
        mode: "managed", name: `${id}-files-entry`, scope: "global",
        content: `---\ndescription: Native file authoring\nagent: ${author}\n---\n$ARGUMENTS\n`,
      } },
      { id: "author", type: "resource.agent", position: { x: 320, y: 0 }, data: {
        mode: "managed", name: author, scope: "global",
        content: `---\ndescription: Native resource file author\nmode: primary\npermissions:\n  - action: "*"\n    resource: "*"\n    effect: deny\n${toolNames.map((name) => `  - action: ${name}\n    resource: "*"\n    effect: allow`).join("\n")}\n  - action: skill\n    resource: native-resource-authoring\n    effect: allow\n---\n${task}\n${authorContract}`,
      } },
      { id: "authoring-skill", type: "resource.skill", position: { x: 640, y: 800 }, data: {
        mode: "managed", name: "native-resource-authoring", scope: "global",
        content: id === "workflow-updater" ? `${skillContent}\n${updatingInstructions}\n${lifecycleInstructions}`
          : id === "workflow-generator" ? `${skillContent}\n${lifecycleInstructions}`
            : id === "workflow-agent-writer" ? `${skillContent}\n${agentWriterInstructions}`
              : ["workflow-tool-writer", "workflow-skill-writer"].includes(id) ? `${skillContent}\n${adjustments}`
                : id === "workflow-skill-finder" ? `${skillContent}\n${skillDiscovery}`
                  : ["workflow-plugin-finder", "workflow-mcp-finder"].includes(id) ? `${skillContent}\n${serviceDiscovery}` : skillContent,
      } },
      ...toolNames.map((name, index) => ({ id: `tool-${index}`, type: "resource.tool", position: { x: 640, y: index * 160 }, data: { mode: "reference", name, scope: "global" } })),
    ],
    edges: [
      { id: "entry", source: "command", target: "author", kind: "capability", sourceHandle: "capability", targetHandle: "agent" },
      { id: "authoring-skill-capability", source: "authoring-skill", target: "author", kind: "capability", sourceHandle: "capability", targetHandle: "capability" },
      ...toolNames.map((_, index) => ({ id: `capability-${index}`, source: `tool-${index}`, target: "author", kind: "capability", sourceHandle: "capability", targetHandle: "capability" })),
    ],
    metadata: { ...previous.metadata, system: true, deletable: false, authoringContract: "native-files-v1" },
    variables: {}, createdAt: previous.createdAt, updatedAt: "2026-12-03T06:00:00.000Z",
  };
  if (skillName !== "native-resource-authoring") {
    for (const node of workflow.nodes) {
      if (node.type === "resource.skill") node.data.name = skillName;
      if (typeof node.data.content === "string") node.data.content = node.data.content.replaceAll("native-resource-authoring", skillName);
    }
  }
  const bytes = JSON.stringify(workflow, null, 2) + "\n";
  await writeFile(path, bytes);
  const entry = manifest.workflows.find((entry) => entry.id === id);
  entry.version = workflow.version;
  entry.sha256 = createHash("sha256").update(bytes).digest("hex");
}
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
