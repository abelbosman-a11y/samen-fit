# 1: The doel rule and the oefeningen data

**What to build:** The pure `js/doel.js` (the doel rule, the niveau ladder, step 5 for seconds, never under 1) and the data files `data/oefeningen.js` and `data/schema.js` (trainingen A and B), with checks that the data is well-formed.

See `SPEC.md` (user stories 21 (see 15, 18), 4, 5, 7, 14).

**Blocked by:** none

**Status:** ready-for-agent

- [ ] All sets reached: +1 (+5 seconds); half or more missed: -1 (-5); one missed: same; never under 1 (5)
- [ ] Niveau up when the new doel reaches `omhoogBij`, starting at the next `startDoel`
- [ ] Oefeningen with ladders and a one-line explanation; schema A and B of 5 oefeningen each; data checks

## Comments

