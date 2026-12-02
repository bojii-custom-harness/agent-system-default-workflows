# Native V2 Default Workflow refresh

Versions: Generator 2.0.2; Agent Writer, Command Writer, File Preview Editor,
Prompt Writer, Plugin Finder, Skill Creator, Skill Finder, Skill Writer and
Tool Writer and Updater 2.0.1.

## Changes

- Default Agents now request native `subagent` calls with `agent`, `description`
  and `prompt`, instead of the V1 `task` / `subagent_type` contract.
- Writer coordinators consume completed child final text without requiring a
  legacy XML wrapper. Deterministic output guards remain mandatory.
- Prompt Writer preserves native Agent identity via the Canvas resource name;
  it no longer requires the obsolete Agent `name` frontmatter field.
- Finder and Writer instructions describe native ordered `permissions` rather
  than V1 permission maps.
- Generator retry instructions use the same native delegation vocabulary.
- Skill invocations use the native `id` argument.
- Generator terminal recovery uses an explicit native prompt payload; the
  backend no longer relies on ignored V1 per-prompt `system` / `tools` fields.
- Explicit diagnostic-only requests do not acquire unrelated resources from
  ordinary prose such as "report", "file" or "diff".
- Changed Agent and Command definitions use new immutable runtime identities.
- Generator repair examples consistently use native V2 fields and the global
  diagnostic Tool. Newly authored glue names are scoped by candidate Workflow ID.
- Updater body edits use the backend's content-to-Artifact synchronization and
  preserve the current authoritative input when repairing malformed JSON.

Existing user-owned V1 targets are not automatically migrated. Their explicit
preservation rules in Prompt Writer and Updater are intentional compatibility
boundaries, not Default Agent execution formats.

## Backend compatibility

Requires graph-derived guard identity lookup and session-bound Workflow
reference validation. The bare `__BACKEND_SESSION_WORKFLOW__` reference resolves
through the calling session; an explicitly qualified reference must match that
session's Project. Foreign Project references must fail validation.

The backend must synchronize managed-content patches with their matching
Artifact entry and hash. Otherwise an Updater preview can show new instructions
while publication still executes the old bundled entry. Ambiguous mappings
require a complete Artifact patch.

The Workflow provider broker needs its dedicated bounded context budget
(4 MiB request body, 1,000,000 text characters); the smaller Plugin budget is
insufficient for complete Workflow, inventory and multi-turn guard context.
The model credentials remain owned by Main.

## Verification

Source validation, native prompt contract checks, and publisher/CLI tests pass.
Paid-model scenario evidence is maintained in the Agent System repository under
`.scratch/workflow-v2-refresh/`.
