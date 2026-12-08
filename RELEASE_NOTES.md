# CitizenTheory release notes

## Round 3 final status

- Phase 0 delivered the responsive board and fixed dock. Phase 1 delivered the local gossip feed, a worker-driven rival, and daily stars. The client and server stars flags are enabled after unit and mocked-browser checks. Actual Reddit Redis persistence, concurrent voting, and worker loading remain unverified.
- Phases 2, 3, and 4 were cut for time. The verified leaderboard, social-proof counter, timeline, Gazette, slow-motion inspection, Needs Lens, and catchment display are disabled. No leaderboard scores are presented as server-verified.
- The final 4× CPU trace, iOS Safari/Node 22 replay comparison, and injected-clock UTC rollover integration test were not completed. The simulation still uses `Math.hypot`, so cross-engine score identity is unproven. Fonts are bundled, but their loading in the Devvit webview has not been verified.
- Final flags in `src/client/features.ts` are on for `compactLayout`, `gossip`, `rival`, and `stars`, and off for `leaderboard`, `socialProof`, `timeline`, `gazette`, `slowMotion`, `needsLens`, and `catchment`. `src/server/features.ts` enables `stars`.
- The local screenshot set is in `docs/screens/round3/`. These captures use mocked daily, Council, progress, and stars endpoints and do not replace an actual Reddit playtest. The rival-town toggle and result stars were checked in the 390×844 mock run.

### Final manual checklist

- [ ] Test on a real phone in the Reddit app and in the 900×745 desktop modal, including font loading and frame rate.
- [ ] Have a second account open and play the public demo post, then test the Council vote with both accounts.
- [ ] Open the post while logged out and confirm play works and account-only features fail gracefully.
- [ ] Check a full run started after 05:30 IST on December 9, including daily scenario, stars, progress, and the following day's Council.
- [ ] Test a run crossing UTC midnight, and verify the correct date for Council and streaks.
- [ ] Verify clipboard fallback and reduced-motion and mute settings on an actual device.

For a playtest upload, run `npm run login` if needed, then `npm run test:types`, `npm run lint`, `npm run test:unit`, `npm run build`, `npm run deploy`, and `npm run dev`.

## Round 3 — layout checkpoint

- The compact layout uses the root container's aspect ratio, a fixed dock, a larger presentation-only board mapping, temporary toast messages, and a fixed result action bar. Simulation coordinates and rules are unchanged.
- Local mocked-browser measurements show plotted areas of 100.9 CSS px at 390×844, 92.8 px at 360×640, and 151.1 px at 900×745. The board region remained stable when selecting a plot and a shop. A device-scale-2 browser produced an 860×940 backing canvas and accepted a plot tap.
- The screenshot workflow uses mock daily, progress, and Council responses. Captures are saved under `docs/screens/round3/`; they do not establish behavior in the Reddit webview. Real-phone performance and Devvit font loading still need verification.
- `Math.hypot` remains in `src/shared/simulation.ts`. Replacing it could change the existing outcomes, and identical replay across Chrome, iOS Safari, and Node 22 has not been demonstrated. Server-verified rankings must remain disabled until this is resolved and tested.

## Round 3 — core-loop checkpoint

- Gossip observes decisions and purchases outside the simulation, rate-limits and deduplicates lines, and opens the citizen inspector on tap. The rival runs a separate seeded simulation in a worker and exposes its score, layout, and opening moves.
- Daily Stars has a headless calculation, per-scenario thresholds, and a Redis persistence path. Its client and server flags are on after unit and mocked-browser checks. Concurrent Redis behavior and a signed-in Devvit integration have not been verified. The goals are self-reported until replay verification exists.
- Gossip and rival were exercised in a mocked browser at four sizes. The observer and rival have tests confirming they do not alter an independent player run. Real Reddit worker loading and frame rate remain unverified.

Rival score medians over ten seeds per scenario, all with the wages modifier:

| Scenario | Cheap | Premium | Adaptive |
| --- | ---: | ---: | ---: |
| Student Town | 361.5 | 382 | 358 |
| Tourist Boom | 387 | 393 | 417 |
| Recession | 386.5 | 375.5 | 382.5 |

Daily Stars harness counts below are successes out of ten seeds for Silver / beat the selected rival / balanced / all three. The selected date uses the cheap rival. Balanced thresholds are 58%, 63%, and 55% for Student, Tourist, and Recession respectively.

| Scenario | Idle | Restaurant | Cheap | Expensive | Mixed | Adaptive |
| --- | --- | --- | --- | --- | --- | --- |
| Student | 0/0/0/0 | 0/0/0/0 | 0/0/10/0 | 5/10/0/0 | 10/10/0/0 | 0/4/0/0 |
| Tourist | 0/0/0/0 | 0/0/0/0 | 10/0/10/0 | 10/10/0/0 | 10/10/3/3 | 10/10/4/4 |
| Recession | 0/0/0/0 | 0/0/0/0 | 10/0/10/0 | 1/0/0/0 | 10/9/0/0 | 7/2/10/2 |

Each individual goal is reachable in each scenario in this limited sweep. These policy results do not establish first-time player difficulty.

## Phase 1 — correctness

- Shop details refresh while selected, shop bodies take tap priority, the inspector reports utility terms and availability, and the HUD shows net worth.
- Results use the full page, vote counts use singular or plural, the title is corrected, and replay resets the board and status.
- Automated tests cover determinism, money and queue invariants, and two citizen explanation cases. Shop switching, the inspector, and replay have not been verified in a browser or on Reddit.

## Phase 2 — town readability

- Added shop icons, prices and activity, queue positions, service progress, homes, need indicators, live welfare, sale feedback, and a reduced-motion control.
- Construction drop-in, sparkles, and a complete idle-at-home presentation were skipped. Queue positions are visual offsets from the simulation and have not been checked on a touch device.
- Playwright and Puppeteer are not installed. The Devvit playtest failed to start with a 401 fetching user information, even after retrying outside the sandbox. It also reported the Windows `EPERM` watcher warning. Screenshots at 390×844, 360×640, and 1280×800 were not captured. Use the checklist below before release.

## Phase 3 — game feel

- Added a Ready screen, projected score, scenario colors, sound and haptic controls, a lunch-rush message, and price-impact feedback. The impact comparison runs a copy of the current simulation with the old price and does not change the live simulation.
- Rating markers were added in Phase 5. A time-of-day tint, payday pulse, and distinct scenario props were skipped. Redirect effects and sound have not been verified in Reddit or profiled for frame rate.

## Phase 4 — results and retention

- Added score components, need-level welfare, top business, a measured best move, a need-based suggestion, Council effects and tomorrow's scenario. Copying includes the scenario, rating, and a selectable fallback. Server-side progress stores a streak and personal best for signed-in users.
- The optional build undo and demolition were skipped. Rating count-up was added in Phase 5, while a separate animated rating stamp was skipped. Redis progress, voting, and sharing require a signed-in playtest.

## Phase 5 — balance

Run `node --experimental-strip-types --no-warnings=ExperimentalWarning tools/balance.ts` to reproduce the sweep. Each policy uses the same ten seeds per scenario, with the wages modifier. Values below are medians.

| Scenario | Policy | Score | Customers | Welfare | Cash |
| --- | --- | ---: | ---: | ---: | ---: |
| Student | Idle | 169 | 0 | 20.7% | $700 |
| Student | Restaurant | 243 | 37 | 29.7% | $795 |
| Student | Cheap | 361.5 | 144.5 | 65.8% | $414 |
| Student | Expensive | 380.5 | 77.5 | 40.6% | $842 |
| Student | Mixed | 418.5 | 116.5 | 56.1% | $774.5 |
| Student | Adaptive | 358 | 131.5 | 60.5% | $485.5 |
| Tourist | Idle | 170.5 | 0 | 20.5% | $700 |
| Tourist | Restaurant | 255.5 | 39 | 32.2% | $809 |
| Tourist | Cheap | 387 | 161 | 69.1% | $458.5 |
| Tourist | Expensive | 534.5 | 115 | 55.0% | $1,246.5 |
| Tourist | Mixed | 484 | 138.5 | 64.9% | $904.5 |
| Tourist | Adaptive | 417 | 148 | 65.5% | $631.5 |
| Recession | Idle | 171 | 0 | 21.8% | $700 |
| Recession | Restaurant | 269 | 38.5 | 35.7% | $805.5 |
| Recession | Cheap | 386.5 | 155.5 | 69.7% | $451 |
| Recession | Expensive | 367 | 76 | 41.5% | $793.5 |
| Recession | Mixed | 399.5 | 111 | 54.6% | $729.5 |
| Recession | Adaptive | 382.5 | 140 | 64.4% | $506 |

Mixed and adaptive medians exceed idle and the single restaurant in every scenario. Cheap does not lead all three. Both cheap and expensive policies reach Silver in the sweep, though not in every scenario. At least three citizens chose the first café within five simulated seconds in all 30 seed/scenario checks. Human visibility of those movements remains unverified.

Bronze is 240, Silver 380, and Gold 405. The combined adaptive median was 382.5 and its 75th percentile was 405. No economy constants or rules version were changed.

## Phase 6 — release hardening

- Added retry controls for daily loading and Council failures, a clipboard fallback, a canvas description, and a resume guard for backgrounded frames. Existing buttons are keyboard reachable.
- Four repository checks pass. No sustained-frame-rate measurement, screen-reader session, device layout screenshot, or real Reddit playtest was completed. Progress and Council data are stored in Redis, but concurrent and midnight behavior has not been integration-tested.
- The requested tRPC stack is not integrated. Current game endpoints use Hono JSON routes. The simulation uses direct movement and records actions, but a general action-log replay API is not implemented.
- Some interactions are unfinished, including build undo, richer construction feedback, and verified touch selection of queue members. Treat this build as a candidate for playtesting, not a verified release.

## Manual checklist

- [ ] Log in to Devvit again, start the playtest, and open it in the Reddit mobile app. Test 390×844 and 360×640 layouts, large tap targets, safe areas, and reduced motion.
- [ ] Test desktop at 1280×800. Build, change a price, watch for redirects, select a citizen and a shop, then check live sales and waiting counts.
- [ ] Finish a run, review and copy the result, test clipboard denial, replay, and background/resume the app.
- [ ] Open the public demo post from a second Reddit account and complete a run.
- [ ] Vote with two accounts, change a vote, and verify totals and the following day's modifier.
- [ ] Exercise a vote and daily challenge at UTC midnight, including simultaneous requests.
- [ ] Check streak and personal best across consecutive UTC days and repeated runs.
- [ ] Watch frame rate with 30 citizens, full queues, sound, and effects. Test with reduced motion enabled.
- [ ] Test keyboard navigation and the canvas description with a screen reader.

## Playtest upload

```sh
npm run login
npm run test:types
npm run lint
npm run test:unit
npm run build
npm run deploy
npm run dev
```

`npm run deploy` uploads the build after its type and lint checks. `npm run dev` starts a Reddit playtest. The configured subreddit remains unchanged.
