import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const readWorkflow = async (id) => JSON.parse(await readFile(new URL("workflows/" + id + ".json", root), "utf8"));

for (const id of ["workflow-generator", "workflow-updater"]) {
  test(id + " uses native Question for ambiguous Plugin resource selection", async () => {
    const workflow = await readWorkflow(id);
    const question = workflow.nodes.find((node) => node.id === "tool-question");
    const agent = workflow.nodes.find((node) => node.id === "author");
    const skill = workflow.nodes.find((node) => node.id === "authoring-skill");

    assert.equal(question?.type, "resource.tool");
    assert.deepEqual(question?.data, { mode: "reference", name: "question", scope: "global" });
    assert.ok(workflow.edges.some((edge) => edge.source === "tool-question" && edge.target === "author" && edge.kind === "capability"));
    assert.match(agent?.data.content ?? "", /pluginName/);
    assert.match(agent?.data.content ?? "", /question/);
    assert.match(agent?.data.content ?? "", /option/);
    assert.match(agent?.data.content ?? "", /Action/);
    assert.match(skill?.data.content ?? "", /pluginName/);
    assert.match(skill?.data.content ?? "", /question/);
    assert.ok(["4.0.3", "4.0.4"].includes(workflow.version));
  });
}
