# Readline

Regional reading-level copy desk for civic, political, and marketing drafts.

## Features
- **Geographic Literacy Calibration:** Zoom across Country, State, and Municipality/County levels with NCES PIAAC and Census ACS-grounded reading-grade distributions.
- **Population Reach Targeting:** Target any share of local adults (50% to 95%) and view the corresponding reader percentile and target grade live on a distribution chart.
- **Interactive Inline Highlighting:** OpenAI Structured Outputs identify verbose phrases, jargon, long sentences, and audience-fit friction with one-click inline patching.
- **Calibrated Rewrites & Word-Level Diff:** Generate full rewrites (`Preserve voice`, `Campaign direct`, `Plain civic`) with before/after local reach metrics and redline diffs.
- **Transparent OpenAI Model Router:** Automatically routes across `gpt-4.1-mini` (fast), `gpt-4.1` (standard), and `gpt-5` (deep) based on draft length, grade gap, and task type, with manual tier override.
- **Fail-Fast Guarantee:** Requires `OPENAI_API_KEY` on the server with zero heuristic or mock fallback.

## Environment Variables
Set these in Railway Service Variables (never commit secrets):

- `OPENAI_API_KEY` (required): Server-side OpenAI API key.
- `OPENAI_MODEL_FAST` (optional, default `gpt-4.1-mini`)
- `OPENAI_MODEL_STANDARD` (optional, default `gpt-4.1`)
- `OPENAI_MODEL_DEEP` (optional, default `gpt-5`)
- `RAILWAY_VARIABLES_URL` (optional): Direct link to the Railway Service Variables screen surfaced when `OPENAI_API_KEY` is unset.

## Local Development
```bash
npm install
npm run dev
```
