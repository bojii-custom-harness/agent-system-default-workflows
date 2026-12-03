import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

test("Agent Writer accepts scoped native HTML operations and rejects invented catalog tools", async () => {
  const workflow = JSON.parse(await readFile(new URL("../workflows/workflow-agent-writer.json", import.meta.url), "utf8"));
  const source = workflow.nodes.find((node) => node.id === "output-guard").data.content;
  const guard = (await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`)).default;
  const base = "---\ndescription: HTML designer\nmode: primary\npermissions:\n  - action: \"*\"\n    resource: \"*\"\n    effect: deny\n  - action: error_log_recent\n    resource: \"*\"\n    effect: allow\n";
  const candidate = {
    schemaVersion: "agent-system.workflow.v3", id: "html-design", scope: "project", project: "cms",
    nodes: [
      { id: "entry", type: "resource.command", data: { mode: "managed", name: "html-entry", scope: "project", content: "---\ndescription: HTML\nagent: designer\n---\n$ARGUMENTS\n" } },
      { id: "agent", type: "resource.agent", data: { mode: "managed", name: "designer", scope: "project", content: "" } },
      { id: "error", type: "resource.tool", data: { mode: "reference", name: "error_log_recent", scope: "global" } },
    ],
    edges: [
      { id: "entry-agent", source: "entry", target: "agent", kind: "capability", sourceHandle: "capability", targetHandle: "agent" },
      { id: "error-agent", source: "error", target: "agent", kind: "capability", sourceHandle: "capability", targetHandle: "capability" },
    ],
  };
  for (const [action, accepted] of [["edit", true], ["read", true], ["shell", true], ["write", false], ["invented_plugin_tool", false]]) {
    const content = `${base}  - action: ${action}\n    resource: "*.html"\n    effect: allow\n---\nCreate HTML. When an error occurs, call error_log_recent before returning a failure.\n`;
    const output = await guard.execute({
      resourceType: "agent", targetNodeID: "agent", project: "cms",
      workflowJson: JSON.stringify(candidate), request: "Create an HTML interface",
      resourceJson: JSON.stringify({ resourceType: "agent", resource: { name: "designer", scope: "project", content }, summary: "HTML", validation: { valid: true, errors: [], warnings: [] } }),
    }, { sessionID: "test-session" });
    const result = JSON.parse(output.content);
    if (accepted) assert.equal(result.resource?.content, content, output.content);
    else assert.ok(result.error, action);
  }
});

for (const id of ["workflow-generator", "workflow-agent-writer", "workflow-updater"]) {
  test(`${id} derives permissions from deliverables and preserves capability ownership`, async () => {
    const workflow = JSON.parse(await readFile(new URL(`../workflows/${id}.json`, import.meta.url), "utf8"));
    for (const node of workflow.nodes.filter((node) => node.type === "resource.agent" && node.data.mode === "managed")) {
      if (workflow.metadata?.authoringContract === "backend-v3") {
        assert.match(node.data.content, /Use edit for file creation\/modification and read for verification/);
        assert.match(node.data.content, /last matching rule wins/);
        assert.match(node.data.content, /Plugin is an installation\/contribution source, never a permission/);
        assert.match(node.data.content, /explicit non-empty selected toolNames/);
        assert.match(node.data.content, /child has its own permissions/);
        continue;
      }
      assert.match(node.data.content, /Scenario capability contract/);
      assert.match(node.data.content, /edit on the intended output paths and read for verification/);
      assert.match(node.data.content, /last matching rule wins/);
      assert.match(node.data.content, /exact identity, scope, consuming Agent and graph binding/);
      assert.doesNotMatch(node.data.content, /其後只可依 exact direct capability edges|之後只加入 final graph/);
    }
  });
}
