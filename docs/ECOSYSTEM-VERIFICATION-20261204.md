# Integration verification — 2026-12-04

Central baseline: 23ebbdff54ef3802047853f16be6643556e514dc. CI passed; production verification failed with HTTP 503 on GET /, 20/20 attempts (Actions run 47291105837). Root cause not established; Vercel access did not expose the project in the connected team.

| Consumer | Source inspected at main | Status |
|---|---|---|
| Rincón web | 4fb2d556ed94167e099ac2985c58ca4444ff30d4 | Existing native/protected bridge route; live use unverified |
| RC ORDERA | f1842c6cb0916d1a1c3a933c3da1369f368fde24 | Optional connector; live use unverified |
| RC WALLET | eedf8c162ee7541355f925e38af9edd08c9d526f | Optional connector; live use unverified |
| RC WALLET EXTERNAL | 041e1cd28115844f35b014b645fb9071875a7704 | Optional connector; live use unverified |
| Control horarios | f6bfbd640712746b18222dc71be5a2d0611b8a4d | Optional connector; live use unverified |
| RC LINK HUNTER | 4a589c93ea37f165673da73df29f6f3ced96fd7e | Python optional connector; live use unverified |
| GENESIS WORLD GLOBAL | e01a445302687b753a6af3bbebb659a36f71dab4 | Optional connector; live use unverified |

Run npm test for local contract checks across all app identities. Run node scripts/check-ecosystem-gateway.mjs for the public central availability and anonymous-denial check. It uses no secrets or paid prompts, and does not verify authenticated round trips. Do not mark any consumer live based on this probe alone.

Recovery: restore central public availability, confirm correct deployment revision, verify per-app server-only credentials and distributed budget controls, then verify synthetic ES/PL/EN authenticated round trips and outage fallback one consumer at a time. Never expose a private credential or enable financial operations. No production settings or existing consumer flows changed by this checkpoint.
