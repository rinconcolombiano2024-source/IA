# Ecosystem diagnostic pilot

Optional server-to-server POST /api/integrations/{app}/diagnostics, disabled unless MI_IA_MAX_DIAGNOSTICS_ENABLED=true. Same independent service credential as chat. Accept exactly one field, signal: unavailable, timeout, authentication, rate_limit, invalid_response, regression, build_failure or performance.

Returns a deterministic priority and next-check codes, not a model result or independently verified cause. No raw logs, personal data, storage, network calls, model spending, write operations or automatic repairs. The calling backend must enforce user authorization, input minimization and distributed request limits. Never expose the token to browsers.

The endpoint is not a monitoring agent: a consumer must explicitly report a signal. No consumer wiring or deployment activation is performed by this change. First restore and verify central production, then test on isolated environments before enabling this optional capability. Existing chat and public routes remain unchanged. Rollback: unset the feature flag; revert the isolated commit if needed. No database changes.

Branch audit at baseline 9ed97c2d757c98bcc19a18d33500de5e36128cf0: 37 branches including main; multi-ai-voice and both infinity feature branches diverge from main. Do not blanket-merge; review existing work and tests individually.
