# MI IA MAX — ecosystem integration contract

The central text engine exposes POST /api/integrations/{app}/chat.
This is a server-to-server, advisory-only endpoint, not a public browser API.
Do not connect it directly to a client widget or reuse administrator credentials.

| Application ID | Repository | Private token variable |
|---|---|---|
| rincon-web | rincon-colombiano-web | RINCON_IA_CHAT_TOKEN |
| rc-ordera | rincon-colombiano-pedidosapp | RC_ORDERA_IA_TOKEN |
| rc-wallet | RC-WALLET | RC_WALLET_IA_TOKEN |
| rc-wallet-external | RC-WALLET-EXTERNAL | RC_WALLET_EXTERNAL_IA_TOKEN |
| control-horarios | control-horarios- | RC_HORARIOS_IA_TOKEN |
| rc-link-hunter | RC-LINK-HUNTER | RC_LINK_HUNTER_IA_TOKEN |
| genesis-world-global | GENESIS-WORLD-GLOBAL | RC_GENESIS_IA_TOKEN |

Rincón's existing specialized /api/restaurant-chat bridge remains unchanged
and preferred for restaurant customers.

Request headers: Authorization: Bearer <application-specific secret>,
Content-Type: application/json. JSON body: question (1–1500 characters),
locale (es/pl/en), optional history (up to six accepted user/assistant turns).
Response: {"answer":"..."}. Errors: 400 invalid input, 401 missing/incorrect
credential, 429 rate limited, 503 unavailable or busy. Never retry aggressively.

Each application must keep its own token server-side, validate users and
requests, avoid transmitting personal, wallet or payment secrets, and enforce
its own distributed quota and provider spending caps. The central process
limiter is only a defense-in-depth bound, not a multi-instance budget.
Treat generated text as untrusted; do not execute actions based on it.
Do not include seed phrases, private keys, bank data, passwords or staff
records. No database or live catalog access is granted by this endpoint.

Rollout: verify the current central deployment and public UI first, configure
unique tokens, test authenticated calls and cross-app denial, then integrate
one backend at a time with the existing UI and fallback preserved.
No external application is considered connected until its live round-trip is
verified. Registration and guest quotas remain a separate concern.

## Release acceptance and independent operation

The following gates are mandatory before enabling a new consumer in production.
They describe required checks, not a claim that the checks have passed.

1. Record the central and consumer commit IDs, intended production deployment,
   current independent behavior, and previous known-good deployment.
2. Keep the existing feature disabled until its backend authentication,
   unique server-only credentials, distributed quota and provider spending
   limits are verified. No shared administrator token.
3. Verify a small authorized advisory request in ES, PL and EN, and verify
   missing credentials, wrong-app credentials and invalid input are rejected.
   Use synthetic questions, not customer or employee data.
4. Simulate timeout, unavailable service, throttling and malformed output.
   Existing consumer operations must still work without central AI.
5. Verify the application's own authorization and source of truth:
   menus, orders, money and employee records are never changed by generated text.
6. Enable only one consumer at a time. Observe errors and spending before
   proceeding. Disable the optional integration if the gate fails; do not
   revert unrelated customer operations or database records.
7. Record verification evidence (test result, commit, deployment, environment,
   date and rollback decision) without credentials, prompts or personal data.

| Consumer | Independent function that must survive central AI outage |
|---|---|
| rincon-web | Public menu, contact and existing order navigation |
| rc-ordera | Existing order, kitchen, payment and delivery workflows |
| rc-wallet | Existing wallet authentication and authorized diagnostics |
| rc-wallet-external | Existing local signing and authorized diagnostics |
| control-horarios | Existing attendance and scheduling functionality |
| rc-link-hunter | Existing authorized link audit and reporting |
| genesis-world-global | Existing research/evaluation functionality |

Rincón Web's specialized restaurant chat remains the preferred bridge; verify
its existing local fallback and do not replace it with a generic chat endpoint.
A location registry or published catalog is the source of truth for customer
facts; AI must not invent opening status, prices, availability or order outcomes.
A successful hosting build is not sufficient evidence of a live integration.
Do not enable additional services, create new branches, or change billing
settings as part of this acceptance checklist.

## Authenticated connectivity checks

Each app can verify its gateway connection with a GET to
`/api/integrations/{app}/status` and its own Bearer credential. The response
contains the app ID, contract version and whether incident diagnostics are
enabled. This request runs without model calls or access to operational data.

```sh
node scripts/check-ecosystem-gateway.mjs
node scripts/check-ecosystem-gateway.mjs --app rc-ordera
node scripts/check-ecosystem-gateway.mjs --all
node scripts/check-ecosystem-gateway.mjs --app rc-ordera --chat
```

The default command verifies the public host and anonymous access controls.
Run with `--app` from an authorized server environment containing that app's
credential. Use `--all` from an authorized environment containing all seven
credentials. The check verifies the app's authenticated status and actually
calls incident diagnostics when enabled. The optional `--chat` flag exercises
advisory responses for one app with fictional prompts in ES, PL and EN and
may consume model credits. It uses the specialized endpoint for Rincón web. The report
contains statuses and revision evidence when available. Run from each
consumer's deployed environment to verify its own credentials and network path.
