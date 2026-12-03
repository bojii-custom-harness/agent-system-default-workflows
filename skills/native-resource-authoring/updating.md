## Updating an existing Workflow (1 → N)

The current native resource files are the baseline. The user's request is a
change specification, not a request to regenerate the Workflow from scratch.

1. Read `workflow-system-context` for the bound project and Workflow. Confirm
   that the current `resourceFiles` and requested changes are present. Identify
   which Agent files need edits, which new Agents are needed, and which files
   must remain unchanged.
2. Fetch https://opencode.ai/zht/docs/ and follow the relevant official topic
   pages before authoring. Agent changes require agents and permissions; tool
   changes require tools; Skill, MCP and Plugin changes require their own topic
   pages. Use websearch for official documentation discovery when necessary.
   Use V2 ordered permissions and the native file formats in this Skill.
3. Read the capability inventory. Reuse available tools and named resources.
   Resolve the scenario into concrete instructions, file paths and exact Skill
   or Subagent grants. `edit` grants cover edit/write/patch. Add tools only
   through their native permission actions; preserve existing narrow grants.
   Create or update custom Tool source and Skill files when the scenario needs
   capabilities absent from the environment. Existing Agents, Tools and Skills
   can instead be selected by exact catalog references.
   MCP servers and Plugins are reuse-only: select existing connected services
   and verified contributions from the bound inventory. Preserve their existing
   configuration; new service URLs, packages and installations are not part of
   an update. If a required service is missing, report that prerequisite.
4. For existing Agents, edit their existing filename and retain their mode,
   model, unrelated instructions and ordered rules. For a new Agent, create a
   new `.opencode/agents/<id>.md` with the appropriate mode and scenario prompt.
   A new delegated Agent also requires updating its parent's exact `subagent`
   permission and delegation instructions. Each Agent has its own tool grants.
5. Check every requested change against the resulting files: updated roles,
   new roles, grants, delegation and required Skills. Retain entry Command and
   unrelated resources byte-for-byte by omitting them from the output.
6. Return complete contents of changed and added files only, in named file
   blocks. Backend preserves node identities and unrelated graph data, resolves
   permissions into nodes/edges and produces a revision-bound patch. Only
   explicit user-requested removals belong in `workflow.yaml` remove.

Completion means the requested Workflow definition is updated, not that its
future task has run. If current files or required documentation cannot be read,
report the actual failure instead of inventing a replacement Workflow.
