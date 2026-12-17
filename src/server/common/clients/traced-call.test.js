import { routeTemplate, tracedCall } from './traced-call.js'

const mockLogger = vi.hoisted(() => ({
  debug: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  info: vi.fn()
}))

vi.mock('#/server/common/helpers/logging/logger.js', () => ({
  createLogger: () => mockLogger
}))

describe('#routeTemplate', () => {
  test('Should replace ids and drop the query string', () => {
    expect(routeTemplate('/v1/catch-records/6a1b2c/history?limit=5')).toBe(
      '/v1/catch-records/{id}/history'
    )
  })

  test('Should keep literal segments and template nested ids', () => {
    expect(routeTemplate('/v1/vessels/abc-123/favourite-gears/9f8e7d')).toBe(
      '/v1/vessels/{id}/favourite-gears/{id}'
    )
  })

  test('Should drop the scheme and host of a full URL', () => {
    expect(
      routeTemplate('https://host.test/api/v1/reference-data/map/ports?x=1')
    ).toBe('/api/v1/reference-data/map/ports')
  })

  test('Should cope with a missing path', () => {
    expect(routeTemplate(undefined)).toBe('')
  })
})

describe('#tracedCall', () => {
  const options = {
    service: 'CATCH-RECORDING',
    fn: 'request',
    path: '/v1/catch-records/abc123?secret=1'
  }

  test('Should log success at debug and return the response', async () => {
    const response = { status: 200 }
    const result = await tracedCall({ ...options, call: async () => response })

    expect(result).toBe(response)
    const [message] = mockLogger.debug.mock.calls[0]
    expect(message).toMatch(
      /^\[BACKEND-CALL\]\[CATCH-RECORDING\]\[request\]\[SUCCESS\]\[\{"method":"GET","route":"\/v1\/catch-records\/\{id\}","statusCode":200,"durationMs":\d+\}\]$/
    )
    expect(message).not.toContain('abc123')
    expect(message).not.toContain('secret')
  })

  test('Should log an error status as a warning and still return it', async () => {
    const response = { status: 503 }
    const result = await tracedCall({
      ...options,
      method: 'POST',
      call: async () => response
    })

    expect(result).toBe(response)
    expect(mockLogger.warn.mock.calls[0][0]).toContain(
      '[REJECTED][{"method":"POST"'
    )
  })

  test('Should log a failure and rethrow the same error', async () => {
    const error = new Error('fetch failed')

    await expect(
      tracedCall({
        ...options,
        call: async () => {
          throw error
        }
      })
    ).rejects.toBe(error)

    expect(
      mockLogger.error.mock.calls[0][1] ?? mockLogger.error.mock.calls[0][0]
    ).toBeDefined()
    expect(JSON.stringify(mockLogger.error.mock.calls[0])).toContain(
      '[FAILURE]'
    )
  })
})
