# U05 Performance

Reference: U04.1 cold start median **1654ms** (same MuMu conditions required for comparison).

Guidelines:

- Cold start must **not** load all personal modules / workflows / automations eagerly
- Agent workbench renders status/step without fake progress animation load
- Dynamic forms / charts load on module open
- Continuous agent ticks are client-driven; no background infinite loops

Evidence path: `docs/ui3/evidence/u05/` (fill after MuMu runs).
