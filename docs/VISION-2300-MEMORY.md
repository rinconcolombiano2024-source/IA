# MAX MEMORY — Visión 2300, fase 2

Adds a local research archive and bounded in-process memory. Existing web routes, providers, deployments and credentials are unchanged.

- The memory accepts only inputs processed by the existing Vision 2300 assessment. It separates tenant and user, imposes global and owner quotas, verifies integrity when reading and supports deletion. Identity MUST be provided by a trusted, authenticated host. It is not authentication, durable storage, or a public API.
- SHA-256 fingerprints use bounded canonical JSON. A match against an independently trusted digest detects changes, not scientific truth, provenance, or authorization. An attacker who can rewrite both a record and its digest is not stopped by hashing.
- The archive CLI lets a local operator export and store a research record. Keep the expected digest separately in a trusted location; the archive contains its own digest only for convenience.

Using the example assessment.json in VISION-2300.md:

    node scripts/vision-archive.cjs seal < assessment.json > archive.json
    node scripts/vision-archive.cjs verify sha256:EXPECTED_HEX_DIGEST < archive.json

Replace the example digest with the independently retained digest. Do not store secrets or private information in unencrypted archives. Verification never authorizes deployment or verifies evidence. The CLI has a 64 KiB input limit; large generated envelopes can exceed this and must be kept below that size for CLI verification.

Run tests: npm test (or node --test tests/vision-memory.test.js).

Next stage: authenticated persistent storage, retention policies, backups and restoration tests. No autonomous source-code mutation or execution is enabled.
