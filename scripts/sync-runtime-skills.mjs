#!/usr/bin/env node
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";

const sources = [
  { id: "find-skills", repository: "vercel-labs/skills", directory: "skills/find-skills", license: "LICENSE" },
  { id: "skill-creator", repository: "anthropics/skills", directory: "skills/skill-creator" },
];
async function download(url, json = false) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Skill asset download failed (${response.status})`);
  return json ? response.json() : Buffer.from(await response.arrayBuffer());
}
const skills = [];
for (const source of sources) {
  const tree = await download(`https://api.github.com/repos/${source.repository}/git/trees/main?recursive=1`, true);
  if (tree.truncated) throw new Error("Incomplete upstream source tree");
  const entries = tree.tree.filter(entry => entry.type === "blob" && entry.path.startsWith(`${source.directory}/`));
  if (source.license) {
    const license = tree.tree.find(entry => entry.path === source.license);
    if (!license) throw new Error(`Missing license for ${source.id}`);
    entries.push(license);
  }
  const files = [];
  for (const entry of entries) {
    if (!["100644", "100755"].includes(entry.mode)) throw new Error("Skill assets must be regular files");
    const path = entry.path === source.license ? "LICENSE" : entry.path.slice(source.directory.length + 1);
    let bytes = await download(`https://raw.githubusercontent.com/${source.repository}/${tree.sha}/${entry.path}`);
    if (source.id === "find-skills" && path === "SKILL.md") {
      bytes = Buffer.from(bytes.toString("utf8")
        .replaceAll("npx skills add <owner/repo@skill> -g -y", "npx skills add <owner/repo@skill> -y")
        .replaceAll("The `-g` flag installs globally (user-level) and `-y` skips confirmation prompts.", "Run from the target Project root. Do not install globally; `-y` only skips confirmation prompts."));
    }
    files.push({ path, encoding: "base64", content: bytes.toString("base64"), size: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"), executable: entry.mode === "100755" });
  }
  if (!files.some(file => file.path === "SKILL.md")) throw new Error(`Missing ${source.id}/SKILL.md`);
  skills.push({ id: source.id, repository: source.repository, commit: tree.sha, files });
}
await writeFile(new URL("../runtime-skills.json", import.meta.url),
  `${JSON.stringify({ schemaVersion: "agent-system.runtime-skills.v1", skills }, null, 2)}\n`);
console.log(JSON.stringify({ skills: skills.map(skill => ({ id: skill.id, files: skill.files.length })) }));
