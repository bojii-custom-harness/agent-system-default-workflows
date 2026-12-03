import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

test("Plugin Finder authorizes actual import and enumerates catalog-backed child resources", async () => {
  const workflow = JSON.parse(await readFile(new URL("../workflows/workflow-plugin-finder.json", import.meta.url), "utf8"));
  const agent = workflow.nodes.find((node) => node.type === "resource.agent");
  const skill = workflow.nodes.find((node) => node.type === "resource.skill");
  assert.equal(skill.data.name, "plugin-install-discovery");
  assert.ok(agent.data.content.includes("resource: plugin-install-discovery"));
  assert.ok(agent.data.content.includes("Load the plugin-install-discovery Skill"));
  assert.ok(!skill.data.content.includes("name: native-resource-authoring"));
  for (const name of ["find-plugin-import-v3", "find-plugin-register", "find-plugin-parameters-v2"]) {
    const tool = workflow.nodes.find((node) => node.type === "resource.tool" && node.data.name === name);
    assert.ok(tool, name);
    assert.ok(workflow.edges.some((edge) => edge.source === tool.id && edge.target === agent.id));
    assert.ok(agent.data.content.includes(`action: ${name}\n    resource: "*"\n    effect: allow`));
  }
  assert.ok(!agent.data.content.includes("install packages, modify Main config"));
  for (const text of ["git+https", "runtimeEvidence", "workflow.yaml", "pluginName", "Skills, Agents, Tools, MCP"]) {
    assert.ok(skill.data.content.includes(text), text);
  }
});
