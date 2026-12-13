# MAX AUTOAPRENDIZAJE y MAX AUTOPROGRAMACIÓN — Visión 2300

Offline foundations, not unrestricted self-improvement. No existing routes or model providers are changed.

MAX AUTOAPRENDIZAJE computes task-specific model preferences from explicitly supplied, labeled observations with smoothed success rates and minimum sample counts. It requires comparison of multiple candidates and disjoint paired holdout evaluation. Case identifiers help detect duplicate and overlapping samples but do not prove dataset independence. Labels and observations are not independently verified. There is no model-weight training or automatic change to live routing.

Example:
    node scripts/max-evolution.cjs learn < observations.json

Input is an array of observations with id, task (chat/code/research/translation/documents), model and boolean passed. At least ten observations per candidate and at least two candidates are required for a recommendation by default.

MAX AUTOPROGRAMACIÓN foundations accept an externally prepared patch draft, a base Git revision, defect description, declared paths, trainingIds and paired testCases. The proposal records a checksum and review requirements. It does not generate source code, interpret the patch, run tests, modify files, or commit/deploy. Declared paths are not a security guarantee for actual patch contents.

    node scripts/max-evolution.cjs proposal < proposal.json

Test cases contain id, baselinePassed and candidatePassed. Independent review must inspect real source changes, use an isolated runner without production credentials, verify regression results, and require explicit authorization for any release. The current modules deliberately cannot approve or execute patches.

Next: authenticated, consented feedback collection; persistent evidence; independently maintained evaluation sets; optional model-generated patch drafts in an isolated environment; reviewed Git integration. Production remediation remains separate.
