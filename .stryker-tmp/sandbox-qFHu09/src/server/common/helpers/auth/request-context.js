// @ts-nocheck
import { AsyncLocalStorage } from 'node:async_hooks'

import { getAccessToken } from './entra.js'

const requestStorage = new AsyncLocalStorage()

/**
 * The request currently being handled, or undefined outside a request. Lets shared,
 * module-level clients act for the signed-in user without threading the request through.
 */
export function currentRequest() {
  return requestStorage.getStore()?.request
}

export function runWithRequest(request, callback) {
  return requestStorage.run({ request }, callback)
}

/**
 * The signed-in user's Entra access token for the current request, refreshed when close to
 * expiry. Null outside a request or when the session holds no usable token.
 */
export async function currentAccessToken() {
  const request = currentRequest()
  return request ? getAccessToken(request) : null
}
