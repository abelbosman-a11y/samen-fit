# Samen fit

Een Nederlandse fitness-app voor twee: trainingen A en B thuis (eigen lichaamsgewicht, 2 kg en een rekband), per sporter een eigen doel dat meegroeit, weekdoelen, voortgang en kleine feestjes. Zie `SPEC.md` en `GLOSSARY.md`.

## Draaien en testen

- Open `index.html` in een browser (geen build nodig), of serveer de map.
- `npm test` draait de tests.
- Voeg je een bestand toe? Draai `node tools/bestandenlijst.js` (de test controleert dit).

## Online

De GitHub Action in `.github/workflows/pages.yml` zet de tak `main` op `/samen-fit/` en de tak `test` op `/samen-fit/test/`. Eerst op `test`, pas daarna op `main`. Eenmalig: Settings → Pages → Source: *GitHub Actions* (de repo moet publiek zijn voor gratis Pages).
