// @ts-nocheck
import {
  logDebug,
  logError,
  logWarn
} from '#/server/common/helpers/logging/trace-log.js'

const LOG_JOURNEY = 'BACKEND-CALL'
const SUCCESS = 'SUCCESS'
const FAILURE = 'FAILURE'
const REJECTED = 'REJECTED'
const FIRST_ERROR_STATUS = 400
const STATIC_SEGMENT = /^(?:api|v\d{1,3})$/
const ID_PLACEHOLDER = '{id}'
const ORIGIN = /^[a-z][a-z\d+.-]{0,15}:\/\/[^/?#]{0,255}/i

/**
 * Fallback route template for a call that did not pass an explicit `route`: only `api` and version segments are
 * kept, every other segment becomes `{id}`, so ids (alphabetic ones included) never reach the logs, e.g.
 * `/v1/catch-records/abc/history?limit=5` becomes `/v1/{id}/{id}/{id}`. Callers should pass their own static
 * `route` template instead.
 */
export function fallbackRoute(path) {
  const [pathname] = String(path ?? '')
    .replace(ORIGIN, '')
    .split(/[?#]/, 1)
  return pathname
    .split('/')
    .map((segment) =>
      segment === '' || STATIC_SEGMENT.test(segment) ? segment : ID_PLACEHOLDER
    )
    .join('/')
}

/**
 * Runs a backend HTTP call and logs service, method, route template, status and duration.
 * Never logs the URL, query string, headers or bodies. Returns the response and rethrows the
 * SAME error, so callers behave exactly as without it.
 * @param {{service: string, fn: string, path: string, route?: string, method?: string, call: () => Promise<{status?: number}>}} options
 */
export async function tracedCall({
  service,
  fn,
  path,
  route = fallbackRoute(path),
  method = 'GET',
  call
}) {
  const startedAt = Date.now()
  try {
    const response = await call()
    const data = {
      method,
      route,
      statusCode: response?.status,
      durationMs: Date.now() - startedAt
    }
    const rejected = response?.status >= FIRST_ERROR_STATUS
    const log = rejected ? logWarn : logDebug
    log({
      journey: LOG_JOURNEY,
      entity: service,
      fn,
      message: rejected ? REJECTED : SUCCESS,
      data
    })
    return response
  } catch (error) {
    logError({
      journey: LOG_JOURNEY,
      entity: service,
      fn,
      message: FAILURE,
      data: { method, route, durationMs: Date.now() - startedAt },
      error
    })
    throw error
  }
}
