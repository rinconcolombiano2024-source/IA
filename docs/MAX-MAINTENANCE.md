# MAX AUTODIAGNÓSTICO / MAX AUTORREPARACIÓN

Offline deterministic release triage and research archive recovery. No service access, automatic code changes, credential access, deployment or CI alteration.

    node scripts/max-maintenance.cjs diagnose < probes.json

Input: expectedRevision (40 hex characters), ci (pass/fail/unknown), probes (up to 20, one per route). Routes: home, public_status, assets, private_api. Each probe has status, optional code and revision. The private probe is an anonymous access-denial test only. A successful diagnostic is not release approval or proof of independently verified observations. HTTP 503 with AUTH_NOT_CONFIGURED is treated as an observed failure, not proof of which project or environment caused it.

    node scripts/max-maintenance.cjs recover < recovery.json

Input: current (optional archive), backup (optional archive), expectedDigest (independently retained SHA-256 digest). A valid current archive is preferred; a matching backup produces a recovered copy. Never overwrites files. An unavailable or corrupt backup returns exit status 2. Invalid input returns 1. Treat output as potentially private data and save only to an authorized private location. An integrity digest does not establish evidence truth or authenticate its source.

The current repair module repairs only offline research archive copies; it cannot repair application source code. Real code fixes require review and isolated tests against a known Git revision. Existing application routes are unchanged.
