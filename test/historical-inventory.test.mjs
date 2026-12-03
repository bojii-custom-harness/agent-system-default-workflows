import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { loadSourceAtCommit, createReleaseArtifacts } from "../src/release-assets.mjs";
import { ROOT } from "./helpers.mjs";

test("historical release inventories remain readable without newly introduced workflow files", async () => {
  const source = await loadSourceAtCommit(ROOT, "fixture", async (_commit, path) => {
    assert.notEqual(path, "workflows/workflow-agent-bot-config.json");
    const bytes = await readFile(join(ROOT, path));
    if (path === "source.json") {
      return Buffer.from(JSON.stringify({ ...JSON.parse(bytes), workflowCount: 11 }));
    }
    if (path === "workflows/manifest.json") {
      const manifest = JSON.parse(bytes);
      manifest.workflows = manifest.workflows.filter((item) => item.id !== "workflow-agent-bot-config");
      return Buffer.from(JSON.stringify(manifest));
    }
    return bytes;
  });
  assert.equal(source.workflows.length, 11);
  const artifact = createReleaseArtifacts(source, `system-skills-${source.skillsManifest.version}`, "a".repeat(40));
  assert.equal(artifact.id, "system-skills");
  assert.ok(artifact.payload.bytes.length > 0);
});
