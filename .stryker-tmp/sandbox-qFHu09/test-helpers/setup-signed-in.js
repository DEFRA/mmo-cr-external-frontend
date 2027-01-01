// @ts-nocheck
// Every test server starts each new session signed in as a test user, as the
// app always requires Entra sign-in. Use `signedOut` headers to test anonymous requests.
vi.mock('#/server/server.js', async (importOriginal) => {
  const actual = await importOriginal()
  const { signInTestUser } = await import('#/test-helpers/authentication.js')

  return {
    ...actual,
    async createServer(...args) {
      const server = await actual.createServer(...args)
      server.ext('onPreAuth', (request, h) => {
        signInTestUser(request)
        return h.continue
      })
      return server
    }
  }
})
