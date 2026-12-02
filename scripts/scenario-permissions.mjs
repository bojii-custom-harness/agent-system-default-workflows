import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const native = '["read", "edit", "glob", "grep", "shell", "webfetch", "websearch", "question"]';
const contract = [
  "Scenario capability contract: derive operations from the user's deliverables before authoring the Agent.",
  "For HTML creation grant native edit on the intended output paths and read for verification; use shell only when validation or build commands require it.",
  "Native V2 actions read/edit/glob/grep/shell/webfetch/websearch/question may have scoped ordered permissions without fabricated Tool nodes or graph bindings.",
  "Use canonical edit, shell and subagent, never write/apply_patch/bash/task aliases.",
  "Reuse verified Tool, Skill, MCP selected tools, Plugin-contributed tools and specialist Agents from the current inventory when their documented behavior fits the scenario.",
  "For catalog capabilities keep exact identity, scope, consuming Agent and graph binding; do not invent inventory matches.",
  "When the scenario needs a capability absent from inventory, author a complete executable managed resource where supported.",
  "Permissions are authoritative, last matching rule wins: deny * first, then scenario-specific allow/ask rules; preserve requested path restrictions and unrelated rules.",
  "A new task requiring file creation is a permission change request, not a body-only wording change.",
  "Delegated children need their own capability permissions; parent permissions do not propagate.",
].join(" ");

const versions = {
  "workflow-agent-writer": "2.0.4",
  "workflow-generator": "2.0.5",
  "workflow-updater": "2.0.4",
  "workflow-node-prompt-writer": "2.0.2",
};
const manifest = JSON.parse(await readFile("workflows/manifest.json", "utf8"));
for (const [id, version] of Object.entries(versions)) {
  const path = `workflows/${id}.json`;
  const workflow = JSON.parse(await readFile(path, "utf8"));
  if (workflow.version === version) continue;
  workflow.version = version;
  const rename = new Map();
  for (const node of workflow.nodes) {
    if (node.data?.mode !== "managed" || typeof node.data.content !== "string") continue;
    let content = node.data.content;
    if (node.type === "resource.agent" && id !== "workflow-node-prompt-writer") {
      content = content
        .replaceAll("其後只可依 exact direct capability edges 授權 Tool、Skill 與已選 MCP tools", "其後依情境加入 native V2 操作的 scoped permissions；catalog Tool、Skill 與已選 MCP tools 依 exact direct capability edges 授權")
        .replaceAll("不得增加 `ask`、自動補權、重排或擴大 permissions。", "依情境授予 allow 或 ask；不得重排既有規則或擴大未要求的權限。")
        .replaceAll("之後只加入 final graph 明確綁定的 exact Tool／Skill／MCP capabilities", "之後加入情境需要的 native 操作 scoped permissions，以及 final graph 明確綁定的 exact Tool／Skill／MCP capabilities")
        .replaceAll("每個 child 所需的 read、write、MCP、Skill、Tool capability 必須以 capability -> capability edge 直接連到實際 consumer Agent。", "每個 child 所需的 native read/edit 操作以自己的 scoped permissions 授權；MCP、Skill、Tool catalog capability 以 capability -> capability edge 連到實際 consumer Agent。")
        .replaceAll("每個新增 managed Agent content 必須包含 error_log_recent；tools 的 \"*\" 必須是 false，且 permission 的 error_log_recent 必須是 allow。", "每個新增 managed Agent 使用 native V2 ordered permissions 明確 allow error_log_recent。");
      content += `\n\n${contract}\n`;
    }
    if (node.type === "resource.tool") {
      const marker = '    if (!expected.has(`${rule.action}|${rule.resource}`)) return `Agent permissions cannot allow unconnected capability';
      if (content.includes(marker)) content = content.replace(marker, `    if (${native}.includes(rule.action)) continue;\n${marker}`);
      const generatorMarker = "      if (rule.action === 'subagent') continue;";
      if (content.includes(generatorMarker)) content = content.replace(generatorMarker, `${generatorMarker}\n      if (${native}.includes(rule.action)) continue;`);
    }
    if (content === node.data.content) continue;
    const old = node.data.name;
    const name = `${old}-scenario-${version.replaceAll(".", "-")}`;
    rename.set(old, name);
    node.data.name = name;
    node.data.content = content;
  }
  // Changing an Agent identity also changes command and delegation references.
  let serialized = JSON.stringify(workflow, null, 2);
  for (const [old, name] of rename) {
    serialized = serialized.replaceAll(old, name).replaceAll(`${name}-scenario-${version.replaceAll(".", "-")}`, name);
  }
  serialized += "\n";
  await writeFile(path, serialized);
  const entry = manifest.workflows.find((entry) => entry.id === id);
  entry.version = version;
  entry.sha256 = createHash("sha256").update(serialized).digest("hex");
}
await writeFile("workflows/manifest.json", JSON.stringify(manifest, null, 2) + "\n");
