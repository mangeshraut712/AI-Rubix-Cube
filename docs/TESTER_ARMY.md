# Official cube end-to-end journeys

Versions pinned: official e2e 0.26.1, @e2e-dev/web 0.17.2, Playwright 1.65.1; Three.js 0.128.0 matches the existing r128 application. Use Node 22.22.3+ or 24.8+ and Python 3. No model keys or agent calls are needed. SDK telemetry is disabled.

```sh
npm ci
npx playwright install chromium
npm run build
npm run test:tester-army
```

The standalone 2×2 test build copies the existing frontend/public/legacy-2x2-solver app and locally installed Three/OrbitControls into ignored `dist/`, replacing only its two CDN script URLs in the built HTML. The managed HTTP server binds an isolated loopback port and exits after the run. Existing direct-source HTML remains usable with its original CDN URLs.

## Implemented flow matrix — 13 journeys

| Journey | Concrete postconditions |
| --- | --- |
| Actual WebGL and manual moves | Renderer draws real cube; all twelve move buttons and inverse pairs return the exact 24-sticker solved state; each color remains four stickers; GPU geometry count stays at initial value; already-solved status |
| BFS solve | Actual repeated R half-turn solved in two moves, exact solution replay and final state, two completed move badges, controls re-enabled |
| A* solve | Same exact half-turn/replay/state checks |
| IDA* solve | Same exact half-turn/replay/state checks |
| Settings, scramble, busy/reset | Actual range controls update length/speed; generated five-move scramble replays to displayed state; overlapping moves are blocked and Reset cancels playback; reset clears state and scramble |
| Keyboard/help/camera | Arrow changes camera position; H opens help; modal prevents cube shortcuts; Escape and close button close help; R resets; Enter on solved cube reports already solved |
| Layout | Actual rendered 375px and 1440px views, canvas containment and zero horizontal overflow; screenshots inspected |
| Missing graphics dependency | Blocked Three script yields explicit fallback notice; logical moves and solver remain functional |
| Background worker | Real HTTP-loaded worker BFS solution replays to exact solved state |
| Python archive flows | Actual Part 1 demo; Part 2 BFS including already-solved input, IDS with exact two-move result and verified final state, scramble, demo and short benchmark summaries |
| Reduced motion and WebGL failure | Real Chromium reduced-motion media disables CSS animation/confetti; Chromium launched with WebGL disabled shows fallback and still solves |

The SDK does not expose `emulateMedia`, so the final journey launches/cleans up two Playwright browsers against the same managed app within its official SDK test. It changes real browser settings rather than mocking cube state or drawing a substitute cube.

## Bugs reproduced and fixed

- A* returned four moves for `R R`, although the exact inverse solves it in two. Rejecting all consecutive same-face quarter turns removed valid half-turn paths. JavaScript main/worker and Python search routines now prune only immediate inverse moves.
- The renderer leaked geometries: twelve manual moves grew the actual GPU geometry counter from 9 to 108. The current engine reuses its cube geometry and materials; the regression holds the counter at its initial value.
- Overlapping asynchronous scramble/solve/manual/reset operations could mutate the same state. A busy guard disables mutation controls and blocks keyboard mutation during the active operation. Reset cancels pending playback.
- Missing Three/WebGL previously aborted initialization. An explicit notice retains genuine logical controls, ASCII color layout and solving, while hiding the unavailable canvas. Camera shortcuts are guarded in this state.
- Reduced-motion media now skips game animation waits, CSS animations and confetti. Displayed iterative-deepening algorithm name is IDA*.
- Python CLI treated an empty solution as failure. Already-solved inputs now succeed, and IDS reports replay verification.
- Python benchmark with zero tests divided by zero. Positive test count and scramble length are validated. An optional third argument chooses scramble length: `python3 'Part 2/RubiksCube.py' benchmark 1 2` runs both real algorithms on a short scramble.

## Explicit limits

The Python benchmark journey uses a short scramble. It does not establish worst-case search performance or correctness for every state. The standalone journeys exercise the legacy 2×2 solver on Chromium. The main 3×3 practice application has a separate build and test suite in `frontend/`.

## Focused mobile touch checks

The two additional journeys check visible mobile buttons, selects and the help close button for 44px minimum dimensions at 375px, perform a manual move and reset, and check compact controls at 1440px. Both widths are checked for horizontal overflow.

Run the focused checks with `E2E_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1 npx e2e run --config e2e.touch.config.mts`. Their ignored output is `.e2e-touch-20261004/`.
