// @ts-nocheck
import { load } from 'cheerio'

import { config } from '#/config/config.js'
import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { disableTestSignIn } from '#/test-helpers/authentication.js'

const CLIENT_ID = '00000000-0000-4000-8000-000000000001'
const RESET_BASE =
  'https://external-tenant.ciamlogin.com/external-tenant.onmicrosoft.com/resetpassword/v1.0/'
const NEW_PASSWORD = 'Correct-Horse-9'

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' }
  })

const cookieFrom = (response, fallback) =>
  response.headers['set-cookie']?.[0]?.split(';')[0] ?? fallback

let emailCount = 0
const uniqueEmail = () => `skipper${++emailCount}@example.com`

describe('Forgotten password with Entra native authentication', () => {
  let server
  let originalAuthentication
  let originalFetch
  let entra

  beforeAll(async () => {
    originalAuthentication = config.get('authentication')
    config.set('authentication', {
      entra: {
        tenantSubdomain: 'external-tenant',
        clientId: CLIENT_ID,
        apiScopes: 'api://catch-recording/access_as_user'
      }
    })
    server = await createServer()
    disableTestSignIn(server)
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
    config.set('authentication', originalAuthentication)
  })

  beforeEach(() => {
    entra = {
      start: vi.fn(() => json(200, { continuation_token: 'ct-start' })),
      challenge: vi.fn(() =>
        json(200, {
          continuation_token: 'ct-challenge',
          challenge_type: 'oob',
          code_length: 8
        })
      ),
      continue: vi.fn(() => json(200, { continuation_token: 'ct-verified' })),
      submit: vi.fn(() =>
        json(200, { continuation_token: 'ct-submitted', poll_interval: 0 })
      ),
      poll_completion: vi
        .fn()
        .mockImplementationOnce(() =>
          json(200, { status: 'in_progress', continuation_token: 'ct-poll' })
        )
        .mockImplementation(() => json(200, { status: 'succeeded' }))
    }
    originalFetch = globalThis.fetch
    globalThis.fetch = vi.fn(async (url, init) => {
      const target = String(url)
      if (!target.startsWith(RESET_BASE)) {
        return originalFetch(url, init)
      }
      const body = Object.fromEntries(new URLSearchParams(init.body))
      return entra[target.slice(RESET_BASE.length)](body)
    })
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  const calls = () =>
    globalThis.fetch.mock.calls
      .filter(([url]) => String(url).startsWith(RESET_BASE))
      .map(([url, init]) => ({
        endpoint: String(url).slice(RESET_BASE.length),
        body: Object.fromEntries(new URLSearchParams(init.body))
      }))

  const inject = (method, url, { cookie, payload } = {}) =>
    server.inject({ method, url, payload, headers: cookie ? { cookie } : {} })

  async function startReset(email = uniqueEmail()) {
    const response = await inject('POST', '/forgotten-password', {
      payload: { email }
    })
    return { response, cookie: cookieFrom(response) }
  }

  async function submitCode(cookie, code = '12345678') {
    const response = await inject('POST', '/forgotten-password/code', {
      cookie,
      payload: { code }
    })
    return { response, cookie: cookieFrom(response, cookie) }
  }

  async function submitPassword(cookie, password = NEW_PASSWORD) {
    const response = await inject('POST', '/forgotten-password/new-password', {
      cookie,
      payload: { password, confirmPassword: password }
    })
    return { response, cookie: cookieFrom(response, cookie) }
  }

  async function followRedirect(response, cookie) {
    return inject('GET', response.headers.location, {
      cookie: cookieFrom(response, cookie)
    })
  }

  test('Resets the password through start, code, new password and completion', async () => {
    const email = uniqueEmail()
    const started = await startReset(email)
    const verified = await submitCode(started.cookie, '1234 5678')
    const saved = await submitPassword(verified.cookie)
    const complete = await followRedirect(saved.response, saved.cookie)

    expect(started.response.headers.location).toBe('/forgotten-password/code')
    expect(verified.response.headers.location).toBe(
      '/forgotten-password/new-password'
    )
    expect(saved.response.headers.location).toBe('/forgotten-password/complete')
    expect(load(complete.result)('h1').text().trim()).toBe(
      'Your password has been reset'
    )
    expect(calls()).toEqual([
      {
        endpoint: 'start',
        body: {
          client_id: CLIENT_ID,
          username: email,
          challenge_type: 'oob redirect'
        }
      },
      {
        endpoint: 'challenge',
        body: {
          client_id: CLIENT_ID,
          continuation_token: 'ct-start',
          challenge_type: 'oob redirect'
        }
      },
      {
        endpoint: 'continue',
        body: {
          client_id: CLIENT_ID,
          continuation_token: 'ct-challenge',
          grant_type: 'oob',
          oob: '12345678'
        }
      },
      {
        endpoint: 'submit',
        body: {
          client_id: CLIENT_ID,
          continuation_token: 'ct-verified',
          new_password: NEW_PASSWORD
        }
      },
      {
        endpoint: 'poll_completion',
        body: { client_id: CLIENT_ID, continuation_token: 'ct-submitted' }
      },
      {
        endpoint: 'poll_completion',
        body: { client_id: CLIENT_ID, continuation_token: 'ct-poll' }
      }
    ])
  })

  test('Does not reveal that an email address has no account', async () => {
    entra.start.mockImplementationOnce(() =>
      json(400, { error: 'user_not_found' })
    )
    const started = await startReset()
    const codePage = await followRedirect(started.response, started.cookie)
    const attempt = await submitCode(started.cookie)

    expect(started.response.headers.location).toBe('/forgotten-password/code')
    expect(load(codePage.result)('h1').text().trim()).toBe(
      'Enter your reset code'
    )
    expect(attempt.response.statusCode).toBe(statusCodes.badRequest)
    expect(load(attempt.response.result)('#code-error').text()).toContain(
      'Enter the correct reset code'
    )
    expect(entra.challenge).not.toHaveBeenCalled()
    expect(entra.continue).not.toHaveBeenCalled()
  })

  test('Lets the user retry a wrong code, then starts again after five', async () => {
    entra.continue.mockImplementation(() =>
      json(400, { error: 'invalid_grant', suberror: 'invalid_oob_value' })
    )
    const { cookie } = await startReset()
    const wrong = await submitCode(cookie, '00000000')

    expect(wrong.response.statusCode).toBe(statusCodes.badRequest)
    expect(load(wrong.response.result)('#code-error').text()).toContain(
      'Enter the correct reset code'
    )

    let current = wrong
    for (let attempt = 2; attempt <= 5; attempt++) {
      current = await submitCode(current.cookie, '00000000')
    }
    const startPage = await followRedirect(current.response, current.cookie)

    expect(current.response.headers.location).toBe('/forgotten-password')
    expect(load(startPage.result)('.govuk-error-summary').text()).toContain(
      'You have entered the wrong code too many times'
    )
  })

  test('Starts a fresh Entra reset for a new code so the previous code stops working', async () => {
    let tokenCount = 0
    entra.start.mockImplementation(() =>
      json(200, { continuation_token: `ct-start-${++tokenCount}` })
    )
    entra.challenge.mockImplementation(({ continuation_token: token }) =>
      json(200, {
        continuation_token: token.replace('start', 'challenge'),
        challenge_type: 'oob'
      })
    )
    const email = uniqueEmail()
    const { cookie } = await startReset(email)
    const resent = await inject('POST', '/forgotten-password/code/resend', {
      cookie
    })
    await submitCode(cookieFrom(resent, cookie))

    expect(resent.headers.location).toBe('/forgotten-password/code')
    expect(calls().slice(2)).toEqual([
      {
        endpoint: 'start',
        body: {
          client_id: CLIENT_ID,
          username: email,
          challenge_type: 'oob redirect'
        }
      },
      {
        endpoint: 'challenge',
        body: {
          client_id: CLIENT_ID,
          continuation_token: 'ct-start-2',
          challenge_type: 'oob redirect'
        }
      },
      {
        endpoint: 'continue',
        body: {
          client_id: CLIENT_ID,
          continuation_token: 'ct-challenge-2',
          grant_type: 'oob',
          oob: '12345678'
        }
      }
    ])
  })

  test('Sends a new code to an unknown address without calling Entra', async () => {
    entra.start.mockImplementationOnce(() =>
      json(400, { error: 'user_not_found' })
    )
    const { cookie } = await startReset()
    const resent = await inject('POST', '/forgotten-password/code/resend', {
      cookie
    })

    expect(resent.headers.location).toBe('/forgotten-password/code')
    expect(entra.start).toHaveBeenCalledTimes(1)
    expect(entra.challenge).not.toHaveBeenCalled()
  })

  test('Starts again when Entra cannot send a new code', async () => {
    const { cookie } = await startReset()
    entra.start.mockImplementationOnce(() =>
      json(500, { error: 'server_error' })
    )
    const resent = await inject('POST', '/forgotten-password/code/resend', {
      cookie
    })
    const startPage = await followRedirect(resent, cookie)
    const codePage = await inject('GET', '/forgotten-password/code', {
      cookie: cookieFrom(startPage, cookieFrom(resent, cookie))
    })

    expect(resent.headers.location).toBe('/forgotten-password')
    expect(load(startPage.result)('.govuk-error-summary').text()).toContain(
      'We could not send you a new code'
    )
    expect(codePage.headers.location).toBe('/forgotten-password')
  })

  test.each([
    [
      'password_too_weak',
      'Your password does not meet the password requirements'
    ],
    ['password_too_short', 'Your password must be at least 8 characters'],
    ['password_recently_used', 'You have used this password recently'],
    [
      'password_banned',
      'Your password does not meet the password requirements'
    ],
    [
      'password_is_invalid',
      'Your password does not meet the password requirements'
    ]
  ])(
    'Explains an Entra %s rejection and lets the user try again',
    async (suberror, message) => {
      entra.submit.mockImplementationOnce(() =>
        json(400, { error: 'invalid_grant', suberror })
      )
      const { cookie } = await startReset()
      const verified = await submitCode(cookie)
      const rejected = await submitPassword(verified.cookie)
      const retried = await submitPassword(rejected.cookie)

      expect(rejected.response.statusCode).toBe(statusCodes.badRequest)
      expect(
        load(rejected.response.result)('#password-error').text()
      ).toContain(message)
      expect(rejected.response.result).not.toContain(NEW_PASSWORD)
      expect(retried.response.headers.location).toBe(
        '/forgotten-password/complete'
      )
    }
  )

  test('Shows an expired code on the code page and lets the user request a new one', async () => {
    entra.continue.mockImplementationOnce(() =>
      json(400, { error: 'expired_token' })
    )
    const { cookie } = await startReset()
    const expired = await submitCode(cookie)
    const resent = await inject('POST', '/forgotten-password/code/resend', {
      cookie: expired.cookie
    })
    const verified = await submitCode(cookieFrom(resent, expired.cookie))

    expect(expired.response.statusCode).toBe(statusCodes.badRequest)
    expect(load(expired.response.result)('#code-error').text()).toContain(
      'Your reset code has expired. Request a new code.'
    )
    expect(resent.headers.location).toBe('/forgotten-password/code')
    expect(entra.start).toHaveBeenCalledTimes(2)
    expect(verified.response.headers.location).toBe(
      '/forgotten-password/new-password'
    )
  })

  test('Says a reset code has already been used, then accepts a new code', async () => {
    const { cookie } = await startReset()
    const verified = await submitCode(cookie)
    const reused = await submitCode(verified.cookie)
    const resent = await inject('POST', '/forgotten-password/code/resend', {
      cookie: reused.cookie
    })
    const newPasswordPage = await inject(
      'GET',
      '/forgotten-password/new-password',
      { cookie: cookieFrom(resent, reused.cookie) }
    )
    const reverified = await submitCode(cookieFrom(resent, reused.cookie))

    expect(reused.response.statusCode).toBe(statusCodes.badRequest)
    expect(load(reused.response.result)('#code-error').text()).toContain(
      'This reset code has already been used. Request a new code.'
    )
    expect(entra.continue).toHaveBeenCalledTimes(2)
    expect(resent.headers.location).toBe('/forgotten-password/code')
    expect(newPasswordPage.headers.location).toBe('/forgotten-password')
    expect(reverified.response.headers.location).toBe(
      '/forgotten-password/new-password'
    )
  })

  test('Starts again when the reset session has expired', async () => {
    const expired = await submitCode(undefined)
    const startPage = await followRedirect(expired.response, expired.cookie)

    expect(expired.response.headers.location).toBe('/forgotten-password')
    expect(load(startPage.result)('.govuk-error-summary').text()).toContain(
      'Your reset code has expired. Request a new code.'
    )
  })

  test('Says the reset code could not be sent when Entra cannot be reached', async () => {
    entra.start.mockImplementationOnce(() => {
      throw new TypeError('fetch failed')
    })
    const { response } = await startReset()

    expect(response.statusCode).toBe(statusCodes.serviceUnavailable)
    expect(load(response.result)('.govuk-error-summary').text()).toContain(
      'We could not send you a reset code. Try again in a few minutes.'
    )
  })

  test('Says the new password could not be saved when Entra rejects the request', async () => {
    entra.submit.mockImplementationOnce(() =>
      json(400, { error: 'invalid_request' })
    )
    const { cookie } = await startReset()
    const verified = await submitCode(cookie)
    const saved = await submitPassword(verified.cookie)

    expect(saved.response.statusCode).toBe(statusCodes.serviceUnavailable)
    expect(
      load(saved.response.result)('.govuk-error-summary').text()
    ).toContain('We could not save your new password')
  })

  test('Asks the user to choose another password when Entra could not save it, then resubmits', async () => {
    entra.poll_completion.mockReset()
    entra.poll_completion
      .mockImplementationOnce(() =>
        json(200, { status: 'failed', continuation_token: 'ct-retry' })
      )
      .mockImplementation(() => json(200, { status: 'succeeded' }))
    const { cookie } = await startReset()
    const verified = await submitCode(cookie)
    const saved = await submitPassword(verified.cookie)
    const retried = await submitPassword(saved.cookie)

    expect(saved.response.statusCode).toBe(statusCodes.badRequest)
    expect(load(saved.response.result)('#password-error').text()).toContain(
      'This password could not be saved. Choose a different password'
    )
    expect(retried.response.headers.location).toBe(
      '/forgotten-password/complete'
    )
    expect(entra.submit.mock.calls.at(-1)[0].continuation_token).toBe(
      'ct-retry'
    )
  })

  test('Explains when Entra never confirms the new password', async () => {
    entra.poll_completion.mockReset()
    entra.poll_completion.mockImplementation(() =>
      json(200, { status: 'in_progress' })
    )
    const { cookie } = await startReset()
    const verified = await submitCode(cookie)
    const saved = await submitPassword(verified.cookie)

    expect(saved.response.statusCode).toBe(statusCodes.serviceUnavailable)
    expect(
      load(saved.response.result)('.govuk-error-summary').text()
    ).toContain('We could not confirm that your new password was saved')
    expect(entra.poll_completion).toHaveBeenCalledTimes(10)
  })
})
