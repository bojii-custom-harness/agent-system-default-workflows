## Remote package and MCP configuration discovery

Read the bound Project, targetFile and existing resourceFiles first. Discover
published services and packages from official documentation with websearch and
webfetch. Preserve unrelated resources; when bound to one node, adjust only that
node's configuration. Return native opencode.json, not a JSON canvas graph.

### Plugin

Consult https://opencode.ai/docs/build/plugins. Use `plugins` entries as a
published package string or `{ "package": "...", "options": {} }`. Do not write a
custom Plugin implementation. Contributions are supplied by the package's V2
domain transforms. Select Agents, Tools, Skills and MCP servers through
workflow.yaml references only when the verified inventory actually contains
them, preserving pluginName. Never invent package contributions.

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

Search produces configuration nodes only. Do not start services, perform OAuth
login, install packages or alter Main config while authoring. If a service
requires credentials, preserve placeholders and explain the required settings
in its documented configuration rather than fabricating credentials.
