import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("published runtime Skill JSON includes complete verified files and upstream licenses", async () => {
  const bundle = JSON.parse(await readFile(new URL("../runtime-skills.json", import.meta.url)));
  assert.equal(bundle.schemaVersion, "agent-system.runtime-skills.v1");
  assert.deepEqual(bundle.skills.map(skill => skill.id), ["find-skills", "skill-creator"]);
  for (const skill of bundle.skills) {
    assert.match(skill.commit, /^[a-f0-9]{40}$/);
    assert.ok(skill.files.some(file => file.path === "SKILL.md"));
    assert.ok(skill.files.some(file => file.path.startsWith("LICENSE")));
    for (const file of skill.files) {
      const bytes = Buffer.from(file.content, "base64");
      assert.equal(bytes.length, file.size);
      assert.equal(createHash("sha256").update(bytes).digest("hex"), file.sha256);
      assert.ok(!file.path.split("/").some(part => part === ".." || part === ""));
    }
  }
  assert.ok(bundle.skills[1].files.some(file => file.path === "scripts/quick_validate.py"));
});
