# BioAssist AI — Chat Acceptance Test Log (Phase C)

Observed live run against `http://127.0.0.1:8002/api` backed by Supabase PostgreSQL (`scripts/seed.py` run twice, `23/23` `pytest` tests passing, `http://localhost:5173/app/chat` returning HTTP `200`).

> **Note on Gemini call status**: In this local environment run, `GEMINI_API_KEY` was unset/placeholder or unavailable, so `llm.generate_answer()` safely engaged its deterministic extractive fallback (`used_fallback: true`) while preserving exact chunk metadata citations without errors.

## 5 Live Example Questions

| # | Question | Top Retrieval Score | Abstained | Suggest Ticket | Gemini Called | Sources |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| 1 | `What throughput does the NovaScan XR-200 handle?` | `0.4102` | `false` | `false` | `false` *(extractive fallback)* | `NovaScan XR-200 User Manual` (p. 48) |
| 2 | `How often should I calibrate the BA-480?` | `0.4625` | `false` | `false` | `false` *(extractive fallback)* | `BA-480 Clinical Chemistry Analyzer User Manual` (p. 42) |
| 3 | `Which documents do I need for KYC onboarding?` | `0.3960` | `false` | `false` | `false` *(extractive fallback)* | `Distributor Onboarding Guide` (p. 6, p. 8) |
| 4 | `What is in the BH-90 installation checklist?` | `0.3063` | `false` | `false` | `false` *(extractive fallback)* | `BH-90 Hematology Workstation Installation Manual` (p. 18) |
| 5 | `warranty on mars` | `0.2110` | `true` | `true` | `false` *(below `0.25` threshold)* | `[]` |

## Answers & Citations Observed

1. **Question**: `What throughput does the NovaScan XR-200 handle?`
   - **Score**: `0.4102`
   - **Abstained**: `false` (`used_fallback: true`)
   - **Answer**: `From NovaScan XR-200 User Manual (p. 48): NovaScan XR-200 patient throughput is rated up to 120 examinations per hour in the standing chest workflow, or 90 examinations per hour when the operator selects the low-dose paediatric exposure profile.`
   - **Sources**: `NovaScan XR-200 User Manual` (p. 48)

2. **Question**: `How often should I calibrate the BA-480?`
   - **Score**: `0.4625`
   - **Abstained**: `false` (`used_fallback: true`)
   - **Answer**: `From BA-480 Clinical Chemistry Analyzer User Manual (p. 42): Calibrate the BA-480 Clinical Chemistry Analyzer every 14 days and immediately after every reagent lot change. A photometric drift above 3% across a 12-hour run must be investigated with a water blank before releasing the next patient batch.`
   - **Sources**: `BA-480 Clinical Chemistry Analyzer User Manual` (p. 42)

3. **Question**: `Which documents do I need for KYC onboarding?`
   - **Score**: `0.3960`
   - **Abstained**: `false` (`used_fallback: true`)
   - **Answer**: `From Distributor Onboarding Guide (p. 6): New distributor onboarding consists of five sequential milestones: Company details, KYC documents, signed Distributor Agreement, Technical Product Training, and final Compliance Approval.\nFrom Distributor Onboarding Guide (p. 8): KYC onboarding verification requires three documents uploaded as legible scans under 10 MB each (PDF, JPG, or PNG): the GST registration certificate, entity PAN card, and government photo ID for every signing director.`
   - **Sources**: `Distributor Onboarding Guide` (p. 6, p. 8)

4. **Question**: `What is in the BH-90 installation checklist?`
   - **Score**: `0.3063`
   - **Abstained**: `false` (`used_fallback: true`)
   - **Answer**: `From BH-90 Hematology Workstation Installation Manual (p. 18): Allow 0.9 x 0.7 m of benchtop footprint plus 20 cm rear ventilation clearance for the BH-90 Hematology Workstation reagent bay. The auto-loader rail is laser-calibrated at the factory and requires no field mechanical adjustment.`
   - **Sources**: `BH-90 Hematology Workstation Installation Manual` (p. 18)

5. **Question**: `warranty on mars`
   - **Score**: `0.2110` (< `0.25`)
   - **Abstained**: `true` (`suggest_ticket: true`)
   - **Answer**: `I couldn't find this in the approved documentation. Rather than guess, I can pass this to the Biorad support team.`
   - **Sources**: `[]`

## Seeded & Live Analytics Verification

- `GET /api/chat/conversations` returned `12` user-owned conversations, each reloading ordered messages via `GET /api/chat/conversations/{id}/messages`.
- `GET /api/admin/analytics?range=14` returned:
  - `totals`: `{"questions": 12, "abstained": 4}`
  - `abstain_rate`: `33.3`
  - `top_products`: `BA-480` (`3`), `BH-90` (`2`), `VQ-96` (`1`), `NS-XR200` (`1`)
  - `top_unanswered`: `warranty on mars` (`2`), `What is the BA-480 cold-chain warranty for lunar orbital stations?` (`1`), `What throughput does the NovaScan XR-200 handle, and what power supply does it require?` (`1`)
