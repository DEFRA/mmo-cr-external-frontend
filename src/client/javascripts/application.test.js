// @vitest-environment jsdom
import { vi } from 'vitest'

const createAll = vi.fn()
const initialiseStatisticalAreaMap = vi.fn().mockResolvedValue(undefined)
const initialiseStatisticalAreaSearch = vi.fn().mockResolvedValue(undefined)
const initialisePortSearch = vi.fn()
const initialiseClearInputErrors = vi.fn()
const initialisePointerFocus = vi.fn()
const initialiseCatchSubmission = vi.fn()

vi.mock('govuk-frontend', () => ({
  createAll,
  Button: 'Button',
  Checkboxes: 'Checkboxes',
  ErrorSummary: 'ErrorSummary',
  PasswordInput: 'PasswordInput',
  Radios: 'Radios',
  SkipLink: 'SkipLink'
}))
vi.mock('./modules/statistical-area-map.js', () => ({
  initialiseStatisticalAreaMap
}))
vi.mock('./modules/statistical-area-search.js', () => ({
  initialiseStatisticalAreaSearch
}))
vi.mock('./modules/port-search.js', () => ({ initialisePortSearch }))
vi.mock('./clear-input-error.js', () => ({ initialiseClearInputErrors }))
vi.mock('./pointer-focus.js', () => ({ initialisePointerFocus }))
vi.mock('./catch-submission.js', () => ({ initialiseCatchSubmission }))

describe('application entry point', () => {
  test('Should initialise every GOV.UK Frontend component and app module', async () => {
    await import('./application.js')

    expect(createAll).toHaveBeenCalledWith('Button')
    expect(createAll).toHaveBeenCalledWith('Checkboxes')
    expect(createAll).toHaveBeenCalledWith('ErrorSummary')
    expect(createAll).toHaveBeenCalledWith('PasswordInput')
    expect(createAll).toHaveBeenCalledWith('Radios')
    expect(createAll).toHaveBeenCalledWith('SkipLink')
    expect(initialiseStatisticalAreaMap).toHaveBeenCalled()
    expect(initialiseStatisticalAreaSearch).toHaveBeenCalled()
    expect(initialisePortSearch).toHaveBeenCalled()
    expect(initialiseClearInputErrors).toHaveBeenCalled()
    expect(initialisePointerFocus).toHaveBeenCalled()
    expect(initialiseCatchSubmission).toHaveBeenCalled()
  })
})
