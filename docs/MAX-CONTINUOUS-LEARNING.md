# MAX AUTOAPRENDIZAJE CONTINUO — Local evaluation journal

This is incremental evaluation-based learning, not model-weight training or autonomous source-code modification. A trusted operator explicitly supplies labeled benchmark observations. No private chat contents, automatic telemetry, external services, production routing changes or deployments are enabled.

Use an absolute, private directory outside the repository on a persistent local filesystem. On Unix it must have permissions 0700. On Windows configure private filesystem ACLs. Never use public web directories or ephemeral serverless storage for durable records.

    node scripts/max-learn-local.cjs append /absolute/private/max-learning < observations.json
    node scripts/max-learn-local.cjs report /absolute/private/max-learning
    node scripts/max-learn-local.cjs assess /absolute/private/max-learning < holdout.json

Observations are an array of objects with exactly id, task, model and passed (boolean). Tasks: chat, code, research, translation, documents. Use opaque benchmark IDs, not user identifiers or personal data. Each candidate requires ten samples by default. Identical repeated batches are idempotent; conflicting IDs fail. The journal caps at 5000 observations and 2 MiB. Writes use an exclusive lock, a flushed temporary file and atomic rename. Interrupted writes may leave a lock; inspect the directory and verify no writer is active before a trusted operator manually removes a stale lock. Back up the journal independently. Local disk loss, power failure and malicious rewriting of both data and checksum are not covered. The checksum is not authentication.

Holdout input: task, baseline, candidate, cases. Each case must contain id, task, baseline, candidate, baselinePassed and candidatePassed. The comparison must match the learned candidate, a baseline with sufficient samples and a distinct test set. Regressions retain the baseline. Improvements require independent review; no automatic routing or release is permitted. Case identifiers alone do not prove dataset independence and supplied scores are not independently validated.

Tests: node --test tests/learning-journal.test.js or npm test.

Next integration boundary: an authenticated evaluation service, approved datasets, durable storage and independent evaluation. Keep external execution and production promotion under explicit review.
