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

## Scope and baseline

The proof of concept mutates five files that already have 92–100% line coverage:

| File                                                 | Mutation score | Survived + no coverage |
| ---------------------------------------------------- | -------------- | ---------------------- |
| `src/server/common/helpers/records/status-display.js` | 100%           | 0                      |
| `src/server/common/helpers/auth/session.js`          | 95.45%         | 2                      |
| `src/server/routes/trip-date/controller.js`          | 91.89%         | 3                      |
| `src/server/common/helpers/journey/date-input.js`    | 88.84%         | 25                     |
| `src/server/common/helpers/journey/favourite-ports.js` | 75.51%       | 12                     |
| **All**                                              | **89.78%**     | **42 of 411**          |

What the survivors showed, despite high coverage:

- `date-input.js`: removing `^` or `$` from the whole-number check `/^-?\d+$/` passes every test, so input
  such as `12abc` is never tested. The month range check (1 to 12) is never reached by a test.
- `favourite-ports.js`: the rule "with no previous trip port and exactly one favourite, confirm that
  favourite" can be inverted (`&&` to `||`, the condition forced `true` or `false`) without a test failing.
- `session.js` and `trip-date/controller.js`: only log fields and display text survive. These are low value.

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
