## Remote package and MCP configuration discovery

Read the bound Project, targetFile and existing resourceFiles first. Discover
published services and packages from official documentation with websearch and
webfetch. Preserve unrelated resources; when bound to one node, adjust only that
node's configuration. Return native opencode.json, not a JSON canvas graph.

### Plugin

For Find Plugin, use the following installation and discovery procedure.
This branch permits the explicitly requested Plugin import; other authoring
workflows continue to reuse existing services.

1. Read the package's official OpenCode installation instructions. Resolve its
   V2 `plugins` entry, including npm and named Git packages such as
   `superpowers@git+https://github.com/obra/superpowers.git#v7.0.2`.
   The package spec identifies what to install; it does not enumerate resources.
2. For an explicit installation request, call `find-plugin-import-v3` with the
   current Project and a source JSON string: npm uses
   `{"type":"npm","package":"name@version"}`; Git uses
   `{"type":"git","repository":"https://github.com/owner/repo.git","revision":"tag-or-commit"}`.
   Reuse an identical installed revision. A search-only request first presents
   candidates for selection. Install only the authorized remote package.
3. Inspect the returned resolved source and runtimeEvidence for each target.
   Read official source to understand V2 domain transforms and background hooks.
   Enumerate Skills, Agents, Tools, MCP servers and their available tool names.
   Register actual contributions with `find-plugin-register`, carrying source,
   revision, kind, name and evidence. Register documented environment parameter
   definitions with `find-plugin-parameters-v2` when needed, never secret values.
4. Refresh `workflow-authoring-inventory-v3` after registration. Use its verified
   Project catalog as the authority for reference node names and pluginName.
   Represent absent categories as empty, not invented resources. Hooks are
   background behavior, not callable tools. If activation is pending or runtime
   evidence is unavailable, preserve the installed result for the Plugin manager.
   Return an empty `workflow.yaml` file containing `{}` for this pending stage;
   the UI shows installed/ready status and offers activation. After activation,
   a repeated Find Plugin request reuses the import and continues registration.
   A pending import is not a completed resource discovery.
5. Return `workflow.yaml` references for the installed Plugin and each requested
   verified child capability, preserving type/name/scope/pluginName. Backend
   compiles these selections into JSON nodes. MCP remains one server node with
   its tool inventory. Preserve existing nodes, connections and Agent grants.

Completion requires actual installation evidence and catalog-backed child
resources; emitting only `opencode.json` is configuration, not installation.

### MCP

Consult https://opencode.ai/zht/docs/mcp-servers/ before preparing configuration.
Use `mcp.servers.<name>` in opencode.json:
- remote: type remote, url; optional headers and oauth (false or snake_case OAuth
  options client_id, client_secret, scope, callback_port, redirect_uri,
  auth_server_metadata_url).
- local: type local, command array for an existing published service; optional
  cwd and environment. Do not write a custom MCP server implementation.
- shared options: disabled, codemode, pool, protocol (auto, legacy, 2026-07-28),
  timeout (startup, catalog, execution positive integer milliseconds).
Use environment references such as `{env:MCP_TOKEN}` instead of embedding secrets.
Keep remote headers separate from local process environment. Do not use legacy
enabled, camelCase OAuth fields or a single scalar timeout.

MCP discovery produces configuration nodes only. Do not start MCP services or perform OAuth
login while authoring. If a service
requires credentials, preserve placeholders and explain the required settings
in its documented configuration rather than fabricating credentials.
