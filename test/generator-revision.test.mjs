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

test("released generator inventory ignores negative constraints and diagnostic name fragments", async () => {
  const source = await loadSource(ROOT);
  const workflow = source.workflows.find((entry) => entry.id === "workflow-generator");
  const node = workflow.nodes.find((entry) => entry.type === "resource.tool" && entry.data.name.startsWith("workflow-resource-inventory-"));
  const tool = (await import(`data:text/javascript;base64,${Buffer.from(node.data.content).toString("base64")}`)).default;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({
    project: "test",
    resources: {
      agents: [], mcp: [],
      tools: ["error_log_recent", "git_log", "git_diff", "read", "edit", "write", "subagent", "browser_preview", "opencode_read_mcp_resource", "browser_click", "browser_files_list"].map((name) => ({ name, scope: "global" })),
      skills: [{ name: "report", scope: "global" }, { name: "browser", scope: "global" }, { name: "resource-authoring", scope: "global" }],
    },
  });
  try {
    const result = await tool.execute({
      project: "test",
      request: "Only error_log_recent is needed. No browser, files, MCP, skills or delegation are needed. Every managed resource must contain a Resource Artifact.",
    }, { sessionID: "test-generator" });
    assert.deepEqual(JSON.parse(result.content).requiredMatches, []);
    const review = await tool.execute({
      project: "test",
      request: "Review the PR diff supplied in the message. Report defects with file and line. Only the fixed error_log_recent diagnostic capability is needed.",
    }, { sessionID: "review-generator" });
    assert.deepEqual(JSON.parse(review.content).requiredMatches, []);
    const html = await tool.execute({
      project: "test",
      request: "Create a CMS HTML preview. A PM primary Agent delegates to a UI designer subagent. The designer uses native edit and read scoped to *.html. Every managed resource includes a complete Artifact. Use only necessary inventory resources.",
    }, { sessionID: "html-generator" });
    assert.deepEqual(JSON.parse(html.content).requiredMatches, [],
      "native operations and deliverable words must not fabricate required catalog tools");
    const explicit = await tool.execute({
      project: "test", request: "Use the browser_preview tool to inspect the CMS preview.",
    }, { sessionID: "preview-generator" });
    assert.ok(JSON.parse(explicit.content).requiredMatches.some((entry) => entry.name === "browser_preview"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});
