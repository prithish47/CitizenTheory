# CitizenTheory release notes

## Round 3 — layout checkpoint

- The compact layout uses the root container's aspect ratio, a fixed dock, a larger presentation-only board mapping, temporary toast messages, and a fixed result action bar. Simulation coordinates and rules are unchanged.
- Local mocked-browser measurements show plotted areas of 100.9 CSS px at 390×844, 92.8 px at 360×640, and 151.1 px at 900×745. The board region remained stable when selecting a plot and a shop. A device-scale-2 browser produced an 860×940 backing canvas and accepted a plot tap.
- The screenshot workflow uses mock daily, progress, and Council responses. Captures are saved under `docs/screens/round3/`; they do not establish behavior in the Reddit webview. Real-phone performance and Devvit font loading still need verification.
- `Math.hypot` remains in `src/shared/simulation.ts`. Replacing it could change the existing outcomes, and identical replay across Chrome, iOS Safari, and Node 22 has not been demonstrated. Server-verified rankings must remain disabled until this is resolved and tested.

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
