import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { loadSource, validateSourceManifests } from "../src/source.mjs";
import { ROOT } from "./helpers.mjs";

test("reviewed generator revision cannot be relabelled as baseline or changed by a version bump", async () => {
  const source = await loadSource(ROOT);
  for (const change of [
    (workflow) => { workflow.version = "2.0.0"; },
    (workflow) => { workflow.version = "2.0.2"; workflow.description = "unreviewed contents"; },
  ]) {
    const workflows = structuredClone(source.workflows);
    const workflow = workflows.find((entry) => entry.id === "workflow-generator");
    change(workflow);
    const bytes = Buffer.from(`${JSON.stringify(workflow, null, 2)}\n`);
    const workflowFiles = new Map(source.workflowFiles);
    workflowFiles.set(workflow.id, bytes);
    const workflowManifest = structuredClone(source.workflowManifest);
    const item = workflowManifest.workflows.find((entry) => entry.id === workflow.id);
    item.version = workflow.version;
    item.sha256 = createHash("sha256").update(bytes).digest("hex");
    assert.throws(() => validateSourceManifests({ ...source, workflows, workflowFiles, workflowManifest }),
      (error) => error.code === "WORKFLOW_SOURCE_DRIFT");
  }
});

test("rewritten authoring definitions use shared backend tools without legacy stages or embedded validators", async () => {
  const source = await loadSource(ROOT);
  for (const id of source.workflows.map((workflow) => workflow.id).filter((id) => id !== "workflow-agent-bot-config")) {
    const workflow = source.workflows.find((entry) => entry.id === id);
    assert.equal(workflow.metadata.authoringContract, "native-files-v1");
    assert.equal(workflow.nodes.filter((node) => node.type === "resource.agent").length, 1);
    assert.equal(workflow.edges.some((edge) => edge.kind === "delegation"), false);
    const tools = workflow.nodes.filter((node) => node.type === "resource.tool");
    assert.deepEqual(tools.map((node) => node.data.name).sort(), [
      "error_log_recent", "workflow-authoring-inventory-v3", "workflow-system-context",
       "webfetch", "websearch",
       ...(id === "workflow-plugin-finder" ? ["find-plugin-import-v3", "find-plugin-register", "find-plugin-parameters-v2"] : []),
       ...(id === "workflow-skill-finder" ? ["find-skill-install", "find-skill-register-node"] : []),
    ].sort());
    assert.ok(tools.every((node) => node.data.mode === "reference" && node.data.content === undefined));
    assert.doesNotMatch(JSON.stringify(workflow), /terminalRecovery|graph-architect|inventory-resolver|artifact-writer|frontmatterNativeV2Rules/);
  }
});
