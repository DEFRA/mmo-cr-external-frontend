import { entraLogger, post } from './entra-client.js'
import { config } from '#/config/config.js'

const mockUndiciFetch = vi.hoisted(() => vi.fn())

vi.mock('undici', () => ({
  fetch: mockUndiciFetch,
  ProxyAgent: vi.fn(function ProxyAgent() {
    return { isProxyAgent: true }
  })
}))

const RESET_BASE =
  'https://external-tenant.ciamlogin.com/external-tenant.onmicrosoft.com/resetpassword/v1.0/'

function restoreEnv(name, value) {
  if (value === undefined) {
    delete process.env[name]
  } else {
    process.env[name] = value
  }
}

describe('#post', () => {
  let originalFetch
  let originalHttpProxy
  let originalCdpHttpProxy
  let originalCdpHttpsProxy
  let originalHttpsProxy
  let originalHttpProxyEnv

  beforeEach(() => {
    originalFetch = globalThis.fetch
    originalHttpProxy = config.get('httpProxy')
    originalCdpHttpProxy = process.env.CDP_HTTP_PROXY
    originalCdpHttpsProxy = process.env.CDP_HTTPS_PROXY
    originalHttpsProxy = process.env.HTTPS_PROXY
    originalHttpProxyEnv = process.env.HTTP_PROXY
    config.set('httpProxy', null)
    delete process.env.CDP_HTTP_PROXY
    delete process.env.CDP_HTTPS_PROXY
    delete process.env.HTTPS_PROXY
    delete process.env.HTTP_PROXY
    mockUndiciFetch.mockReset()
    vi.spyOn(entraLogger, 'info').mockImplementation(() => {})
    vi.spyOn(entraLogger, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    config.set('httpProxy', originalHttpProxy)
    restoreEnv('CDP_HTTP_PROXY', originalCdpHttpProxy)
    restoreEnv('CDP_HTTPS_PROXY', originalCdpHttpsProxy)
    restoreEnv('HTTPS_PROXY', originalHttpsProxy)
    restoreEnv('HTTP_PROXY', originalHttpProxyEnv)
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

    const successCall = entraLogger.info.mock.calls.find(
      ([, message]) => message === 'Entra resetpassword:submit succeeded'
    )
    const [logged, message] = successCall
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

  test('Logs proxy and network error trace details', async () => {
    config.set('httpProxy', null)
    vi.spyOn(entraLogger, 'error').mockImplementation(() => {})
    const networkError = Object.assign(new Error('Proxy connection failed'), {
      cause: Object.assign(new Error('Connection refused'), {
        code: 'ECONNREFUSED'
      })
    })
    globalThis.fetch = vi.fn(async () => {
      throw networkError
    })

    await expect(
      post('initiate', { username: 'user@test.com' })
    ).rejects.toMatchObject({
      reason: 'unavailable',
      errorCode: 'network_error',
      subError: 'ECONNREFUSED'
    })

    const networkCall = entraLogger.error.mock.calls.find(
      ([logged]) => logged.entra?.event === 'network_error'
    )
    expect(networkCall).toBeDefined()
    expect(networkCall[0].entra).toMatchObject({
      step: 'initiate',
      event: 'network_error',
      proxyConfigured: false,
      requestFields: ['username'],
      errorName: 'Error',
      causeCode: 'ECONNREFUSED',
      causeMessage: 'Connection refused'
    })
  })

  test('Uses Undici and logs valid proxy details', async () => {
    config.set('httpProxy', 'http://proxy.test:8080')
    mockUndiciFetch.mockResolvedValue(
      Response.json({ challenge_type: 'password' })
    )

    await post('challenge', { continuation_token: 'ct' })

    expect(mockUndiciFetch).toHaveBeenCalledOnce()
    const [, init] = mockUndiciFetch.mock.calls[0]
    expect(init.dispatcher).toEqual({ isProxyAgent: true })
    const startedCall = entraLogger.info.mock.calls.find(
      ([, message]) => message === 'Entra challenge request started'
    )
    expect(startedCall[0].entra).toMatchObject({
      proxyConfigured: true,
      proxyHost: 'proxy.test:8080',
      proxyProtocol: 'http:',
      event: 'request_started'
    })
  })

  test('Uses CDP HTTPS proxy environment fallback', async () => {
    config.set('httpProxy', null)
    process.env.CDP_HTTPS_PROXY = 'http://cdp-proxy.test:3128'
    mockUndiciFetch.mockResolvedValue(
      Response.json({ challenge_type: 'password' })
    )

    await post('challenge', { continuation_token: 'ct' })

    expect(mockUndiciFetch).toHaveBeenCalledOnce()
    const [, init] = mockUndiciFetch.mock.calls[0]
    expect(init.dispatcher).toEqual({ isProxyAgent: true })
  })

  test('Logs an invalid proxy URL safely', async () => {
    config.set('httpProxy', '://invalid proxy')
    mockUndiciFetch.mockResolvedValue(
      Response.json({ challenge_type: 'password' })
    )

    await post('challenge', { continuation_token: 'ct' })

    const startedCall = entraLogger.info.mock.calls.find(
      ([logged]) => logged.entra?.event === 'request_started'
    )
    expect(startedCall[0].entra).toMatchObject({
      proxyConfigured: true,
      proxyUrlValid: false
    })
  })

  test('Handles an unexpected Entra response without a body', async () => {
    vi.spyOn(entraLogger, 'error').mockImplementation(() => {})
    globalThis.fetch = vi.fn(
      async () => new Response('not-json', { status: 502 })
    )

    await expect(
      post('initiate', { username: 'user@test.com' })
    ).rejects.toMatchObject({ reason: 'unavailable' })

    const unexpectedCall = entraLogger.error.mock.calls.find(
      ([, message]) =>
        message === 'Entra initiate returned an unexpected response'
    )
    expect(unexpectedCall).toBeDefined()
  })
})
