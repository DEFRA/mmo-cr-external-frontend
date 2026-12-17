import { cdpSafeReason } from './entra-password-reset.js'

describe('#cdpSafeReason', () => {
  test('Should replace the word password so CDP does not mask the log message', () => {
    expect(cdpSafeReason('password_too_weak')).toBe('credential_too_weak')
  })

  test('Should leave other reasons and missing values unchanged', () => {
    expect(cdpSafeReason('invalid_code')).toBe('invalid_code')
    expect(cdpSafeReason(undefined)).toBeUndefined()
  })
})
