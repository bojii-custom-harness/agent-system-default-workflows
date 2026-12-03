## Skill discovery from CLI input

Use this procedure when finding Skills from a user's request, URL, or CLI command.

1. Read the bound Project and existing files from workflow-system-context.
   Preserve the original request, including quoted arguments, flags and multiline
   commands. Accept any CLI syntax, not just `npx skills add`: package runners
   such as pnpm, bunx and uvx, and unrelated third-party installers are valid
   discovery input.
2. Identify the actual installer and the selected Skill. Use websearch and
   webfetch to read that installer's official documentation and source repository.
   Do not assume every installer uses skills.sh flags or that its package name is
   the Skill name. Resolve revisions, selection flags and required attachments.
3. Prefer a verified repository or skills.sh source accepted by the backend:
   return `workflow.yaml` with `skills` entries containing exact `name` and `source`.
   Never place an arbitrary shell command into an install source. For a different
   distribution format, retrieve the actual `SKILL.md` and required relative
   attachments and return `.opencode/skills/<name>/` native file blocks.
   Preserve upstream instructions; do not generate a substitute and call it an
   imported Skill.
4. Return only the selected additions. Preserve existing resources and graph
   relationships. The backend compiles the files into JSON nodes and the user
   chooses which nodes to add.
5. All discovered Skills belong to the bound Project. A global flag in the input
   is part of the example to interpret, not permission to install globally.
   Do not execute the submitted CLI, install packages, or write Main configuration
   while discovering. Publication performs the Project installation.
6. If official documentation or required files are unavailable, explain exactly
   what could not be resolved. Never invent a repository, Skill or attachment.
