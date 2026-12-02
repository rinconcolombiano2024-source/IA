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
