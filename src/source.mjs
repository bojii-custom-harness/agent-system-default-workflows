import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { ContractError } from "./errors.mjs";
import { ACTIVE_WORKFLOW_IDS, CONTENT_VERSION, SOURCE_BASELINE_CANONICAL_SHA256, SOURCE_BASELINE_SCHEMA, SOURCE_MANIFEST_SCHEMA, SYSTEM_SKILL_IDS, WORKFLOW_IDS, WORKFLOW_MANIFEST_SCHEMA } from "./constants.mjs";
import { compareSemVer, parseSemVer } from "./semver.mjs";
import { restoreSourceSkillVersion, validateSkillsManifest } from "./validators/system-skills.mjs";
import { validateWorkflow } from "./validators/workflow.mjs";

const HEX_SHA256 = /^[0-9a-f]{64}$/;
// New products have their own reviewed baseline; the historical import stays immutable.
const ADDITIONAL_WORKFLOW_BASELINES = [{
  id: "workflow-agent-bot-config",
  uuid: "00000000-0000-4000-8000-000000000014",
  sourceVersion: "1.0.0",
  canonicalSha256: "68825e078b99e274dc2659ff455bc840b49654e3790bd1137102572ae51513ee",
}, {
  id: "workflow-mcp-finder",
  uuid: "00000000-0000-4000-8000-000000000015",
  sourceVersion: "1.0.0",
  canonicalSha256: "656b97d18310d5bee40ac1e143c12e8d88793d87fb254f34184000092fe4ba5b",
}];
// Reviewed post-baseline source revisions. Keep the original baseline immutable;
// a version bump alone never authorizes arbitrary content changes.
const REVIEWED_WORKFLOW_REVISIONS = {
  "workflow-generator": [{
    minimumVersion: "2.0.1",
    canonicalSha256: "3a43389f76086e341f6b8efa96a33d151bc03f00150bfd190ed05076d3a76b8b",
  }, {
    minimumVersion: "2.0.2",
      canonicalSha256: "9bfe27c17c947664496bf86aa5796a9f4f84dcac6aed967279597a3d97766b4b",
  }, {
    minimumVersion: "2.0.3",
    canonicalSha256: "93f7c66a3e56ae7ec26561b1dfde0549b7cf1ca4cb92d68348c710c322807369",
  }, {
    minimumVersion: "2.0.4",
    canonicalSha256: "a397c12b39a119c17c9b8f660b0d5d1eb7f2499e88e6212419d5ca0668506206",
  }, {
    minimumVersion: "2.0.5",
    canonicalSha256: "6ad2fc3a96667d31870c1763161e9031d4e1577b2cc49a3a1527a8a7046de405",
  }, {
    minimumVersion: "2.0.6",
    canonicalSha256: "974a1e88e5e778ef139ed1780ed949e90fb99b133600166978b42cc829c8893b",
  }, {
    minimumVersion: "2.0.7",
    canonicalSha256: "93b162ae403fa0518677b52ead183756e14143213648c4a203fa1da3b7f68438",
  }, {
    minimumVersion: "2.0.8",
    canonicalSha256: "2dd6f6cd61f33500a7a85921811633938ca3a70bb2bdc7fb7d5288122bec2337",
  }, {
    minimumVersion: "3.0.0",
    canonicalSha256: "8c77cc053446b63aedae14e724649938f4cc481f66722095e78860241b9a7b7d",
  }],
  "workflow-agent-writer": [
    { minimumVersion: "2.0.1", canonicalSha256: "a25352567805c3bf21a9420bb04b890fd07fc11bb7d4c9b7026e195b4a518988" },
    { minimumVersion: "2.0.2", canonicalSha256: "2f31f8ec67b16a866b3774779f5be7530aa0d42f195d398c933e224c3ce30e07" },
    { minimumVersion: "2.0.3", canonicalSha256: "33e8afbefdf44851817bec8aed215a158a58545471f44935a74e8004f78ffa66" },
    { minimumVersion: "2.0.4", canonicalSha256: "ebe80d9fd77e527f0b9597fe6b43fec5f7efbbf85f00c1430cf5d34ffbe42833" },
    { minimumVersion: "2.0.5", canonicalSha256: "f30568962c73a2aef23da8f53b05e196241588d7a67b3b93faa29bb59e864552" },
  ],
  "workflow-command-writer": { minimumVersion: "2.0.1", canonicalSha256: "884041b73dffba8544769c674f7bb773f2700f04b4ae4ee0a856e7711fdaafce" },
  "workflow-file-preview-editor": { minimumVersion: "2.0.1", canonicalSha256: "7e0955947cbc8ad647fbdac1388a0f707ac1e4f1e3714617e8afa9d2a372d53e" },
  "workflow-node-prompt-writer": [
    { minimumVersion: "2.0.1", canonicalSha256: "c848d46fa219b451dd5bd834c93ff563ac70db22cd6eed4f6a305ec9155ad60b" },
    { minimumVersion: "2.0.2", canonicalSha256: "5471313328b060629dce3e507aeb695cfdc80e3d2652f24b7d8f15e9f062594d" },
    { minimumVersion: "2.0.3", canonicalSha256: "e3d606fb74d5c3d84d7d91f75e413ae98c4078ad0149857f2be107cc04612501" },
  ],
  "workflow-plugin-finder": { minimumVersion: "2.0.1", canonicalSha256: "1980a39b5607069ab58974e6f209b05a56ae4df76e9a74cead65528d1782aaab" },
  "workflow-skill-creator": { minimumVersion: "2.0.1", canonicalSha256: "35157cbcd004e91d061460c4685a28284fbc1f632f50a5077b25dcaadbf5740b" },
  "workflow-skill-finder": { minimumVersion: "2.0.1", canonicalSha256: "6767f3e131af0c333156f30be18c805295a819b6701e3f2b46da5575f36a0a50" },
  "workflow-skill-writer": { minimumVersion: "2.0.1", canonicalSha256: "83121dab1885cfe56b3acc19f9cdf6267e03423c598c5c31aaf11e24c6404a3c" },
  "workflow-tool-writer": { minimumVersion: "2.0.1", canonicalSha256: "7f4803d6d3adbfd414b45943f4b712b66b3bc84f33a99d5596be3c69ecab30be" },
  "workflow-updater": [
    { minimumVersion: "2.0.1", canonicalSha256: "f68c0425641e506e3faa0dfe4d187fb60b5461d4445515b1651dd6229b6fdbf5" },
    { minimumVersion: "2.0.2", canonicalSha256: "3e1e789044c9329afd25e28d50510e50cd6e5f90ce7b1c0455428c3ee7b36262" },
    { minimumVersion: "2.0.3", canonicalSha256: "b1f5930a1665f0fac5f042f0b8e81e33e973d8d082e986f2e42e07e7ba39c37d" },
    { minimumVersion: "2.0.4", canonicalSha256: "e6089e9d69a43fc78f5f85b89ecf1429b89797580e151f1c1e95b297c32f2e6f" },
    { minimumVersion: "2.0.5", canonicalSha256: "7a942411ebac12edfe64b142d06b7251d565656af98546a757acd9da72992734" },
    { minimumVersion: "2.0.6", canonicalSha256: "c4be31ec81596d9b5874f996a1cefb62ca1f1c42344f404a25d8cf7474a23872" },
    { minimumVersion: "3.0.0", canonicalSha256: "5bf58564ac87806a64d3c5226dea827743428cc99acea7d8200d47e548519202" },
  ],
};

const NATIVE_FILE_WORKFLOW_REVISIONS = {
  "workflow-agent-writer": "65d165abea414e4cda03386f0d622ffe033549e211a9a81a257a1a84c0649dd4",
  "workflow-command-writer": "aa624fefe9cef8f9a7a62bff3dd25535aba7f206e929ed4e8725cab2a7e06c58",
  "workflow-file-preview-editor": "8fb673f1b24edf91a00f7df9acf01966db91ed35be2a825419346e9258dc4e61",
  "workflow-generator": "1d0560d0688a136685f687f79ea02ec6cce6db5b5960a97cbe0abbf99fed3856",
  "workflow-node-prompt-writer": "44874f4c3b76b6083d3b5b8211ad8147a1206ebf4e2c2874200f7750b77753fa",
  "workflow-plugin-finder": "3563c0fcca07137e5adf9b735de9ad9b39662baf7b7b21d1e127318fc9a7110c",
  "workflow-skill-creator": "ad5038a295428775c83f609e63fd8ed6ec69bd3c5d9fa75ae917dd1fc1dbf283",
  "workflow-skill-finder": "5fce7554cf6561180b99d3a102808181ede17155fcec90573ed19154d2e26d77",
  "workflow-skill-writer": "2b28c71923205b0e6ef3503a13fd3d41628f3d56bed72de1f0ae064e379e73ec",
  "workflow-tool-writer": "3880e612781876d01b80c7b6abaab4bb87f641dabd4149372f7a02d84e9cde74",
  "workflow-updater": "5fcfbcb4de6c9f614237710e97eafdb5cdd7108167a39e75a18271a2f3f6c8fb",
};
for (const [id, canonicalSha256] of Object.entries(NATIVE_FILE_WORKFLOW_REVISIONS)) {
  const previous = REVIEWED_WORKFLOW_REVISIONS[id];
  REVIEWED_WORKFLOW_REVISIONS[id] = [...(Array.isArray(previous) ? previous : [previous]),
    { minimumVersion: "4.0.0", canonicalSha256 }];
}

const NATIVE_SKILL_WORKFLOW_REVISIONS = {
  "workflow-agent-writer": "ab21a7df51ee639001fbd12876241fdf23bb2a66718e1b65b2537d1b3e788d7e",
  "workflow-command-writer": "f808e53bde48d683eee58c0c42b64eb94054f1ad5e16e9ab967dfdf47682cb4f",
  "workflow-file-preview-editor": "ceb332eaa93a181acd36b485301f7d25489387ae51549c4459af48207a560a80",
  "workflow-generator": "1a5be918410a9b485bb086e11008c6836d6acd4b9ce311bfde79240f3398d243",
  "workflow-node-prompt-writer": "369a531749ed16603d14e2fdcc4aa0812b995de7e6b8420f37d61d66c63523b1",
  "workflow-plugin-finder": "080251341770d280c0625eb7319b84f1e699a5beef2d13343e48699f48911d28",
  "workflow-skill-creator": "6804c7f2944abd1ecf6c3843fd3323d91604997baac62db2625aa28090b67daa",
  "workflow-skill-finder": "0988595e01aa1b088df2dded4208f5388f4f94c9b2e72a24e7324c69a5cb12f2",
  "workflow-skill-writer": "63aea38b0ea88f35db3a954fcf84efd0346e1bbe35e46d7d7abfff663529b013",
  "workflow-tool-writer": "e835faf2a38968ec5920d9cf09c0abe7ccbcf89baa0f4568b119eff717cab8a3",
  "workflow-updater": "83daf8001d7d3a9f32c465daa8391f34c85b425ab66f51b65d6731ec32f7228c",
};
for (const [id, canonicalSha256] of Object.entries(NATIVE_SKILL_WORKFLOW_REVISIONS)) {
  REVIEWED_WORKFLOW_REVISIONS[id].push({ minimumVersion: "4.0.1", canonicalSha256 });
}
REVIEWED_WORKFLOW_REVISIONS["workflow-updater"].push({
  minimumVersion: "4.0.2",
  canonicalSha256: "8f48ab9690c34d9e00bf39ea66569f6c6855a29b1a64d6d875edbbd2925c36b3",
});
REVIEWED_WORKFLOW_REVISIONS["workflow-generator"].push({
  minimumVersion: "4.0.2",
  canonicalSha256: "ad8a545e5f5867688148f4021fab807549425c273e1786b29c73b12826ff2a92",
});
REVIEWED_WORKFLOW_REVISIONS["workflow-updater"].push({
  minimumVersion: "4.0.3",
  canonicalSha256: "1c3748426c920704b941fecfa76402d512a3fae7b8c95fa10e808d8bb0dd06ed",
});
REVIEWED_WORKFLOW_REVISIONS["workflow-generator"].push({
  minimumVersion: "4.0.3",
  canonicalSha256: "21ee4d46f6f8702e8baea3bef1880414ee2b6869a285cfb8293d129140a4c8d0",
});
REVIEWED_WORKFLOW_REVISIONS["workflow-updater"].push({
  minimumVersion: "4.0.4",
  canonicalSha256: "48ee5e4c0c543bb55a5f9adbc1f609b7d8332716dfe11e79eb604f19a8ad83a2",
});

REVIEWED_WORKFLOW_REVISIONS["workflow-agent-writer"].push({
  minimumVersion: "4.0.2",
  canonicalSha256: "40a8c98bff713d7cbf7cea9c459fdb6ca754d93ac00c57b16bce7478ffbeafd3",
});

for (const [id, canonicalSha256] of Object.entries({
  "workflow-tool-writer": "2792b5dc91592690fd5b3bf9194360d5fd3c208d4188984593321255de69766a",
  "workflow-skill-writer": "a1e53c0f0e131c6c081086f24758cfcccbc6669624f64b47ef0ce11820c96f63",
  "workflow-skill-finder": "289499cd41125c13069da897d5735a7d680af4ce6a0815c02c86f940140f6240",
  "workflow-plugin-finder": "a9dda61aa886c17b2640073f97d12360cf94f266540d41999da6bb4b40193e5b",
})) {
  REVIEWED_WORKFLOW_REVISIONS[id].push({ minimumVersion: "4.0.2", canonicalSha256 });
}

REVIEWED_WORKFLOW_REVISIONS["workflow-plugin-finder"].push({
  minimumVersion: "4.0.3",
  canonicalSha256: "66fe089d3fb389fff5e3ea084f53ca2a7351aa71d328ebc1a42187d48b944de1",
});
REVIEWED_WORKFLOW_REVISIONS["workflow-plugin-finder"].push({
  minimumVersion: "4.0.4",
  canonicalSha256: "5333e6f963ab6bee3b0d08dbd5de8bd03d98094254c4321830848951937eb46e",
});
REVIEWED_WORKFLOW_REVISIONS["workflow-plugin-finder"].push({
  minimumVersion: "4.0.5",
  canonicalSha256: "b1526557b0e91ea802151bb3d062386f8fd4062ad588514f86d200f1e067d4ce",
});
REVIEWED_WORKFLOW_REVISIONS["workflow-skill-finder"].push({
  minimumVersion: "4.0.3",
  canonicalSha256: "1fc93e151be2ceb408cd0df286f41ca7a4858fc2caad4b755222fa561bb522fe",
});

const REVIEWED_SKILL_REVISIONS = {
  "workflow-assembly": {
    minimumVersion: "2.0.1",
    sha256: "e15f4f05aa749720d4edae0e1a0ecb84e39021e37afe8ffb2a41c19cc83b42ce",
  },
  "resource-authoring": {
    minimumVersion: "2.0.1",
    sha256: "9fda4d8e68ee0063283d0756b4cc6d9202030a2dc4bcece927b7f202be3d6610",
  },
};

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  return value;
}

function canonicalHash(value) {
  return sha256(Buffer.from(JSON.stringify(canonical(value)), "utf8"));
}

async function jsonFile(path) {
  const bytes = await readFile(path);
  try {
    return { bytes, value: JSON.parse(bytes.toString("utf8")) };
  } catch {
    throw new ContractError("SOURCE_JSON_INVALID", `${path} must contain valid UTF-8 JSON.`);
  }
}

export async function loadSource(rootPath) {
  const root = resolve(rootPath);
  const workflowDirectory = join(root, "workflows");
  const workflowFileNames = (await readdir(workflowDirectory, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json") && entry.name !== "manifest.json")
    .map((entry) => entry.name)
    .sort();
  const expectedFiles = [...ACTIVE_WORKFLOW_IDS].map((id) => `${id}.json`).sort();
  if (JSON.stringify(workflowFileNames) !== JSON.stringify(expectedFiles)) {
    throw new ContractError("WORKFLOW_INVENTORY_INVALID", `Source must contain exactly the ${WORKFLOW_IDS.length} approved Workflow JSON files.`);
  }
  const workflowFiles = new Map();
  const workflows = [];
  const uuids = new Set();
  for (const id of ACTIVE_WORKFLOW_IDS) {
    const { bytes, value } = await jsonFile(join(workflowDirectory, `${id}.json`));
    validateWorkflow(value, id);
    if (!parseSemVer(value.version)) throw new ContractError("WORKFLOW_CONTENT_VERSION_INVALID", `${id} must declare a valid independent SemVer version.`);
    if (uuids.has(value.uuid)) throw new ContractError("WORKFLOW_UUID_DUPLICATE", `${id} duplicates another Workflow UUID.`);
    uuids.add(value.uuid);
    workflowFiles.set(id, bytes);
    workflows.push(value);
  }

  const systemSkillsRoot = join(root, "system-skills");
  const skillDirectoryNames = (await readdir(systemSkillsRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  if (JSON.stringify(skillDirectoryNames) !== JSON.stringify([...SYSTEM_SKILL_IDS].sort())) {
    throw new ContractError("SYSTEM_SKILL_INVENTORY_INVALID", "Source must contain exactly the three approved product System Skill directories.");
  }
  const skillFiles = {};
  for (const id of SYSTEM_SKILL_IDS) skillFiles[id] = await readFile(join(systemSkillsRoot, id, "SKILL.md"));
  const { bytes: skillManifestBytes, value: skillsManifest } = await jsonFile(join(systemSkillsRoot, "manifest.json"));
  validateSkillsManifest(skillsManifest, skillFiles);

  const { value: sourceManifest } = await jsonFile(join(root, "source.json"));
  const { value: baseline } = await jsonFile(join(root, "source-baseline.json"));
  const { value: workflowManifest } = await jsonFile(join(workflowDirectory, "manifest.json"));
  validateSourceManifests({ sourceManifest, baseline, workflowManifest, workflows, workflowFiles, skillFiles, skillsManifest, skillManifestBytes });

  return { root, workflows, workflowFiles, skillsManifest, skillManifestBytes, skillFiles, sourceManifest, baseline, workflowManifest };
}

export function validateSourceManifests({ sourceManifest, baseline, workflowManifest, workflows, workflowFiles, skillFiles, skillsManifest }, { historical = false } = {}) {
  const workflowIds = !historical ? ACTIVE_WORKFLOW_IDS
    : sourceManifest?.workflowCount === 11
      ? WORKFLOW_IDS.filter((id) => id !== "workflow-mcp-finder" && id !== (workflowManifest?.workflows?.some((item) => item.id === "workflow-agent-bot-config")
        ? "workflow-node-prompt-writer" : "workflow-agent-bot-config"))
       : WORKFLOW_IDS.filter((id) => id !== (workflowManifest?.workflows?.some((item) => item.id === "workflow-mcp-finder") ? "workflow-node-prompt-writer" : "workflow-mcp-finder"));
  if (!isRecord(sourceManifest)) throw new ContractError("SOURCE_MANIFEST_INVALID", "Source manifest must be a JSON object.");
  exactKeys(sourceManifest, ["schemaVersion", "sourceRepository", "sourceCommit", "workflowCount", "systemSkillIds", "workflowGeneratorSourceVersion", "systemSkillsSourceVersion", "contentVersion"], "Source manifest");
  if (sourceManifest.schemaVersion !== SOURCE_MANIFEST_SCHEMA
    || sourceManifest.sourceCommit !== "7f5c7a56bce02501547e2933bbefd7f4a745f0b9"
    || sourceManifest.workflowCount !== workflowIds.length
    || sourceManifest.contentVersion !== CONTENT_VERSION
    || sourceManifest.workflowGeneratorSourceVersion !== "0.0.30"
    || sourceManifest.systemSkillsSourceVersion !== "1.0.9"
    || JSON.stringify(sourceManifest.systemSkillIds) !== JSON.stringify(SYSTEM_SKILL_IDS)) {
    throw new ContractError("SOURCE_MANIFEST_INVALID", "Source manifest does not match the approved baseline and inventory.");
  }
  if (!isRecord(baseline)) throw new ContractError("SOURCE_BASELINE_INVALID", "Pinned source baseline must be a JSON object.");
  exactKeys(baseline, ["schemaVersion", "sourceCommit", "workflows", "skills", "legacyUpgradesFrom"], "Source baseline");
  if (canonicalHash(baseline) !== SOURCE_BASELINE_CANONICAL_SHA256) {
    throw new ContractError("SOURCE_BASELINE_FINGERPRINT_INVALID", "Pinned source baseline fingerprints or historical mappings were changed.");
  }
  if (baseline.schemaVersion !== SOURCE_BASELINE_SCHEMA || baseline.sourceCommit !== sourceManifest.sourceCommit
    || !Array.isArray(baseline.workflows) || !Array.isArray(baseline.skills) || !isRecord(baseline.legacyUpgradesFrom)) {
    throw new ContractError("SOURCE_BASELINE_INVALID", "Pinned source baseline inventory is malformed.");
  }
  if (!isRecord(workflowManifest)) throw new ContractError("WORKFLOW_MANIFEST_INVALID", "Workflow manifest must be a JSON object.");
  exactKeys(workflowManifest, ["schemaVersion", "sourceCommit", "workflowGeneratorSourceVersion", "systemSkillsSourceVersion", "workflows"], "Workflow manifest");
  if (workflowManifest.schemaVersion !== WORKFLOW_MANIFEST_SCHEMA
    || workflowManifest.sourceCommit !== sourceManifest.sourceCommit
    || workflowManifest.workflowGeneratorSourceVersion !== "0.0.30"
    || workflowManifest.systemSkillsSourceVersion !== "1.0.9"
    || !Array.isArray(workflowManifest.workflows) || workflowManifest.workflows.length !== workflowIds.length
    || workflowManifest.workflows.some((entry) => !isRecord(entry))) {
    throw new ContractError("WORKFLOW_MANIFEST_INVALID", "Workflow manifest does not match the approved baseline identity.");
  }
  const baselineById = new Map([...baseline.workflows, ...ADDITIONAL_WORKFLOW_BASELINES].map((entry) => [entry.id, entry]));
  const manifestById = new Map(workflowManifest.workflows.map((entry) => [entry.id, entry]));
  if (manifestById.size !== workflowIds.length || workflows.length !== workflowIds.length
    || workflowIds.some((id) => !manifestById.has(id) || !workflowFiles.has(id))
    || new Set(workflows.map((workflow) => workflow.id)).size !== workflowIds.length
    || workflows.some((workflow) => !workflowIds.includes(workflow.id))) {
    throw new ContractError("WORKFLOW_INVENTORY_INVALID", "Source inventory differs from its approved versioned inventory.");
  }
  for (const entry of baseline.workflows) exactKeys(entry, ["id", "uuid", "sourceVersion", "canonicalSha256"], "Baseline Workflow entry");
  for (const entry of workflowManifest.workflows) exactKeys(entry, ["id", "uuid", "version", "sourceVersion", "file", "sha256"], "Workflow manifest entry");
  for (const workflow of workflows) {
    const base = baselineById.get(workflow.id);
    const item = manifestById.get(workflow.id);
    const bytes = workflowFiles.get(workflow.id);
    const reviewed = REVIEWED_WORKFLOW_REVISIONS[workflow.id];
    const contentHash = canonicalHash({ ...workflow, version: base?.sourceVersion });
    const reviewedContent = (Array.isArray(reviewed) ? reviewed : [reviewed]).some((revision) => revision
      && compareSemVer(workflow.version, revision.minimumVersion) >= 0
      && contentHash === revision.canonicalSha256);
    if (!base || !item || base.uuid !== workflow.uuid || item.uuid !== workflow.uuid || item.version !== workflow.version
      || item.sourceVersion !== base.sourceVersion || item.file !== `workflows/${workflow.id}.json`
      || item.sha256 !== sha256(bytes) || !HEX_SHA256.test(base.canonicalSha256)
      || (contentHash !== base.canonicalSha256 && !reviewedContent)) {
      throw new ContractError("WORKFLOW_SOURCE_DRIFT", `${workflow.id} differs from the pinned baseline beyond its approved version reset.`);
    }
  }
  if (baseline.workflows.length + ADDITIONAL_WORKFLOW_BASELINES.length !== WORKFLOW_IDS.length || baseline.skills.length !== SYSTEM_SKILL_IDS.length) {
    throw new ContractError("SOURCE_BASELINE_INVENTORY_INVALID", "Pinned source baseline must identify all 11 Workflows and three Skills.");
  }

  const baselineSkills = new Map(baseline.skills.map((entry) => [entry.id, entry]));
  for (const entry of baseline.skills) exactKeys(entry, ["id", "sourceVersion", "sha256"], "Baseline Skill entry");
  if (skillsManifest.sourceVersion !== "1.0.9" || skillsManifest.sourceCommit !== sourceManifest.sourceCommit) {
    throw new ContractError("SYSTEM_SKILL_SOURCE_IDENTITY_INVALID", "System Skills manifest source version and commit must match the approved baseline.");
  }
  for (const id of SYSTEM_SKILL_IDS) {
    const base = baselineSkills.get(id);
    const bytes = skillFiles[id];
    const restored = Buffer.from(restoreSourceSkillVersion(bytes.toString("utf8"), id, skillsManifest.version, base?.sourceVersion ?? ""), "utf8");
    const reviewed = REVIEWED_SKILL_REVISIONS[id];
    const reviewedContent = reviewed && compareSemVer(skillsManifest.version, reviewed.minimumVersion) >= 0
      && sha256(restored) === reviewed.sha256;
    if (!base || !HEX_SHA256.test(base.sha256) || (sha256(restored) !== base.sha256 && !reviewedContent)) {
      throw new ContractError("SYSTEM_SKILL_SOURCE_DRIFT", `${id}/SKILL.md differs from its pinned baseline beyond the approved version marker reset.`);
    }
  }
  const workflowAssemblyHash = baselineSkills.get("workflow-assembly")?.sha256;
  if (baselineSkills.get("plugin-discovery")?.sha256 !== "fd56a9c716e3d18ca7702c147068778622d6f7be6afb98548b0d33466726d5ed"
    || workflowAssemblyHash !== "5c10c5880590f76e416f907bcf14ba73aeff6e3e9fb6852993e6a58f5e92a02c"
    || baselineSkills.get("resource-authoring")?.sha256 !== "525f245a29a8dcdc421a7c51551ee2817c05b901b82d2031493f24a2dd543e97") {
    throw new ContractError("SYSTEM_SKILL_BASELINE_HASH_INVALID", "Current 1.0.9 Skill hashes do not match AC02.");
  }
  if (JSON.stringify(skillsManifest.upgradesFrom["1.0.7"]) !== JSON.stringify(baseline.legacyUpgradesFrom["1.0.7"])
    || JSON.stringify(skillsManifest.upgradesFrom["1.0.6"]) !== JSON.stringify(baseline.legacyUpgradesFrom["1.0.6"])) {
    throw new ContractError("SYSTEM_SKILL_HISTORY_DROPPED", "Existing historical upgrade mappings were changed or removed.");
  }
  for (const version of Object.keys(baseline.legacyUpgradesFrom)) {
    if (version === "1.0.8") {
      if (skillsManifest.upgradesFrom[version]?.["workflow-assembly"]?.["SKILL.md"]
        !== baseline.legacyUpgradesFrom[version]?.["workflow-assembly"]?.["SKILL.md"]) {
        throw new ContractError("SYSTEM_SKILL_HISTORY_DROPPED", "The existing 1.0.8 workflow-assembly mapping must be preserved exactly.");
      }
      continue;
    }
    if (JSON.stringify(skillsManifest.upgradesFrom[version]) !== JSON.stringify(baseline.legacyUpgradesFrom[version])) {
      throw new ContractError("SYSTEM_SKILL_HISTORY_DROPPED", `Existing upgrade mapping ${version} was changed or removed.`);
    }
  }
  return true;
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function exactKeys(value, expectedKeys, label) {
  if (!isRecord(value)) throw new ContractError("SOURCE_MANIFEST_FIELDS_INVALID", `${label} must be a JSON object.`);
  const expected = new Set(expectedKeys);
  const missing = expectedKeys.filter((key) => !Object.hasOwn(value, key));
  const extra = Object.keys(value).filter((key) => !expected.has(key));
  if (missing.length || extra.length) {
    throw new ContractError("SOURCE_MANIFEST_FIELDS_INVALID", `${label} fields must match the published source contract exactly.`);
  }
}
