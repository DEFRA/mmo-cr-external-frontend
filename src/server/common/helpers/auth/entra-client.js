import { createLogger } from '#/server/common/helpers/logging/logger.js'
import { config } from '#/config/config.js'
import { fetch as undiciFetch, ProxyAgent } from 'undici'
import { getTraceId } from '@defra/hapi-tracing'
import {
  authorityBase,
  entraSettings,
  passwordResetBase
} from './entra-config.js'

export const entraLogger = createLogger().child({ component: 'entra-auth' })

const REQUEST_TIMEOUT_MS = 10000
const MAX_CAUSE_CHAIN_DEPTH = 5
const MAX_SUMMARY_VALUE_LENGTH = 300
const SUMMARY_RESPONSE_FIELDS = [
  'error',
  'suberror',
  'error_codes',
  'error_description',
  'challenge_type',
  'trace_id',
  'correlation_id'
]
const SECRET_RESPONSE_FIELDS = new Set([
  'continuation_token',
  'access_token',
  'refresh_token',
  'id_token'
])
const BROWSER_REQUIRED_SUBERRORS = new Set([
  'mfa_required',
  'registration_required'
])

/** Outcomes the sign-in screens react to; every other failure is `unavailable`. */
export const signInFailure = {
  invalidCredentials: 'invalid_credentials',
  invalidCode: 'invalid_code',
  tooManyCodeAttempts: 'too_many_code_attempts',
  expired: 'expired',
  browserRequired: 'browser_required',
  unsupported: 'unsupported',
  cancelled: 'cancelled',
  unavailable: 'unavailable'
}

export class EntraSignInError extends Error {
  constructor(reason, detail) {
    super(`Entra sign-in failed: ${reason}`)
    this.name = 'EntraSignInError'
    this.reason = reason
    this.errorCode = detail?.error
    this.subError = detail?.suberror
    this.causeCode = detail?.causeCode
    this.causeMessage = detail?.causeMessage
    this.causeChain = detail?.causeChain
  }
}

function proxyDispatcher() {
  const proxyUrl = effectiveProxyUrl()
  return proxyUrl ? new ProxyAgent({ uri: proxyUrl }) : undefined
}

function effectiveProxyUrl() {
  return (
    config.get('httpProxy') ||
    process.env.CDP_HTTPS_PROXY ||
    process.env.HTTPS_PROXY ||
    process.env.CDP_HTTP_PROXY ||
    process.env.HTTP_PROXY ||
    null
  )
}

function proxyDetails() {
  const proxyUrl = effectiveProxyUrl()
  if (!proxyUrl) {
    return { proxyConfigured: false }
  }

  try {
    const proxy = new URL(proxyUrl)
    return {
      proxyConfigured: true,
      proxyHost: proxy.host,
      proxyProtocol: proxy.protocol
    }
  } catch {
    return { proxyConfigured: true, proxyUrlValid: false }
  }
}

function proxySummary() {
  const details = proxyDetails()
  if (!details.proxyConfigured) {
    return 'none'
  }
  return details.proxyUrlValid === false
    ? 'invalid-url'
    : `${details.proxyProtocol}//${details.proxyHost}`
}

function hostOf(url) {
  try {
    return new URL(url).host
  } catch {
    return 'invalid-url'
  }
}

function summaryValue(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  // Strips credentials from any URL (for example an authenticated proxy URL).
  const safe = text
    .replace(/(\w+:\/\/)[^/@\s]+@/g, '$1[redacted]@')
    .replace(/\s+/g, ' ')
    .slice(0, MAX_SUMMARY_VALUE_LENGTH)
  return /[\s|"]/.test(safe) ? JSON.stringify(safe) : safe
}

/**
 * Builds the searchable `| key=value` suffix for log messages. CDP only ships
 * the message and ECS fields to OpenSearch, so the nested `entra` object is lost.
 */
function messageDetails(fields) {
  return Object.entries(fields)
    .filter(
      ([, value]) => value !== undefined && value !== null && value !== ''
    )
    .map(([key, value]) => `${key}=${summaryValue(value)}`)
    .join(' ')
}

function withDetails(message, fields) {
  const details = messageDetails(fields)
  return details ? `${message} | ${details}` : message
}

function requestSummary(url, extra = {}) {
  return {
    method: 'POST',
    url,
    host: hostOf(url),
    proxy: proxySummary(),
    traceId: getTraceId() ?? undefined,
    ...extra
  }
}

function responseSummary(body) {
  if (!body || typeof body !== 'object') {
    return {}
  }
  return Object.fromEntries(
    SUMMARY_RESPONSE_FIELDS.map((key) => [
      key === 'trace_id' ? 'entraTraceId' : key,
      body[key]
    ])
  )
}

function causeSummary(chain) {
  return chain
    .map((cause) =>
      [cause.name, cause.code, cause.syscall, cause.address, cause.port]
        .filter((part) => part !== null && part !== undefined)
        .concat(cause.message ? [cause.message] : [])
        .join(':')
    )
    .join(' <- ')
}

/** Logs the resolved Entra endpoints once at start-up so the real FQDN can be checked in OpenSearch. */
export function logEntraEndpoints() {
  const { tenantSubdomain, clientId, redirectUri, postLogoutRedirectUri } =
    entraSettings()
  const authority = authorityBase()
  entraLogger.info(
    withDetails('Entra endpoints configured', {
      tenantSubdomain,
      host: hostOf(authority),
      initiateUrl: `${authority}initiate`,
      challengeUrl: `${authority}challenge`,
      tokenUrl: `${authority}token`,
      authorizeUrl: `${authority}authorize`,
      resetPasswordUrl: `${passwordResetBase()}start`,
      redirectUri,
      postLogoutRedirectUri,
      clientId,
      proxy: proxySummary()
    })
  )
}

function traceFields(step, extra = {}) {
  return {
    traceId: getTraceId() ?? null,
    step,
    ...proxyDetails(),
    ...extra
  }
}

function redactedBody(body) {
  if (!body || typeof body !== 'object') {
    return null
  }
  return Object.fromEntries(
    Object.entries(body).map(([key, value]) => [
      key,
      SECRET_RESPONSE_FIELDS.has(key) ? '[redacted]' : value
    ])
  )
}

function transportCauseChain(error) {
  const chain = []
  let cause = error

  for (let depth = 0; cause && depth < MAX_CAUSE_CHAIN_DEPTH; depth += 1) {
    chain.push({
      name: cause.name ?? null,
      code: cause.code ?? null,
      errno: cause.errno ?? null,
      syscall: cause.syscall ?? null,
      address: cause.address ?? null,
      port: cause.port ?? null,
      message: cause.message ?? null
    })
    cause = cause.cause
  }

  return chain
}

function proxyResponseDetails(response) {
  return {
    location: response.headers.get('location'),
    via: response.headers.get('via'),
    squidError: response.headers.get('x-squid-error'),
    cacheStatus: response.headers.get('cache-status')
  }
}

// Logs Entra's whole response with tokens redacted; request values (email, password, code) are never logged.
function logEntraResponse({ step, url, fields, response, body, durationMs }) {
  const entra = {
    ...traceFields(step),
    url,
    requestFields: Object.keys(fields),
    status: response.status,
    durationMs,
    event: 'response_received',
    contentType: response.headers.get('content-type'),
    response: redactedBody(body),
    proxyResponse: proxyResponseDetails(response)
  }

  const summary = withDetails(
    '',
    requestSummary(url, {
      status: response.status,
      durationMs,
      contentType: response.headers.get('content-type'),
      ...responseSummary(body),
      via: entra.proxyResponse.via,
      squidError: entra.proxyResponse.squidError,
      location: entra.proxyResponse.location
    })
  )

  if (response.ok && body && body.challenge_type !== 'redirect') {
    entraLogger.info({ entra }, `Entra ${step} succeeded${summary}`)
  } else if (body?.error || body?.challenge_type === 'redirect') {
    entraLogger.warn(
      { entra },
      `Entra ${step} returned ${body.error ?? 'redirect'}${summary}`
    )
  } else {
    entraLogger.error(
      { entra },
      `Entra ${step} returned an unexpected response${summary}`
    )
  }
}

function classifyError(body) {
  if (body?.error === 'expired_token') {
    return signInFailure.expired
  }
  // Both mean "wrong email or password"; kept identical to avoid revealing which accounts exist.
  if (
    body?.error === 'user_not_found' ||
    (body?.error === 'invalid_grant' && !body.suberror)
  ) {
    return signInFailure.invalidCredentials
  }
  if (body?.suberror === 'invalid_oob_value') {
    return signInFailure.invalidCode
  }
  if (BROWSER_REQUIRED_SUBERRORS.has(body?.suberror)) {
    return signInFailure.browserRequired
  }
  return signInFailure.unavailable
}

function requestContext(path, fields, base, stepPrefix) {
  const name = `${stepPrefix}${path}`
  const step = fields.grant_type ? `${name}:${fields.grant_type}` : name
  const url = `${base}${path}`
  return { step, url }
}

function logRequestStarted(step, url, fields) {
  entraLogger.info(
    {
      entra: traceFields(step, {
        url,
        requestFields: Object.keys(fields),
        event: 'request_started'
      })
    },
    withDetails(`Entra ${step} request started`, requestSummary(url))
  )
}

async function sendRequest(url, fields) {
  const dispatcher = proxyDispatcher()
  const requestFetch = dispatcher ? undiciFetch : globalThis.fetch
  return requestFetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json'
    },
    ...(dispatcher ? { dispatcher } : {}),
    body: new URLSearchParams({
      client_id: entraSettings().clientId,
      ...fields
    }),
    redirect: 'error',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  })
}

function logNetworkError({ step, url, fields, startedAt, error }) {
  const causeCode = error?.cause?.code ?? null
  const causeMessage =
    error?.cause?.message ?? error?.message ?? 'Unknown network error'
  const causeChain = transportCauseChain(error)
  const durationMs = Date.now() - startedAt
  entraLogger.error(
    {
      entra: {
        ...traceFields(step),
        url,
        requestFields: Object.keys(fields),
        durationMs,
        event: 'network_error',
        errorName: error?.name,
        errorCode: error?.code ?? null,
        errorErrno: error?.errno ?? null,
        errorSyscall: error?.syscall ?? null,
        errorAddress: error?.address ?? null,
        errorPort: error?.port ?? null,
        causeCode,
        causeMessage,
        causeChain
      }
    },
    withDetails(
      `Entra ${step} request failed to reach Entra`,
      requestSummary(url, {
        durationMs,
        causeCode,
        causeMessage,
        causes: causeSummary(causeChain)
      })
    )
  )
  return { causeCode, causeMessage, causeChain }
}

function unavailableError(error, cause) {
  return new EntraSignInError(signInFailure.unavailable, {
    error: 'network_error',
    suberror: cause.causeCode ?? error?.name ?? 'unknown',
    causeCode: cause.causeCode,
    causeMessage: cause.causeMessage,
    causeChain: cause.causeChain
  })
}

/** POSTs a form to an Entra native-auth or token endpoint and returns the JSON body. */
export async function post(
  path,
  fields,
  { base = authorityBase(), stepPrefix = '' } = {}
) {
  const { step, url } = requestContext(path, fields, base, stepPrefix)
  const startedAt = Date.now()
  let response
  try {
    logRequestStarted(step, url, fields)
    response = await sendRequest(url, fields)
  } catch (error) {
    const cause = logNetworkError({ step, url, fields, startedAt, error })
    throw unavailableError(error, cause)
  }

  const body = await response.json().catch(() => null)
  logEntraResponse({
    step,
    url,
    fields,
    response,
    body,
    durationMs: Date.now() - startedAt
  })

  if (body?.challenge_type === 'redirect') {
    throw new EntraSignInError(signInFailure.browserRequired, body)
  }

  if (response.ok && body) {
    return body
  }

  throw new EntraSignInError(classifyError(body), body)
}
