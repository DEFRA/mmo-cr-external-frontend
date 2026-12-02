import { entraLogger, post } from './entra-client.js'
import { authorityBase } from './entra-config.js'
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

describe('#post', () => {
  let originalFetch
  let originalHttpProxy

  beforeEach(() => {
    originalFetch = globalThis.fetch
    originalHttpProxy = config.get('httpProxy')
    mockUndiciFetch.mockReset()
    vi.spyOn(entraLogger, 'info').mockImplementation(() => {})
    vi.spyOn(entraLogger, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
    config.set('httpProxy', originalHttpProxy)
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

    const successCall = entraLogger.info.mock.calls.find(([, message]) =>
      message.startsWith('Entra resetpassword:submit succeeded')
    )
    const [logged, message] = successCall
    expect(message).toContain(
      `Entra resetpassword:submit succeeded | method=POST url=${RESET_BASE}submit host=external-tenant.ciamlogin.com`
    )
    expect(message).toContain('status=200')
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
    expect(message).toMatch(
      /^Entra resetpassword:submit returned invalid_grant \| method=POST /
    )
    expect(message).toContain('status=400 durationMs=')
    expect(message).toContain(
      'error=invalid_grant suberror=password_too_weak error_codes=[399246] error_description="New password is too weak"'
    )
    expect(message).toContain(
      'entraTraceId=trace-1 correlation_id=correlation-1'
    )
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

  test('Puts the full Entra URL, proxy host and transport causes in the network error message', async () => {
    config.set('httpProxy', 'http://user:proxy-secret@proxy.test:3128')
    vi.spyOn(entraLogger, 'error').mockImplementation(() => {})
    mockUndiciFetch.mockRejectedValue(
      Object.assign(new TypeError('fetch failed'), {
        cause: Object.assign(
          new Error('getaddrinfo ENOTFOUND tenant.ciamlogin.com'),
          { code: 'ENOTFOUND', syscall: 'getaddrinfo' }
        )
      })
    )

    await expect(
      post('initiate', { username: 'user@test.com' })
    ).rejects.toMatchObject({ reason: 'unavailable' })

    const url = `${authorityBase()}initiate`
    const [[, message]] = entraLogger.error.mock.calls
    expect(message).toContain(
      `Entra initiate request failed to reach Entra | method=POST url=${url} host=${new URL(url).host} proxy=http://proxy.test:3128`
    )
    expect(message).toContain('causeCode=ENOTFOUND')
    expect(message).toContain(
      'causes="TypeError:fetch failed <- Error:ENOTFOUND:getaddrinfo:getaddrinfo ENOTFOUND tenant.ciamlogin.com"'
    )
    expect(message).not.toMatch(/proxy-secret|user@test\.com/)
  })

  test('Logs nested transport cause details', async () => {
    vi.spyOn(entraLogger, 'error').mockImplementation(() => {})
    const root = Object.assign(new Error('fetch failed'), {
      code: 'UND_ERR_CONNECT',
      errno: -60,
      syscall: 'connect',
      address: '127.0.0.1',
      port: 3128,
      cause: Object.assign(new Error('Connection refused'), {
        code: 'ECONNREFUSED',
        errno: -111,
        syscall: 'connect',
        cause: new Error('proxy unreachable')
      })
    })
    globalThis.fetch = vi.fn(async () => {
      throw root
    })

    await expect(
      post('initiate', { username: 'user@test.com' })
    ).rejects.toMatchObject({
      reason: 'unavailable',
      causeCode: 'ECONNREFUSED',
      causeChain: expect.any(Array)
    })

    const networkCall = entraLogger.error.mock.calls.find(
      ([logged]) => logged.entra?.event === 'network_error'
    )
    expect(networkCall[0].entra).toMatchObject({
      errorCode: 'UND_ERR_CONNECT',
      errorErrno: -60,
      errorSyscall: 'connect',
      errorAddress: '127.0.0.1',
      errorPort: 3128,
      causeCode: 'ECONNREFUSED',
      causeChain: [
        expect.objectContaining({ code: 'UND_ERR_CONNECT' }),
        expect.objectContaining({ code: 'ECONNREFUSED' }),
        expect.objectContaining({ message: 'proxy unreachable' })
      ]
    })
  })

  test('Logs proxy 403 response headers', async () => {
    vi.spyOn(entraLogger, 'error').mockImplementation(() => {})
    globalThis.fetch = vi.fn(
      async () =>
        new Response('<html>Access Denied</html>', {
          status: 403,
          headers: {
            'Content-Type': 'text/html',
            'X-Squid-Error': 'ERR_CUSTOM_ACCESS_DENIED',
            Via: 'squid/7.6',
            Location: 'file:///ERR_CUSTOM_ACCESS_DENIED'
          }
        })
    )

    await expect(
      post('initiate', { username: 'user@test.com' })
    ).rejects.toMatchObject({ reason: 'unavailable' })

    const responseCall = entraLogger.error.mock.calls.find(
      ([logged]) => logged.entra?.event === 'response_received'
    )
    expect(responseCall[0].entra).toMatchObject({
      status: 403,
      proxyResponse: {
        location: 'file:///ERR_CUSTOM_ACCESS_DENIED',
        via: 'squid/7.6',
        squidError: 'ERR_CUSTOM_ACCESS_DENIED',
        cacheStatus: null
      }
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
    const startedCall = entraLogger.info.mock.calls.find(([, message]) =>
      message.startsWith('Entra challenge request started')
    )
    expect(startedCall[0].entra).toMatchObject({
      proxyConfigured: true,
      proxyHost: 'proxy.test:8080',
      proxyProtocol: 'http:',
      event: 'request_started'
    })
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

    const unexpectedCall = entraLogger.error.mock.calls.find(([, message]) =>
      message.startsWith('Entra initiate returned an unexpected response')
    )
    expect(unexpectedCall).toBeDefined()
  })
})
