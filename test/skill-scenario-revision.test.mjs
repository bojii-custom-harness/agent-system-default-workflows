import assert from "node:assert/strict";
import test from "node:test";
import { loadSource, validateSourceManifests } from "../src/source.mjs";
import { ROOT } from "./helpers.mjs";

test("reviewed scenario Skill revision remains fingerprinted and cannot be relabelled as an older release", async () => {
  const source = await loadSource(ROOT);
  for (const id of ["workflow-assembly", "resource-authoring"]) {
    const changed = {
      ...source,
      skillFiles: { ...source.skillFiles, [id]: Buffer.from(source.skillFiles[id].toString().replace("native `edit`", "native `shell`")) },
    };
    assert.throws(() => validateSourceManifests(changed), { code: "SYSTEM_SKILL_SOURCE_DRIFT" });
  }
  const older = {
    ...source,
    skillsManifest: { ...source.skillsManifest, version: "2.0.0" },
    skillFiles: Object.fromEntries(Object.entries(source.skillFiles).map(([id, bytes]) => [
      id, Buffer.from(bytes.toString().replace("2.0.1", "2.0.0")),
    ])),
  };
  assert.throws(() => validateSourceManifests(older), { code: "SYSTEM_SKILL_SOURCE_DRIFT" });
});
