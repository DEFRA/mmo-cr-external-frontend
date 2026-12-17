import { errorWithoutDetail } from './error-without-detail.js'

describe('#errorWithoutDetail', () => {
  test('Should keep only the name and code and replace the message', () => {
    const original = Object.assign(new Error('connect ECONNREFUSED 10.0.0.1'), {
      name: 'ConnectError',
      code: 'ECONNREFUSED'
    })

    const result = errorWithoutDetail(original, 'Connection failed')

    expect(result).toMatchObject({
      name: 'ConnectError',
      code: 'ECONNREFUSED',
      message: 'Connection failed'
    })
    expect(result.stack).not.toContain('10.0.0.1')
  })

  test('Should use the cause code and cope with non-errors', () => {
    expect(
      errorWithoutDetail({ cause: { code: 'ETIMEDOUT' } }, 'Failed').code
    ).toBe('ETIMEDOUT')
    expect(errorWithoutDetail(undefined, 'Failed').message).toBe('Failed')
  })
})
