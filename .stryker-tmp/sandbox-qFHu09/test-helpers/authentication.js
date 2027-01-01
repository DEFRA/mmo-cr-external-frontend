// @ts-nocheck
import { isSignedIn, signIn } from '#/server/common/helpers/auth/session.js'
import { storeApiTokens } from '#/server/common/helpers/auth/entra.js'
import { runWithRequest } from '#/server/common/helpers/auth/request-context.js'

export const TEST_ACCESS_TOKEN = 'test-caller-token'
export const TEST_ACCOUNT = {
  userId: 'test-user-id',
  email: 'skipper@example.com',
  name: null
}
// Send this header to make a request without the default signed-in test user.
const SIGNED_OUT_HEADER = 'x-test-signed-out'
const DISABLED_KEY = 'testSignInDisabled'

export const signedOut = { [SIGNED_OUT_HEADER]: '1' }

// For suites that exercise real sign-in: every request starts anonymous.
export function disableTestSignIn(server) {
  server.app[DISABLED_KEY] = true
}

function storeTestApiTokens(request) {
  storeApiTokens(request, {
    accessToken: TEST_ACCESS_TOKEN,
    refreshToken: null,
    expiresAt: Number.MAX_SAFE_INTEGER
  })
}

export function signInTestUser(request) {
  if (
    request.server.app[DISABLED_KEY] ||
    request.headers[SIGNED_OUT_HEADER] ||
    isSignedIn(request)
  ) {
    return
  }
  signIn(request, TEST_ACCOUNT)
  storeTestApiTokens(request)
}

// For tests that call handlers directly: runs `callback` as the signed-in test user's request,
// so reference data clients resolve the test access token.
export function runAsSignedInUser(callback) {
  const session = new Map()
  const request = {
    yar: {
      get: (key) => session.get(key),
      set: (key, value) => session.set(key, value),
      clear: (key) => session.delete(key)
    }
  }
  storeTestApiTokens(request)
  return runWithRequest(request, callback)
}

// A session cookie for the signed-in test user, for chaining requests.
export async function signedInCookie(server) {
  const response = await server.inject('/not-implemented')
  return response.headers['set-cookie'][0].split(';')[0]
}
