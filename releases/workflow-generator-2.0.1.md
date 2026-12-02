# Workflow Generator 2.0.1

- Resource selection ignores negative capability constraints and generic Resource Artifact wording.
- The fixed `error_log_recent` capability no longer selects unrelated tools through its name fragments.
- Validated native Agent, Command and Skill Markdown is packaged verbatim with attachments and a deterministic content hash for isolated execution. Explicit artifacts remain unchanged.
- Managed runtime identities are versioned together with all references.

## Backend compatibility

The consuming Agent System backend must resolve the normalizer identity from the loaded Workflow definition rather than hardcode v7. This release uses normalizer v9 and inventory v5. Account sharing requires the Project Main credential-owner broker; Workflow execution remains in workflow-test.

## Verification

The equivalent local candidate passed real-browser generation, isolated candidate execution, creation, workflow-test deployment and a real model invocation returning `WORKFLOW_ACCOUNT_OK`, using the existing Project Main OpenAI account. The test-created Custom Workflow was deleted afterward. No Custom Workflow was promoted to main.

Only the release version and the normalizer provenance hash differ from the accepted local candidate; executable contents are unchanged.
