# TedBus

Bus booking platform (Angular 17 + Express + MongoDB Atlas) with community, notifications, route planner, i18n (en/hi/te/ta), dark mode and route reviews.

- Setup, env vars and deployment: see [DEPLOYMENT.md](DEPLOYMENT.md) and `frontend/server/.env.example`
- Report: `TedBus_Internship_Report.docx` · Demo script: `DEMO_SCRIPT.md` · Links sheet: `LINKS.md`

## Structure
- `frontend/` Angular app (`src/app/Component/*`, services, `i18n/translations.ts`)
- `frontend/server/` Express API (`routes/`, `models/`, `services/`, `tests/`)
- `netlify.toml` (in `frontend/`) and `render.yaml` deployment configs

## Tests
`cd frontend/server && npm test` (17 tests). Frontend: `cd frontend && npm test` (Karma, needs Chrome).
