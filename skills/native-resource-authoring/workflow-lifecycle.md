## Shared Generator and Updater resource policy

Generator creates a new Workflow (0 → 1). Updater evolves the bound Workflow
(1 → N), including requested additions, edits and removals.

Both resolve the user's scenario using the bound inventory and official docs:
fetch https://opencode.ai/zht/docs/ and relevant Agents, Tools, Permissions,
Skills or Plugin pages before choosing resource formats and permission actions.

- Agent, Skill and custom Tool: create native files when needed, update their
  existing files, or select existing environment resources through exact
  `workflow.yaml` references. A custom Tool is executable native source, not
  a fabricated runtime tool name. A Skill includes its instructions and files.
- MCP servers and Plugins: select existing connected services and verified
  contributions only. Configuration, installation and new remote services are
  outside Generator/Updater. Preserve existing configuration bytes.
- Updater deletion: only remove explicitly requested resources. For a managed
  file, list its native path under `workflow.yaml` remove. For a reference or
  config resource, list an exact `{type, name, scope, pluginName?}` selection.
  Remove related Agent grants/delegation instructions in the same update so
  projection cannot restore the deleted node. Preserve unrelated resources.
  Removing a reference changes the Workflow, not the environment installation.

Example deletion of a tool reference:

```yaml
remove:
  - type: tool
    name: obsolete_tool
    scope: project
```
