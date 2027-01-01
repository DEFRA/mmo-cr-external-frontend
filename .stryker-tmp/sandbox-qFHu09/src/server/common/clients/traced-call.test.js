// @ts-nocheck
import { fallbackRoute, tracedCall } from './traced-call.js'

const mockLogger = vi.hoisted(() => ({
  debug: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  info: vi.fn()
}))

vi.mock('#/server/common/helpers/logging/logger.js', () => ({
  createLogger: () => mockLogger
}))

describe('#fallbackRoute', () => {
  test('Should template every non-static segment and drop the query string', () => {
    expect(fallbackRoute('/v1/catch-records/6a1b2c/history?limit=5')).toBe(
      '/v1/{id}/{id}/{id}'
    )
  })

  test('Should not leak alphabetic ids or underscored segments', () => {
    expect(fallbackRoute('/v1/vessels/abc/favourite-gears/xyz')).toBe(
      '/v1/{id}/{id}/{id}/{id}'
    )
    expect(fallbackRoute('/poll_completion')).toBe('/{id}')
  })

  test('Should drop the scheme and host of a full URL', () => {
    expect(
      fallbackRoute('https://host.test/api/v1/reference-data/map/ports?x=1')
    ).toBe('/api/v1/{id}/{id}/{id}')
  })

  test('Should cope with a missing path', () => {
    expect(fallbackRoute(undefined)).toBe('')
  })
})

describe('#tracedCall', () => {
  const options = {
    service: 'CATCH-RECORDING',
    fn: 'request',
    path: '/v1/catch-records/abc123?secret=1',
    route: '/v1/catch-records/{id}'
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('Should log success at debug with the explicit route and return the response', async () => {
    const response = { status: 200 }
    const result = await tracedCall({ ...options, call: async () => response })

    expect(result).toBe(response)
    expect(mockLogger.debug).toHaveBeenCalledTimes(1)
    const [message] = mockLogger.debug.mock.calls[0]
    expect(message).toMatch(
      /^\[BACKEND-CALL\]\[CATCH-RECORDING\]\[request\]\[SUCCESS\]\[\{"method":"GET","route":"\/v1\/catch-records\/\{id\}","statusCode":200,"durationMs":\d+\}\]$/
    )
    expect(message).not.toContain('abc123')
    expect(message).not.toContain('secret')
  })

  test('Should log a static route as given, e.g. /poll_completion', async () => {
    await tracedCall({
      service: 'ENTRA',
      fn: 'post',
      method: 'POST',
      path: '/poll_completion',
      route: '/poll_completion',
      call: async () => ({ status: 200 })
    })

    expect(mockLogger.debug.mock.calls[0][0]).toContain(
      '"route":"/poll_completion"'
    )
  })

  test('Should fall back to a templated route when none is given', async () => {
    await tracedCall({
      service: 'CATCH-RECORDING',
      fn: 'request',
      path: '/v1/catch-records/abc?x=1',
      call: async () => ({ status: 200 })
    })

    const [message] = mockLogger.debug.mock.calls[0]
    expect(message).toContain('"route":"/v1/{id}/{id}"')
    expect(message).not.toContain('abc')
  })

  test('Should log an error status as a warning and still return it', async () => {
    const response = { status: 503 }
    const result = await tracedCall({
      ...options,
      method: 'POST',
      call: async () => response
    })

    expect(result).toBe(response)
    expect(mockLogger.warn).toHaveBeenCalledTimes(1)
    expect(mockLogger.warn.mock.calls[0][0]).toMatch(
      /^\[BACKEND-CALL\]\[CATCH-RECORDING\]\[request\]\[REJECTED\]\[\{"method":"POST","route":"\/v1\/catch-records\/\{id\}","statusCode":503,"durationMs":\d+\}\]$/
    )
    expect(mockLogger.debug).not.toHaveBeenCalled()
  })

  test('Should log a failure with the error and rethrow the same error', async () => {
    const error = new Error('fetch failed')

    await expect(
      tracedCall({
        ...options,
        call: async () => {
          throw error
        }
      })
    ).rejects.toBe(error)

    expect(mockLogger.error).toHaveBeenCalledTimes(1)
    const [fields, message] = mockLogger.error.mock.calls[0]
    expect(fields.err).toBeInstanceOf(Error)
    expect(fields.err.message).toBe('fetch failed')
    expect(message).toMatch(
      /^\[BACKEND-CALL\]\[CATCH-RECORDING\]\[request\]\[FAILURE\]\[Error\]\[fetch failed\]\[\{"method":"GET","route":"\/v1\/catch-records\/\{id\}","durationMs":\d+\}\]$/
    )
    expect(message).not.toContain('abc123')
  })
})
