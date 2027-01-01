/**
 * StrykerJS mutation testing (proof of concept).
 *
 * Coverage shows which code ran under test; mutation testing shows whether the tests would notice if
 * that code were wrong. Stryker makes small changes (mutants) to the source, runs the related tests, and
 * a mutant that no test fails on has "survived". See docs/mutation-testing.md.
 *
 * Scope starts with core business rules and security-critical helpers. Widen `mutate` in stages, or
 * override it for one run: npm run test:mutation -- --mutate "src/server/common/clients/**\/*.js"
 */
// @ts-nocheck

export default {
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.config.js' },
  mutate: [
    'src/server/common/helpers/journey/date-input.js',
    'src/server/common/helpers/journey/favourite-ports.js',
    'src/server/common/helpers/records/status-display.js',
    'src/server/common/helpers/auth/session.js',
    'src/server/routes/trip-date/controller.js'
  ],
  coverageAnalysis: 'perTest',
  // Re-tests only mutants whose code or tests changed since the last run
  incremental: true,
  incrementalFile: 'reports/mutation/stryker-incremental.json',
  // Score bands for the report; the run fails below `break`
  thresholds: { high: 90, low: 80, break: 75 },
  reporters: ['clear-text', 'progress', 'html', 'json'],
  htmlReporter: { fileName: 'reports/mutation/mutation.html' },
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
  tempDirName: '.stryker-tmp',
  timeoutMS: 20000
}
