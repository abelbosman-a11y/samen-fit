## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature-slug>/issues/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the project root. See `docs/agents/domain.md`.

## Working on this project

- The app is plain scripts, no build step, like the sibling project Leerspel: `index.html` loads `data/*.js` (strict JSON in a `var`) and `js/*.js` (modules that also load in Node for tests).
- Tests: `npm test` (Node's built-in test runner). The screen code is checked by hand in a phone-sized browser window.
- Every change goes to the `test` branch first (served at `/samen-fit/test/`); only after the parent has tried it does it go to `main`. See `README.md`.
- No personal data in the repository: names and training logs live in the browser (and later in Firebase under a secret code).
