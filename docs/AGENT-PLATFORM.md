# MI IA MAX — Agent platform foundation

Status: isolated planning policy implemented; no runtime integration or external execution enabled.

Functional reference: Nexor AI public descriptions of agent configuration via chat, tools, customer follow-up and human escalation (https://www.getnexor.ai/es). Independent implementation; no Nexor account or service required.

The new pure module src/core/agent-policy.js defines six candidate roles and a deny-by-default planning classification. All results remain non-executable, including human-review decisions. It is not an authorization system and must not be used as one. Existing advisory-only app gateway and specialized restaurant bridge remain unchanged.

Rollout sequence:
1. Review and test isolated planning policy.
2. Design authenticated agent configuration and versioning with server-side tenant isolation; validate user identity and role independently of agent suggestions.
3. Build read-only restaurant pilot using approved catalog facts; never fabricate orders, prices, opening status or allergens.
4. Add draft workflows and approval UI; explicit action, recipient, scope, expiration, idempotency, audit and server-side authorization required before any action execution. Deny by default.
5. Add optional channel adapters only after privacy, consent, spending limits and provider requirements are verified. No automatic messages or additional paid services by default.
6. Verify cross-tenant denial, prompt injection resistance, retries, human handoff, rollback and independent app operation. Do not enable money movement, wallet signing, private keys or financial account access.

Acceptance: maintain existing app contracts; run full CI; verify actual deployment separately before claiming any operational capability. No new branches or new services required for this foundation.
