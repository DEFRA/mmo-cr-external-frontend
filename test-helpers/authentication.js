import { isSignedIn, signIn } from '#/server/common/helpers/auth/session.js'
import { storeApiTokens } from '#/server/common/helpers/auth/entra.js'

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

export function signInTestUser(request) {
  if (
    request.server.app[DISABLED_KEY] ||
    request.headers[SIGNED_OUT_HEADER] ||
    isSignedIn(request)
  ) {
    return
  }
  signIn(request, TEST_ACCOUNT)
  storeApiTokens(request, {
    accessToken: TEST_ACCESS_TOKEN,
    refreshToken: null,
    expiresAt: Number.MAX_SAFE_INTEGER
  })
}

// A session cookie for the signed-in test user, for chaining requests.
export async function signedInCookie(server) {
  const response = await server.inject('/not-implemented')
  return response.headers['set-cookie'][0].split(';')[0]
}
