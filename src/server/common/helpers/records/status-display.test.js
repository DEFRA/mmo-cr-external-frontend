import {
  getStatusDisplay,
  getRecordStatus,
  getRecordDisplayStatus
} from './status-display.js'

describe('Frontend lifecycle display', () => {
  test.each([
    ['DRAFT', 'Amended', 1, 'Draft'],
    ['DRAFT', 'Amended', 3, 'Draft'],
    ['SUBMITTED', 'Submitted', 1, 'Received'],
    ['SUBMITTED', 'Submitted', 2, 'Amended'],
    ['SUBMITTED', 'Submitted', 3, 'Amended'],
    ['SUBMITTED', 'Late', 2, 'Late'],
    ['COMPLETE', 'Complete', 2, 'Complete']
  ])(
    'Should display %s/%s with %i submissions as %s',
    (status, displayStatus, numberOfSubmissions, expected) => {
      expect(
        getRecordDisplayStatus({ status, displayStatus, numberOfSubmissions })
      ).toBe(expected)
    }
  )

  test.each([
    ['DRAFT', 'Draft', 0, 'draft', 'govuk-tag--grey'],
    ['DRAFT', 'Amended', 1, 'draft', 'govuk-tag--grey'],
    ['SUBMITTED', 'Submitted', 0, 'submitted', 'govuk-tag--green'],
    ['SUBMITTED', 'Submitted', 1, 'submitted', 'govuk-tag--green'],
    ['SUBMITTED', 'Submitted', 2, 'amended', 'govuk-tag--blue'],
    ['SUBMITTED', 'Late', 2, 'late', 'govuk-tag--pink'],
    ['COMPLETE', 'Complete', 0, 'complete', 'govuk-tag--grey']
  ])(
    'Should resolve %s/%s with %i submissions to the %s status and its tag',
    (status, displayStatus, numberOfSubmissions, expected, tagClasses) => {
      const resolved = getRecordStatus({
        status,
        displayStatus,
        numberOfSubmissions
      })
      expect(resolved).toBe(expected)
      expect(getStatusDisplay(resolved).tagClasses).toBe(tagClasses)
    }
  )

  test('Should pass through an unrecognised display status without a status key', () => {
    const record = { status: 'ARCHIVED', displayStatus: 'Archived' }
    expect(getRecordStatus(record)).toBeUndefined()
    expect(getRecordDisplayStatus(record)).toBe('Archived')
  })
})

describe('#getStatusDisplay', () => {
  test('Should show a green Received tag', () => {
    expect(getStatusDisplay('submitted')).toEqual({
      text: 'Received',
      tagClasses: 'govuk-tag--green'
    })
  })

  test('Should show a blue Amended tag', () => {
    expect(getStatusDisplay('amended')).toEqual({
      text: 'Amended',
      tagClasses: 'govuk-tag--blue'
    })
  })

  test('Should show a yellow Unsent tag', () => {
    expect(getStatusDisplay('unsent')).toEqual({
      text: 'Unsent',
      tagClasses: 'govuk-tag--yellow'
    })
  })

  test('Should show a grey Draft tag', () => {
    expect(getStatusDisplay('draft')).toEqual({
      text: 'Draft',
      tagClasses: 'govuk-tag--grey'
    })
  })

  test('Should show a pink Late tag', () => {
    expect(getStatusDisplay('late')).toEqual({
      text: 'Late',
      tagClasses: 'govuk-tag--pink'
    })
  })

  test('Should fall back to a safe grey Unknown tag for an unrecognised status', () => {
    expect(getStatusDisplay('some-future-status')).toEqual({
      text: 'Unknown',
      tagClasses: 'govuk-tag--grey'
    })
  })
})
