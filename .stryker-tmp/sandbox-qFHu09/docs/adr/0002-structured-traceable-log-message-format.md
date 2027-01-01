# 2. Structured traceable log message format

Date: 2026-12-17

## Status

Accepted

## Context

Support and operations need to trace one catch record across applications and journeys from logs alone. Free-form
log messages in this frontend were inconsistent and hard to search. This frontend serves fishers, so everything a
user enters is treated as personal data and must never reach the logs.

## Decision

Significant frontend code logs through one utility, `src/server/common/helpers/logging/trace-log.js` (`logInfo`,
`logWarn`, `logDebug`, `logError`), producing bracketed messages:

`[JOURNEY][REFERENCE][ENTITY][JS_FUNCTION][MESSAGE][extra...]`

For example `[CATCH-SUBMISSION][GBR-ABC123-161226-101500][CATCH-RECORD][submitLiveRecord][SUCCESS][{"version":4}]`.
The `REFERENCE` token is omitted when no reference is known. Brackets and line breaks in values are stripped
(prevents log forging); objects are written as JSON. The utility is a verbatim copy of the one in
`mmo-cr-catch-recording-service` (the pattern source), so the services and frontends behave identically.

**Tokens are free-form literal strings.** `JOURNEY`, `ENTITY` and `MESSAGE` are plain literals written inline,
or as file-local constants, and chosen per function (upper-kebab-case recommended). There is no shared token file.

**What is instrumented:** the backend clients (catch recording, reference data, Entra authentication) through
`src/server/common/clients/traced-call.js`, which logs service, method, route template, status code and duration;
the journey handlers that create, save, submit, amend or delete a catch record; sign-in, password reset and
session handling; the error page handler; and service start-up, cache and Redis lifecycle. Nunjucks filters,
view-context builders and other pure helpers are not instrumented.

**Levels:** `logInfo` for state changes and lifecycle, `logDebug` for backend reads and successful calls,
`logWarn` for expected 4xx outcomes, denials and retries, `logError` for unexpected failures. Where an error is
caught it is logged and the same error is rethrown, so behaviour is unchanged. Where a request is in scope,
`logger: request.logger` is passed so the request trace id is included.

**Never log:** `request.payload` or form fields, session contents, cookies, query strings, rendered view context,
tokens, `Authorization` headers, OIDC code, state, nonce or claims, user ids, tenant ids, emails, names,
addresses, phone numbers, vessel ids, PLN or licence numbers, full backend URLs, request or response bodies, or
raw error messages from HTTP, Redis and authentication libraries (they can embed hosts, URLs or tokens).
`errorWithoutDetail` keeps only an error's type and code for those.

**Exception:** the Catch Record reference is logged as `REFERENCE`; see
[ADR 0003](./0003-exception-log-catch-record-reference.md).

## Consequences

### Positive

- Consistent, searchable, traceable logs from one small utility, joined to the backend services by reference and
  trace id.

### Negative / Trade-offs

- The Entra client (`entra-client.js`) still emits its existing structured diagnostic fields (Entra step, proxy
  details, redacted response body) alongside the new traceable `BACKEND-CALL` line. They are pinned by tests and
  were added to debug proxy connectivity. They should be reviewed against the never-log list and removed or
  trimmed in a follow-up once proxy diagnosis is no longer needed.

### Compliance & Governance

- Messages are kept safe from CDP log obfuscation; see [ADR 0004](./0004-cdp-safe-log-messages.md).
- No change to routes, responses, sessions, headers or accessibility.
