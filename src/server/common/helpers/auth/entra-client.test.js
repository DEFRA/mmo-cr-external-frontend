import { entraLogger, post } from './entra-client.js'

const RESET_BASE =
  'https://external-tenant.ciamlogin.com/external-tenant.onmicrosoft.com/resetpassword/v1.0/'

describe('#post', () => {
  let originalFetch

  beforeEach(() => {
    originalFetch = globalThis.fetch
    vi.spyOn(entraLogger, 'info').mockImplementation(() => {})
    vi.spyOn(entraLogger, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  test('Logs the whole Entra response with tokens redacted and no request values', async () => {
    globalThis.fetch = vi.fn(async () =>
      Response.json({
        continuation_token: 'secret-continuation',
        access_token: 'secret-access',
        refresh_token: 'secret-refresh',
        id_token: 'secret-id',
        status: 'in_progress',
        poll_interval: 2
      })
    )

    await post(
      'submit',
      { continuation_token: 'ct', new_password: 'Secret-Password-1' },
      { base: RESET_BASE, stepPrefix: 'resetpassword:' }
    )

    const [[logged, message]] = entraLogger.info.mock.calls
    expect(message).toBe('Entra resetpassword:submit succeeded')
    expect(logged.entra).toMatchObject({
      step: 'resetpassword:submit',
      url: `${RESET_BASE}submit`,
      requestFields: ['continuation_token', 'new_password'],
      status: 200,
      response: {
        continuation_token: '[redacted]',
        access_token: '[redacted]',
        refresh_token: '[redacted]',
        id_token: '[redacted]',
        status: 'in_progress',
        poll_interval: 2
      }
    })
    expect(JSON.stringify(logged)).not.toMatch(/secret|Secret-Password-1/)
  })

  test('Logs Entra error details as a warning', async () => {
    const error = {
      error: 'invalid_grant',
      suberror: 'password_too_weak',
      error_codes: [399246],
      error_description: 'New password is too weak',
      trace_id: 'trace-1',
      correlation_id: 'correlation-1'
    }
    globalThis.fetch = vi.fn(async () => Response.json(error, { status: 400 }))

    await expect(
      post(
        'submit',
        { new_password: 'x' },
        { base: RESET_BASE, stepPrefix: 'resetpassword:' }
      )
    ).rejects.toMatchObject({ subError: 'password_too_weak' })

    const [[logged, message]] = entraLogger.warn.mock.calls
    expect(message).toBe('Entra resetpassword:submit returned invalid_grant')
    expect(logged.entra).toMatchObject({ status: 400, response: error })
  })
})
