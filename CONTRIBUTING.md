# Team guide

How we work in this repo during the hackathon. Keep it simple; keep `main` working.

## Branches

- `main` always runs. Nobody pushes straight to `main`.
- Work on a branch named `<area>/<short-task>`:
  - `ai/understand-prompt`
  - `backend/firestore-schema`
  - `frontend/command-centre-map`
  - `eval/run-harness`
- Open a pull request into `main`. One other member glances at it and merges.
- Small and often beats big and late: merge at least once a day.

## Commits

Write what changed, in plain words:

```
add Sinhala voice note test to understand step
fix duplicate merge when location is missing
```

## Who owns what

| Folder | Owner |
| --- | --- |
| `backend/pipeline/` | AI lead |
| `backend/intake/`, `backend/agent/` | Backend lead |
| `frontend/` | Frontend lead |
| `eval/`, `docs/` | Data and story lead |

Ask the owner before making big changes in their folder.

## Secrets

- Never commit API keys, `.env`, or service account JSON files.
- Add new variables to `.env.example` with an empty value so others know they exist.
- If a key is committed by mistake, tell the team and rotate the key immediately.

## Data

- Use only the synthetic Sahana-120 data and our own "flood drill" group.
- Never add real messages, names or phone numbers from real relief groups.

## Issues

Use GitHub Issues for tasks and bugs. Labels:

- `core` — must ship (voice → case → map → merge → rank, eval, video)
- `extra` — only if the core works
- `bug`
- `blocked` — needs help; mention it at the daily check-in

## Bonus proof

Save screenshots in `docs/bonus/`:

- every Gemini credit claim
- the project open in Google Antigravity

## Definition of done

A task is done when it is merged to `main`, it runs on another member's machine, and the README's "What works today" list is updated.
