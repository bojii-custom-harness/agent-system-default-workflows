import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateWorkflow } from "../src/validators/workflow.mjs";

test("source rejects registry identities that the runtime cannot publish", async () => {
  const source = JSON.parse(await readFile(new URL("../workflows/workflow-generator.json", import.meta.url), "utf8"));
  for (const name of ["a".repeat(101), "../outside", ".", "..", "CON", "trailing."]) {
    const workflow = structuredClone(source);
    workflow.nodes[1].data.name = name;
    assert.throws(() => validateWorkflow(workflow), { code: "WORKFLOW_RESOURCE_NAME_INVALID" });
  }
  const boundary = structuredClone(source);
  boundary.nodes[1].data.name = "a".repeat(100);
  assert.doesNotThrow(() => validateWorkflow(boundary));
});
