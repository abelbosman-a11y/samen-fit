# Spec: Samen fit, working out at home together

Status: ready-for-agent

Vocabulary follows `GLOSSARY.md` (sporter, duo, training, oefening, set, herhaling, schema, doel, weekdoel, niveau, record, duocode).

## Problem Statement

Two people, a couple, want to start working out at home. They do nothing yet and have a rubber band and a pair of 2 kg weights. What they need most is something that keeps them going: seeing that they are getting better, and a reason to do it together. They are beginners, so they also need a schema they don't have to make themselves. Existing apps are mostly English, full of options for experts, or want accounts and subscriptions.

## Solution

A Dutch web app that runs in the browser on a phone, with no installation and no account. It has a schema of two trainingen (A and B) to alternate. In a training the app shows one oefening at a time; for every set each sporter fills in their own herhalingen, with a doel that grows (or shrinks) with how it went last time. They can work out together on one phone (two columns) or separately. A progress screen shows the week, how far each oefening has come ("toen en nu"), records and what they did together, and the app celebrates new records, reached weekdoelen and new niveaus. Progress is kept in the browser first; sharing and backup through Firebase come as a second step.

## User Stories

### The two of us

1. As a sporter, I want the app to ask for our two names the first time, so that it is ours.
2. As a sporter, I want to choose at the start of a training whether "I", "she" or "we" work out, so that we can work out together or on our own.
3. As a sporter, I want it to be exactly the two of us, so that there is nothing to add or remove.

### Schema and trainingen

4. As a sporter, I want a ready-made schema of two trainingen, A and B, each about 20 minutes with 5 oefeningen of 3 sets, so that I don't have to think of a plan.
5. As a sporter, I want the schema to need only my body weight, 2 kg weights and a rubber band, so that I can start at home.
6. As a sporter, I want the app to suggest the training that is next (A or B), and let me pick the other, so that we alternate but are never stuck.
7. As a sporter, I want a short explanation of every oefening, so that I know how to do it.
8. As a sporter, I want to be able to stop a training early, with what I did kept, so that a short day still counts for something.

### Doing a training

9. As a sporter, I want to see one oefening at a time with the set I am on, so that I can concentrate on it.
10. As a sporter, I want to fill in my herhalingen (or seconds) per set with a plus and a minus, starting at my doel, so that I only change it when it was different.
11. As a duo working out together, I want two columns, one for each of us, and one ✓ that closes the set for both, so that we do it at the same time.
12. As a sporter working out alone, I want to see only my own column.
13. As a sporter, I want a rest timer that counts down after every set and can be skipped, so that I rest long enough.
14. As a sporter, I want oefeningen like the plank to count seconds, so that they fit what they are.

### Doel and niveau

15. As a sporter, I want my doel for an oefening to be based on the last time I did it: all sets reached makes it one higher (five seconds for seconds), half or more missed makes it one lower, one set missed keeps it, never under 1, so that it follows how I am doing.
16. As a sporter, I want the doel not to depend on weeks, so that two trainingen one week and three the next is no problem.
17. As a sporter, I want to change my doel and niveau before I start an oefening, so that I am in charge.
18. As a sporter, I want every oefening to have a ladder of niveaus, and to go up one when my doel gets high ("Nieuw niveau!") with a lower doel, so that it stays a challenge.

### Weekdoel

19. As a sporter, I want a weekdoel that starts at 2 trainingen per week, on any days, so that it is doable.
20. As a sporter, I want the app to suggest 3 after I reached the weekdoel two weeks in a row, and to let me choose, so that it grows with me.
21. As a sporter, I want a training that I stopped early to count when I did at least half of its oefeningen.
22. As a sporter, I want my own weekdoel, so that we don't have to be equal.

### Voortgang

23. As a duo, I want a progress screen with this week: a dot for every training per sporter towards the weekdoel.
24. As a sporter, I want for every oefening a chart of my best set per training, so that I see I am getting better.
25. As a sporter, I want "toen en nu": my first training in an oefening next to my best now ("push-ups 5 → 12"), so that progress is clear.
26. As a sporter, I want my records, per oefening and niveau.
27. As a duo, I want a total of how many trainingen and herhalingen we did, and how many together.
28. As a duo, I want a small celebration for a new record, a reached weekdoel, a new niveau, and when we both reached our weekdoel, so that it feels good.

### Interface and keeping the data

29. As a sporter, I want everything in Dutch, with big buttons for a phone held upright.
30. As a sporter, I want the app to open without internet once it has been opened before.
31. As a parent of the data, I want the logboek saved automatically in the browser, with nothing to press, and an update never to lose it.

### Sharing (second step)

32. As a duo, I want the same logboek on both phones and a back-up, through a secret duocode in a link or QR code, so that nothing is lost and either of us can log.
33. As a duo, I want trainingen done on two phones at the same time to be merged without losing any.

## Implementation Decisions

- **Plain web app**, no build step, like Leerspel: `index.html`, `css/stijl.css`, `data/*.js` (strict JSON in a `var`, as in Leerspel's ADR 0001), `js/*.js` as modules that also load in Node for tests, a service worker for offline.
- **Modules** (no DOM code, tested through their interface): `js/doel.js` (the doel rule and niveau ladder, pure functions) and `js/samenfit.js` (the logboek: the two sporters, trainingen, the training in progress, weeks, records, voortgang, celebrations). `js/scherm.js` draws screens and turns taps into module calls; every rule lives in the modules.
- **Opslag**: one versioned record `{ versie, sporters: [{ id, naam, weekdoel }], trainingen: [...] }` saved under the name `samen-fit` (`samen-fit-test` on the test version), through an opslag module like Leerspel's so that sharing can be added later without touching the rules.
- **Training record** (never changed after it is saved, with a unique id, so merging later is a union): `{ id, tijd, dag, door: [sporterIds], oefeningen: [{ oefening, perSporter: { <id>: { niveau, doel, sets: [numbers] } } }] }`. It holds the doel and niveau that were used, so the next doel is a function of the last training of that sporter and oefening (no stored state).
- **Schema** in `data/schema.js` (trainingen A and B and their oefeningen with sets) and `data/oefeningen.js` (naam, one-line explanation, `soort` herhalingen or seconden, and the ladder of niveaus with their `startDoel` and `omhoogBij`).
  - Training A: push-up, squat, glute bridge, plank (seconds), row with the rubber band.
  - Training B: lunge, bicep curl (2 kg), dead bug, shoulder press (2 kg), superman.
- **Doel rule**: after a training, per sporter and oefening: every set at or above the doel: doel + 1 (+ 5 for seconds); half or more of the sets under the doel: doel − 1 (− 5); otherwise the same; never under 1 (5 for seconds). When the new doel reaches the niveau's `omhoogBij` and there is a harder niveau, the next niveau starts at its `startDoel`.
- **Next training**: A or B, whichever the chosen sporters did not do last.
- **Weeks** run Monday to Sunday in the device's time. A training counts for a sporter who took part. A training counts when at least half of its oefeningen were done.
- **Weekdoel**: per sporter, starts at 2; after two weeks in a row at it, the app offers 3 (and keeps asking again only when that week is over).
- **Records**: the most herhalingen (or seconds) in one set, per sporter, oefening and niveau.
- **Celebrations**: returned by the module when a training is finished: new record, weekdoel reached (this training made the count reach it), new niveau, and both reached the weekdoel this week.
- **Screen**: home (this week and the start button), choose who and which training, the training (one oefening at a time, a column per sporter, ✓, rest timer), finished (summary and celebrations), progress (this week, per oefening with a chart and toen en nu, records and totals), settings (names, weekdoel).
- **Hosting**: GitHub Pages from this repository through a GitHub Action: `main` is published at `/samen-fit/` and the `test` branch at `/samen-fit/test/`. The repository is public and contains no personal data. The parent turns on Pages with the source "GitHub Actions" once.
- **Sharing (second step)**: Firestore in the Leerspel Firebase project, a `duos` collection with one document per duo named by a long secret duocode, plain `fetch` on the REST API, rules extended once by the parent (as for Leerspel's `gezinnen`, docs/adr/0003 there). Merge: the union of trainingen by id; sporters' names and weekdoel by the latest change.

## Testing Decisions

- **What a good test is**: tests use the modules' public interface the way a sporter would: start a training, log sets, finish, and assert what a sporter would notice (the next doel, the niveau, the week count, the record, the celebrations), not internal structures.
- **Seams**: `js/doel.js` as pure functions; `js/samenfit.js` with an in-memory opslag and an injected clock.
- **Key scenarios**: the doel rule (all reached, one missed, half missed, never under 1, seconds in steps of 5, niveau up and its start doel); the doel after the last training of that sporter and oefening, independent of weeks; the next training alternates; "we" fills two columns and "I" one; stopping early keeps what was done and counts from half the oefeningen; weeks from Monday; the weekdoel suggestion after two weeks; records per niveau; toen en nu; totals and together; celebrations; the record survives reopening; two spelers' data stays separate.
- **Data checks**: every oefening has a ladder with ascending `omhoogBij`; the schema only names known oefeningen; every training has 5 oefeningen.
- **Offline list**: a test checks that the list of files the service worker keeps names exactly the app's files.
- **Not automatically tested**: the screen code (layout, animations, taps); checked by hand in a phone-sized window.

## Out of Scope

- Accounts, logins, mail or passwords; subscriptions; ads.
- Sound and spoken instructions; vibration; reminders and notifications (a web app can't send them reliably).
- Videos or pictures of the oefeningen (a short written explanation for now).
- Food and weight tracking.
- Making your own schema or oefeningen (the ready-made schema can only be followed; custom ones can come later).
- A streak (reeks) and joker weeks.
- More than two sporters.
- Languages other than Dutch.

## Further Notes

- The parent is a data scientist; the logboek must stay readable, and progress is the point of the app.
- The names of the two sporters are kept out of the repository: they are typed into the app and live in the browser.
- Ideas parked for later: a hold timer for the plank, own schemas, a "make it easier today" button, weight for the 2 kg oefeningen as a second number.
