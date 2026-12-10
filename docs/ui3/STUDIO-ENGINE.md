# Lumi Studio Engine (U05-E)

## Flow

1. NL requirement  
2. **Prefer** `POST /v1/studio/propose-ai` → real model JSON candidate  
3. Server schema validate  
4. Preview / test install (isolated)  
5. User confirm  
6. Approval-bound `module.publish`  
7. Use in Life  

`POST /v1/studio/propose` remains **template** path and is labeled `generationSource=template`. Fallback when model unavailable is `template_fallback` (never silently claimed as free invent).

## Design edits

Field/page/layout changes go through new candidate + confirm — AI must not silently mutate live modules.

## Visual

Living Light Studio page: stepper, energy only while generating/validating for real; preview ≠ prod data.
