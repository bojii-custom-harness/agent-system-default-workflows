import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { ACTIVE_WORKFLOW_IDS as WORKFLOW_IDS } from "../src/constants.mjs";

for (const id of WORKFLOW_IDS) {
  test(`${id} uses native V2 Agent permissions and delegation instructions`, async () => {
    const workflow = JSON.parse(await readFile(new URL(`../workflows/${id}.json`, import.meta.url), "utf8"));
    for (const node of workflow.nodes.filter((node) => node.type === "resource.agent" && node.data.mode === "managed")) {
      const frontmatter = node.data.content.match(/^---\n([\s\S]*?)\n---/)?.[1];
      assert.ok(frontmatter, node.id);
      assert.match(frontmatter, /^permissions:\n/m);
      assert.doesNotMatch(frontmatter, /^(?:permission|tools|prompt|disable):/m);
      assert.doesNotMatch(frontmatter, /action: (?:task|bash|write|patch|apply_patch)\s*$/m);
      assert.doesNotMatch(node.data.content, /subagent_type|呼叫\s*`?task`?\s*工具|透過\s*`task`\s*工具/);
      assert.doesNotMatch(node.data.content, /必須有恰好一個\s*`<task_result>`|Agent需有matching name\/mode/);
      assert.doesNotMatch(node.data.content, /permission 的 "\*": deny/);
      if (id === "workflow-generator") {
        assert.doesNotMatch(node.data.content, /permissionWildcard|permissionRequired|permission map 的 wildcard|Agent permission wildcard|entry frontmatter 的未加引號 `name`|managed Agent name 與 frontmatter name/);
        assert.doesNotMatch(node.data.content, /project-scoped (?:reference Tool `error_log_recent`|`error_log_recent` reference|resource.tool `error_log_recent`)/);
      }
      assert.doesNotMatch(node.data.content, /calling\s+`?skill`?\s+with\s+`?\{\s*"name"|skill tool with name plugin-discovery|skill 工具並使用 `name:/);
    }
    for (const value of Object.values(workflow.variables ?? {})) {
      if (typeof value === "string") assert.doesNotMatch(value, /subagent_type|透過\s*`task`\s*工具/);
    }
  });
}
