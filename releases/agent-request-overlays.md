# Native Agent request overlays

- Agent Writer 2.0.2
- Workflow Generator 2.0.3
- Workflow Updater 2.0.2

All three authoring paths now specify the same optional Agent frontmatter
`request` object: `headers` is a string-valued map and `body` is a JSON object.
They distinguish this configuration from the user's task request text, omit
unrequested overlays, and preserve unrelated keys and JSON types during updates.

```yaml
request:
  headers:
    X-agent: reviewer
  body:
    temperature: 0.1
```

Ordered permissions behavior is unchanged.

According to https://opencode.ai/docs/agents/#request, the OpenCode V2 session
runner preserves per-agent overlays but does not yet send them with model
requests. Active settings must be configured on the provider, model or model
variant. These releases do not claim to change that upstream limitation.
