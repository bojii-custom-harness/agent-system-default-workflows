## Bound Tool and Skill adjustments

Read the targetFile and resourceFiles from workflow-system-context before editing.
Use the user's scenario to identify the smallest complete change needed.
Preserve the target identity, existing public inputs, outputs and unrelated
behavior unless the request explicitly changes them. Preserve other resources,
relationships and configuration.

For Tool Writer, return the complete target TypeScript/JavaScript file. Consult
https://opencode.ai/docs/build/plugins for the current V2 Tool contract:
description, JSON Schema input and execute(input, context) returning content.
Preserve cancellation through context.signal. Do not replace it with a legacy
tool API or edit a package-provided Tool implementation.

For Skill Writer, return the complete target SKILL.md with name/description
frontmatter. Keep unchanged instructions and required scripts/references/assets.
Additional files must stay under this Skill's directory. Use the attachments
provided in context rather than discarding them during a small instruction edit.
Consult https://opencode.ai/zht/docs/skills/ when native format details are needed.

Return only changed native files; do not generate a graph, install anything,
rename the target, or rewrite surrounding Agents, Commands or shared definitions.
