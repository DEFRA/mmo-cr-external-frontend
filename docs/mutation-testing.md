# Mutation testing (proof of concept)

Line coverage tells you which code ran during the tests. It doesn't tell you whether a test would fail if
that code were wrong. Mutation testing checks that: [StrykerJS](https://stryker-mutator.io/) makes small
changes (mutants) to the source, such as `&&` to `||`, `<` to `<=` or `true` to `false`, and runs the
related unit tests against each one.

- **Killed**: a test failed, so the tests would catch this bug.
- **Survived**: every test still passed, so this behaviour is not really checked.
- **No coverage**: no test runs this code.

**Mutation score** = (killed + timeout) / (killed + timeout + survived + no coverage).

## Run it

```bash
npm run test:mutation
open reports/mutation/mutation.html     # every mutant, inline with the source
```

Mutate other files for one run:

```bash
npm run test:mutation -- --mutate "src/server/common/clients/ports-reference-data.js"
```

The run takes about 7 minutes for the default scope. It is incremental: a second run re-tests only mutants
whose source or tests changed (`reports/mutation/stryker-incremental.json`). Delete that file to force a full run.

In GitHub, run the **Mutation Testing** workflow from the Actions tab (optionally with a `mutate` glob). It
uploads the HTML report as the `mutation-report` artifact. It is not part of PR checks.

## Demo

- `npm run demo:mutation` walks through four hand-made mutants, step by step: plant one bug, run the related
  tests, see whether they catch it, undo it. Add `-- --stryker` to finish with Stryker doing the same for
  `favourite-ports.js`, before (75.51%) and after (100%) the new tests. `DEMO_AUTO=1` skips the pauses.
- [mutation-testing-explorer.html](./mutation-testing-explorer.html) is an animated walkthrough of the same
  exercises: open it in a browser, pick an exercise and press Play.

| Exercise | Planted bug                                    | Result with the original tests | Lesson                                  |
| -------- | ---------------------------------------------- | ------------------------------ | --------------------------------------- |
| 1a / 1b  | `&&` → `\|\|` in the favourite-port rule         | Survived (875 tests pass)      | 100% coverage, no check; the new test kills it |
| 2        | `MONTHS_IN_YEAR` 12 → 11                       | Killed (31 December test)      | Boundary tests with exact values work   |
| 3        | `return false` → `true` in an unreachable line | No coverage                    | Dead code: delete it                    |
| 4        | `^` removed from the number regex              | Survived                       | Equivalent mutant: accept it            |

## Configuration

[`stryker.config.mjs`](../stryker.config.mjs):

| Setting                       | Why                                                                                    |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| `testRunner: 'vitest'`        | Reuses `vitest.config.js`, so tests run exactly as in `npm test`                       |
| `mutate`                      | Starts with core business rules and security helpers (see Scope)                       |
| `coverageAnalysis: 'perTest'` | Runs only the tests that cover each mutant                                             |
| `incremental: true`           | Re-tests only what changed since the last run                                          |
| `thresholds`                  | Green at 90% and above, red below 80%. The run fails below 75% (`break`)               |

Supporting changes:

- `babel.config.cjs` returns an empty config when `STRYKER_RUN` is set. Stryker ships Babel 8 and reads this
  file while instrumenting, which fails with `@babel/preset-env` 7. Only the browser bundle uses this config,
  so the build is unchanged. Upgrading `@babel/preset-env` to 8 would remove the need for this.
- `.stryker-tmp/` (Stryker's sandbox) and `reports/` are ignored by git, Prettier, Docker and Vitest.
- Stryker is a dev dependency only. It adds 4 moderate `npm audit` advisories (through `minimatch`) and no
  critical ones, so `npm run security-audit` still passes.

## Scope and results

The proof of concept mutates five files that already had high line coverage. The first run was the
baseline; the second followed new unit tests for the survivors that mattered.

| File                                                   | Line coverage | Mutation score before | After       |
| ------------------------------------------------------ | ------------- | --------------------- | ----------- |
| `src/server/common/helpers/records/status-display.js`  | 100%          | 100%                  | 100%        |
| `src/server/common/helpers/auth/session.js`            | 100%          | 95.45%                | 95.45%      |
| `src/server/routes/trip-date/controller.js`            | 100%          | 91.89%                | 91.89%      |
| `src/server/common/helpers/journey/date-input.js`      | 98.5%         | 88.84%                | 93.30%      |
| `src/server/common/helpers/journey/favourite-ports.js` | 100%          | 75.51%                | **100%**    |
| **All (411 mutants)**                                  |               | **89.78%**            | **95.13%**  |

`favourite-ports.js` had 100% line coverage and still let 12 mutants survive: the rule "with no previous
trip port and exactly one favourite, offer that favourite" could be inverted (`&&` to `||`, the condition
forced `true` or `false`) without any test failing, because only route tests ran it. Direct tests in
`favourite-ports.previous-port.test.js` now kill all of them.

`date-input.js` had survivors for input such as `12abc`, `x2025`, a day of only spaces or `null`, the
combined "day and month" message and the default "real date" message. Those are now tested in
`date-input.test.js`. The 15 that remain can't be killed by any test:

- Dead code: the month 1–12 check in `isValidCalendarDate` (lines 42–43) is never reached, because
  `checkRealDate` rejects an invalid month before calling it.
- Redundant checks: the year and month comparisons (lines 49–51). Comparing the day alone rejects every
  date that rolled over.
- Equivalent mutants: the `^` anchor in `isNumeric` (a non-number still fails later as `NaN`), the year
  zero-padding (years are always 4 digits) and the `join('')` separator (at most two parts are named).

`session.js` and `trip-date/controller.js` only have log-field and display-text survivors, which are low value.

The incremental re-run took about 2 minutes, compared with 7 for the first full run.

## Using the results

1. Open the HTML report and filter to **Survived** and **No coverage**.
2. Kill the survivors that matter: boundaries, `&&`/`||`, regexes, returned values and error paths. Assert on
   exact values, not on "something came back".
3. Accept the ones that don't (log fields, display copy) with a reason:
   `// Stryker disable next-line StringLiteral: log field, not behaviour`.

## Rolling out

1. Widen `mutate` in stages: `helpers/journey`, `helpers/records`, `helpers/auth` and plugins, then
   `common/clients`, then route controllers. Leave templates, copy and static pages out.
2. Run nightly (incremental) and raise `break` as the score improves.
3. Then on PRs, mutate only the changed files:
   `npm run test:mutation -- --mutate "$(git diff --name-only origin/main -- 'src/server/**/*.js' | grep -v '\.test\.js$' | paste -sd, -)"`.
