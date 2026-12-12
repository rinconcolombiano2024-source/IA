# MI IA MAX GLOBAL — Visión 2300

Horizonte estratégico, no predicción científica. La plataforma preserva sus funcionalidades existentes. Esta entrega integra componentes experimentales de INFINITY en un laboratorio offline de investigación reproducible, sin modificar el servidor, la interfaz, las credenciales, las cuotas, los modelos, la base de datos ni los despliegues.

## Uso real local

Requiere Node.js 18 o superior. Ejemplo sintético (no son mediciones reales):

```sh
node scripts/vision-2300.cjs < assessment.json
```

Contenido de assessment.json:

```json
{
  "research": {
    "question": "Can cooling reduce operational water use?",
    "hypothesis": "Air cooling may reduce water use",
    "sourceUrl": "https://example.org/hypothetical-study",
    "sourceTitle": "Synthetic example",
    "steps": [{"action": "Compare equivalent workloads", "expectedObservation": "Water and electricity use"}],
    "successCriterion": "Water improves without electricity regression"
  },
  "metrics": [
    {"metric": "water_liters", "baseline": 100, "candidate": 80, "direction": "lower", "minimumImprovementPercent": 10},
    {"metric": "energy_kwh", "baseline": 100, "candidate": 100, "direction": "lower"}
  ]
}
```

The assessment uses caller-supplied values, not verified evidence. An HTTPS reference is not independently verified or fetched. The CLI has a 64 KiB input limit, and reports threshold failures or independent review required. It never approves deployment, executes research steps, invokes external services, or modifies files. Tests: `npm test`.

## Roadmap and boundaries

- Preserve provider abstraction, independent application contracts and existing public/private boundaries.
- Research: source provenance, hypotheses, bounded plans, review dates and comparative metrics (offline prototype now present).
- Memory: authenticated, tenant-isolated storage with retention, deletion and migration; not enabled by this change.
- Engineering: proposed patches, independent CI and reviewed rollback; never autonomous production writes.
- Environment: compare equal workloads and water, electricity, carbon and quality together; use measured values and independent verification before deployment.
- Future hardware: modular adapters for optical, neuromorphic, quantum or biological compute only when technically justified and available.
- Governance: human authorization, budget, cancellation, privacy and verified evidence; no unbounded execution, privilege escalation or self-propagation.

No claims of AGI, superintelligence, autonomous learning, scientific validation, or technology from the year 2300. No new branches or production configuration changes. The remaining experimental INFINITY files and divergent UI/provider branches require independent review.
