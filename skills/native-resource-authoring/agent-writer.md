# Single-Agent configuration editing

Use this procedure when workflow-agent-writer is triggered from an Agent.

1. Read `agentContext` from workflow-system-context. Its target, incomingCommands,
   parentAgents and subagents describe the current canvas, including draft links
   not yet represented in the target Markdown. Read the listed native files from
   resourceFiles and consult verified inventory for referenced resources.
2. Combine the user's scenario with the incoming task and direct children's
   responsibilities. Parent Agents and incoming Commands provide context; their
   names are optional in the target prompt. Commands are entry points, not tools
   the target must invoke.
3. Edit the bound Agent's full native Markdown: prompt, configuration and ordered
   permissions. Add, change or remove its Tool, Skill, Subagent, Plugin and MCP
   bindings according to the requested behavior. Prefer existing resources.
   Every remaining/new direct Subagent must be named in the prompt, with its
   delegation trigger, input and expected result, and an effective allow/ask
   `subagent` grant. Remove obsolete references when removing a delegation.
4. When an existing Agent, Tool or Skill needs customization, create a distinct
   named copy and connect the copy to this target. Preserve the original bytes.
   Preserve all other existing resource definitions, ancestor connections and
   unrelated bindings. MCP and Plugin selections use existing connected services.
5. Return the complete target file plus any new Agent/Tool/Skill copy files and
   required reference selections. Check that each direct child's name appears in
   the target prompt and resolves under last-match-wins permissions. Backend
   compiles and validates the result before it can be applied.
