import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

for (const id of ["workflow-generator", "workflow-agent-writer", "workflow-updater"]) {
  test(`${id} authors scenario permissions in native files while backend owns the graph`, async () => {
    const workflow = JSON.parse(await readFile(new URL(`../workflows/${id}.json`, import.meta.url), "utf8"));
    assert.equal(workflow.metadata.authoringContract, "native-files-v1");
    assert.equal(workflow.nodes.some((node) => node.id === "output-guard"), false);
    const skill = workflow.nodes.find((node) => node.type === "resource.skill" && node.data.name === "native-resource-authoring");
    assert.ok(skill, "authoring Skill must be deployed as a real resource");
    assert.match(skill.data.content, /https:\/\/opencode.ai\/zht\/docs\/agents\//);
    assert.match(skill.data.content, /\npermissions:\n/);
    assert.ok(workflow.edges.some((edge) => edge.source === skill.id && edge.target === "author"));
    for (const name of ["webfetch", "websearch"]) {
      const tool = workflow.nodes.find((node) => node.type === "resource.tool" && node.data.name === name);
      assert.ok(tool);
      assert.ok(workflow.edges.some((edge) => edge.source === tool.id && edge.target === "author"));
    }
    for (const node of workflow.nodes.filter((node) => node.type === "resource.agent")) {
      assert.match(node.data.content, /action: skill\n    resource: native-resource-authoring\n    effect: allow/);
      assert.match(node.data.content, /Load the native-resource-authoring Skill/);
      assert.match(node.data.content, /For HTML delivery grant edit and read/);
      assert.match(node.data.content, /last-match-wins/);
      assert.match(node.data.content, /Every effective allow\/ask becomes a backend-resolved graph/);
      assert.match(node.data.content, /without expanding its resource scope/);
      assert.match(node.data.content, /preserving pluginName/);
      assert.match(node.data.content, /verified tool names and permissions/);
      assert.match(node.data.content, /subagent with an exact child ID/);
      assert.match(node.data.content, /not a Workflow JSON object, resource envelope or JSON patch/);
      assert.match(node.data.content, /mcp\.servers/);
      assert.match(node.data.content, /Local Plugin code and\nMCP server implementations are outside/);
    }
  });
}
