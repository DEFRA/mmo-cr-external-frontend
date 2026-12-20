#!/usr/bin/env bash
# Mutation testing demo: plants one small bug ("mutant") at a time, runs the related unit tests, and shows
# whether the tests catch it (killed) or not (survived). Every change is undone, even if you press Ctrl+C.
#
#   npm run demo:mutation              # step by step, press Enter to continue
#   npm run demo:mutation -- --stryker # also let Stryker do it automatically at the end (~4 min)
#   DEMO_AUTO=1 npm run demo:mutation  # no pauses
#
# See docs/mutation-testing.md and docs/mutation-testing-explorer.html.
set -euo pipefail

cd "$(dirname "$0")/.."

PORTS=src/server/common/helpers/journey/favourite-ports.js
DATES=src/server/common/helpers/journey/date-input.js
NEW_TEST=src/server/common/helpers/journey/favourite-ports.previous-port.test.js
WITH_STRYKER=false
[[ "${1:-}" == "--stryker" ]] && WITH_STRYKER=true

if [[ -t 1 ]]; then
  BOLD=$'\e[1m' DIM=$'\e[2m' RED=$'\e[31m' GREEN=$'\e[32m' YELLOW=$'\e[33m' CYAN=$'\e[36m' RESET=$'\e[0m'
else
  BOLD='' DIM='' RED='' GREEN='' YELLOW='' CYAN='' RESET=''
fi

if [[ -n "$(git status --porcelain -- "$PORTS" "$DATES" "$NEW_TEST")" ]]; then
  echo "${RED}Commit or stash your changes to $PORTS, $DATES and $NEW_TEST first.${RESET}"
  exit 1
fi

restore() {
  git checkout -q -- "$PORTS" "$DATES"
  if [[ -f "$NEW_TEST.hidden" ]]; then mv "$NEW_TEST.hidden" "$NEW_TEST"; fi
}
trap restore EXIT

pause() {
  [[ -n "${DEMO_AUTO:-}" ]] && return
  read -r -p "${DIM}Press Enter to continue...${RESET}" _
}
title() { printf '\n%s══ %s ══%s\n' "$BOLD$CYAN" "$1" "$RESET"; }
say() { printf '%s\n' "$*"; }

# Replaces text on one file (literal match) and fails loudly if nothing changed
plant() {
  local file=$1 from=$2 to=$3
  FROM="$from" TO="$to" perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$file"
  if git diff --quiet -- "$file"; then
    echo "${RED}Could not plant the mutant in $file: the code has changed since this demo was written.${RESET}"
    exit 1
  fi
  say "${BOLD}Mutant planted in $file:${RESET}"
  git --no-pager diff -U0 -- "$file" | grep -E '^[-+][^-+]' | sed -e "s/^-/${RED}-/" -e "s/^+/${GREEN}+/" -e "s/\$/${RESET}/"
}

# Runs every test related to a source file, optionally without the tests added by the POC
run_tests() {
  local file=$1 exclude=${2:-}
  local args=(related "$file" --run --reporter=dot)
  [[ -n "$exclude" ]] && args+=(--exclude "$exclude")
  say "${DIM}\$ vitest ${args[*]}${RESET}"
  local out status=0
  out=$(TZ=UTC AWS_EMF_ENVIRONMENT=Local npx vitest "${args[@]}" 2>&1) || status=$?
  printf '%s\n' "$out" | grep -E 'Test Files|Tests  ' || true
  printf '%s\n' "$out" | grep -E '^ FAIL ' | sed -E 's#src/server/common/helpers/journey/##' | sort -u | head -3 || true
  if [[ $status -eq 0 ]]; then
    say "${RED}${BOLD}→ SURVIVED${RESET}: every test passed, so nothing noticed the bug."
  else
    say "${GREEN}${BOLD}→ KILLED${RESET}: a test failed, so the tests protect this logic."
  fi
}

undo() {
  git checkout -q -- "$PORTS" "$DATES"
  say "${DIM}(change undone)${RESET}"
}

title 'Mutation testing in 4 exercises'
say "Line coverage tells you a line RAN during the tests. Mutation testing asks:"
say "${BOLD}if this line were wrong, would any test fail?${RESET}"
say "You'll play Stryker: plant one bug, run the tests, see if they catch it."
pause

# ── Exercise 1a ──────────────────────────────────────────────────────────────────────────────────
title 'Exercise 1a · a rule with 100% line coverage, original tests'
say "favourite-ports.js line 28: offer the only favourite port when there is no previous trip."
say "  previous == null ${BOLD}&&${RESET} codes.length === 1   → change ${BOLD}&&${RESET} to ${BOLD}||${RESET}"
say "Bug: a fisher with TWO favourites is asked 'Was Plymouth the port...?' on their first trip."
pause
plant "$PORTS" 'previous == null && codes.length === 1' 'previous == null || codes.length === 1'
run_tests "$PORTS" '**/favourite-ports.previous-port.test.js'
say "Why: 58 test files run this line, but none checks its result for 'two favourites, no previous trip'."
undo
pause

# ── Exercise 1b ──────────────────────────────────────────────────────────────────────────────────
title 'Exercise 1b · same bug, with the tests added in this POC'
plant "$PORTS" 'previous == null && codes.length === 1' 'previous == null || codes.length === 1'
run_tests "$PORTS"
say "The new test asserts the exact result: two favourites + no previous trip → ${BOLD}undefined${RESET}."
say "Coverage is still 100%. Only the strength of the tests changed."
undo
pause

# ── Exercise 2 ───────────────────────────────────────────────────────────────────────────────────
title 'Exercise 2 · a bug the original tests already catch'
say "date-input.js: MONTHS_IN_YEAR = 12 → 11. Every December date would be rejected."
pause
plant "$DATES" 'const MONTHS_IN_YEAR = 12' 'const MONTHS_IN_YEAR = 11'
run_tests "$DATES"
say "Caught by the existing boundary test 'Should accept 31 December'. Not every line needs new tests."
undo
pause

# ── Exercise 3 ───────────────────────────────────────────────────────────────────────────────────
title 'Exercise 3 · dead code'
say "date-input.js isValidCalendarDate: 'if month < 1 or > 12 → return false' becomes 'return true'."
pause
plant "$DATES" "  if (monthNum < 1 || monthNum > MONTHS_IN_YEAR) {
    return false" "  if (monthNum < 1 || monthNum > MONTHS_IN_YEAR) {
    return true"
run_tests "$DATES"
say "${YELLOW}No test could ever catch this:${RESET} checkRealDate only calls this function when the month"
say "is already 1-12, so the line never runs (Stryker: NoCoverage). Fix the code: delete it."
undo
pause

# ── Exercise 4 ───────────────────────────────────────────────────────────────────────────────────
title 'Exercise 4 · an equivalent mutant'
say "date-input.js isNumeric: /^-?\\d+\$/ loses its ^, so 'a12' passes the number check."
pause
plant "$DATES" 'return /^-?\d+$/' 'return /-?\d+$/'
run_tests "$DATES"
say "${YELLOW}The user sees no difference:${RESET} the next check turns 'a12' into NaN and shows the same"
say "error. Accept it: // Stryker disable next-line Regex: rejected as NaN by checkRealDate"
undo
pause

title 'Summary'
say "  1a  && → ||         original tests  ${RED}SURVIVED${RESET}   weak tests → add an exact-result test"
say "  1b  && → ||         new tests       ${GREEN}KILLED${RESET}     the new test works"
say "  2   12 → 11 months  original tests  ${GREEN}KILLED${RESET}     strong boundary test"
say "  3   return true     any tests       ${YELLOW}NO COVERAGE${RESET} dead code → delete it"
say "  4   drop ^          any tests       ${YELLOW}SURVIVED${RESET}   equivalent → accept it"

if [[ "$WITH_STRYKER" == true ]]; then
  pause
  title 'Stryker does this automatically'
  say "Original tests: the POC's new test file is hidden for this run."
  mv "$NEW_TEST" "$NEW_TEST.hidden"
  npm run -s test:mutation -- --mutate "$PORTS" --force --reporters clear-text,html,json 2>&1 | grep -E '^ ?(All files|favourite-ports)' || true
  mkdir -p reports/compare && cp reports/mutation/mutation.html reports/compare/before.html
  mv "$NEW_TEST.hidden" "$NEW_TEST"
  say "New tests:"
  npm run -s test:mutation -- --mutate "$PORTS" --force --reporters clear-text,html,json 2>&1 | grep -E '^ ?(All files|favourite-ports)' || true
  cp reports/mutation/mutation.html reports/compare/after.html
  say "Reports: reports/compare/before.html and reports/compare/after.html (filter to Survived)."
fi

say ""
say "${GREEN}Done. Your code is unchanged.${RESET}"
