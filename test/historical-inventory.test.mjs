import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { loadSourceAtCommit, createReleaseArtifacts } from "../src/release-assets.mjs";
import { ROOT } from "./helpers.mjs";

test("release inventory loads eleven active workflows without reading retired Prompt Writer files", async () => {
  const source = await loadSourceAtCommit(ROOT, "fixture", async (_commit, path) => {
    assert.notEqual(path, "workflows/workflow-node-prompt-writer.json");
    const bytes = await readFile(join(ROOT, path));
    return bytes;
  });
  assert.equal(source.workflows.length, 11);
  const artifact = createReleaseArtifacts(source, `system-skills-${source.skillsManifest.version}`, "a".repeat(40));
  assert.equal(artifact.id, "system-skills");
  assert.ok(artifact.payload.bytes.length > 0);
});
