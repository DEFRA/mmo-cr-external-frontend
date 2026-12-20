import {
  validateDateInput,
  formatIsoDate,
  addDaysToIsoDate,
  todayIsoDate
} from './date-input.js'

const departureOptions = {
  subject: 'the date you left for your trip',
  partSubject: 'Date you left for your trip',
  formatMessage: 'Enter a date in the correct format, for example 31 3 2019',
  minDate: '2025-07-24',
  minDateMessage:
    'Date you left for your trip must be on or after 24 July 2025',
  maxDate: '2026-01-01',
  maxDateMessage: 'Date you left for your trip must be today or in the past'
}

describe('#validateDateInput', () => {
  test('Should reject when all parts are missing', () => {
    const result = validateDateInput(
      { day: '', month: '', year: '' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe('Enter the date you left for your trip')
    expect(result.fieldErrors).toEqual({ day: true, month: true, year: true })
  })

  test('Should reject when only the day is missing', () => {
    const result = validateDateInput(
      { day: '', month: '3', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Date you left for your trip must include a day'
    )
    expect(result.fieldErrors).toEqual({ day: true, month: false, year: false })
  })

  test('Should reject when only the month is missing', () => {
    const result = validateDateInput(
      { day: '31', month: '', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Date you left for your trip must include a month'
    )
    expect(result.fieldErrors).toEqual({ day: false, month: true, year: false })
  })

  test('Should reject when only the year is missing', () => {
    const result = validateDateInput(
      { day: '31', month: '3', year: '' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Date you left for your trip must include a year'
    )
    expect(result.fieldErrors).toEqual({ day: false, month: false, year: true })
  })

  test('Should reject and name every missing part when more than one is missing', () => {
    const result = validateDateInput(
      { day: '', month: '', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Date you left for your trip must include a day and month'
    )
    expect(result.fieldErrors).toEqual({ day: true, month: true, year: false })
  })

  test('Should reject a non-numeric day', () => {
    const result = validateDateInput(
      { day: 'aa', month: '3', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Enter a date in the correct format, for example 31 3 2019'
    )
    expect(result.fieldErrors).toEqual({ day: true, month: false, year: false })
  })

  test('Should reject a non-numeric month', () => {
    const result = validateDateInput(
      { day: '31', month: 'March', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Enter a date in the correct format, for example 31 3 2019'
    )
    expect(result.fieldErrors).toEqual({ day: false, month: true, year: false })
  })

  test('Should reject a non-numeric year', () => {
    const result = validateDateInput(
      { day: '31', month: '3', year: 'twenty' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Enter a date in the correct format, for example 31 3 2019'
    )
    expect(result.fieldErrors).toEqual({ day: false, month: false, year: true })
  })

  test.each([
    ['only spaces', '  '],
    ['null', null]
  ])('Should treat a day that is %s as missing', (_case, day) => {
    const result = validateDateInput(
      { day, month: '3', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Date you left for your trip must include a day'
    )
    expect(result.fieldErrors).toEqual({ day: true, month: false, year: false })
  })

  test('Should use the custom message for the combination of missing parts', () => {
    const result = validateDateInput(
      { day: '', month: '', year: '2025' },
      'tripDepartureDate',
      {
        ...departureOptions,
        missingMessages: { dayMonth: 'Enter the day and month you left' }
      }
    )

    expect(result.errorMessage).toBe('Enter the day and month you left')
  })

  test('Should accept parts with surrounding spaces', () => {
    const result = validateDateInput(
      { day: ' 24 ', month: ' 7 ', year: ' 2025 ' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result).toEqual({ isValid: true, isoDate: '2025-07-24' })
  })

  test.each([
    [
      'day with trailing letters',
      { day: '12abc', month: '3', year: '2025' },
      { day: true, month: false, year: false }
    ],
    [
      'day with leading letters',
      { day: 'a12', month: '3', year: '2025' },
      { day: true, month: false, year: false }
    ],
    [
      'month with trailing letters',
      { day: '12', month: '3x', year: '2025' },
      { day: false, month: true, year: false }
    ],
    [
      'year with trailing letters',
      { day: '12', month: '3', year: '2025x' },
      { day: false, month: false, year: true }
    ],
    [
      'year with leading letters',
      { day: '12', month: '3', year: 'x2025' },
      { day: false, month: false, year: true }
    ]
  ])('Should reject a %s', (_case, parts, fieldErrors) => {
    const result = validateDateInput(
      parts,
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Enter a date in the correct format, for example 31 3 2019'
    )
    expect(result.fieldErrors).toEqual(fieldErrors)
  })

  test.each([
    ['not in the correct format', { day: 'aa', month: '3', year: '2025' }],
    ['not a real date', { day: '31', month: '2', year: '2025' }]
  ])(
    'Should default to the real date message when a date is %s',
    (_case, parts) => {
      const { formatMessage, ...options } = departureOptions

      expect(
        validateDateInput(parts, 'tripDepartureDate', options).errorMessage
      ).toBe('Date must be a real date')
    }
  )

  test('Should reject a year that is not exactly 4 digits', () => {
    const result = validateDateInput(
      { day: '9', month: '9', year: '1' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Enter a date in the correct format, for example 31 3 2019'
    )
    expect(result.fieldErrors).toEqual({ day: false, month: false, year: true })
  })

  test('Should reject a day that does not exist in the given month (31 February)', () => {
    const result = validateDateInput(
      { day: '31', month: '2', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Enter a date in the correct format, for example 31 3 2019'
    )
    expect(result.fieldErrors).toEqual({ day: true, month: false, year: false })
  })

  test('Should reject 29 February in a non-leap year', () => {
    const result = validateDateInput(
      { day: '29', month: '2', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Enter a date in the correct format, for example 31 3 2019'
    )
    expect(result.fieldErrors).toEqual({ day: true, month: false, year: false })
  })

  test('Should reject 30 February (invalid day for any year)', () => {
    const result = validateDateInput(
      { day: '30', month: '2', year: '2028' },
      'tripDepartureDate',
      { ...departureOptions, maxDate: '2028-12-31' }
    )

    expect(result.isValid).toBe(false)
    expect(result.fieldErrors).toEqual({ day: true, month: false, year: false })
  })

  test('Should reject a day of 0', () => {
    const result = validateDateInput(
      { day: '0', month: '6', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.fieldErrors).toEqual({ day: true, month: false, year: false })
  })

  test('Should reject a day of 32', () => {
    const result = validateDateInput(
      { day: '32', month: '6', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.fieldErrors).toEqual({ day: true, month: false, year: false })
  })

  test('Should reject a month of 0', () => {
    const result = validateDateInput(
      { day: '15', month: '0', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.fieldErrors).toEqual({ day: true, month: true, year: false })
  })

  test('Should reject a month of 13', () => {
    const result = validateDateInput(
      { day: '15', month: '13', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.fieldErrors).toEqual({ day: true, month: true, year: false })
  })

  test('Should accept 29 February in a leap year', () => {
    const result = validateDateInput(
      { day: '29', month: '2', year: '2028' },
      'tripDepartureDate',
      { ...departureOptions, maxDate: '2028-12-31' }
    )

    expect(result.isValid).toBe(true)
    expect(result.isoDate).toBe('2028-02-29')
  })

  test('Should accept 29 February in a century leap year (divisible by 400)', () => {
    const result = validateDateInput(
      { day: '29', month: '2', year: '2000' },
      'tripDepartureDate',
      { ...departureOptions, minDate: undefined, maxDate: '2000-12-31' }
    )

    expect(result.isValid).toBe(true)
    expect(result.isoDate).toBe('2000-02-29')
  })

  test('Should reject 29 February in a century non-leap year (divisible by 100 but not 400)', () => {
    const result = validateDateInput(
      { day: '29', month: '2', year: '1900' },
      'tripDepartureDate',
      { ...departureOptions, minDate: undefined, maxDate: '1900-12-31' }
    )

    expect(result.isValid).toBe(false)
    expect(result.fieldErrors).toEqual({ day: true, month: false, year: false })
  })

  test('Should accept 31 December as the last day of a month', () => {
    const result = validateDateInput(
      { day: '31', month: '12', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(true)
    expect(result.isoDate).toBe('2025-12-31')
  })

  test('Should accept a normal valid date within range', () => {
    const result = validateDateInput(
      { day: '31', month: '8', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(true)
    expect(result.isoDate).toBe('2025-08-31')
  })

  test('Should reject a year before the configured minimum date (e.g. 1223)', () => {
    const result = validateDateInput(
      { day: '9', month: '9', year: '1223' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Date you left for your trip must be on or after 24 July 2025'
    )
    expect(result.fieldErrors).toEqual({ day: true, month: true, year: true })
  })

  test('Should reject a date before the configured minimum date', () => {
    const result = validateDateInput(
      { day: '1', month: '1', year: '2025' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Date you left for your trip must be on or after 24 July 2025'
    )
    expect(result.fieldErrors).toEqual({ day: true, month: true, year: true })
  })

  test('Should reject a date after the configured maximum date (e.g. 2222)', () => {
    const result = validateDateInput(
      { day: '9', month: '9', year: '2222' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Date you left for your trip must be today or in the past'
    )
    expect(result.fieldErrors).toEqual({ day: true, month: true, year: true })
  })

  test('Should reject a date after the maximum date (future)', () => {
    const result = validateDateInput(
      { day: '1', month: '1', year: '2099' },
      'tripDepartureDate',
      departureOptions
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Date you left for your trip must be today or in the past'
    )
    expect(result.fieldErrors).toEqual({ day: true, month: true, year: true })
  })

  test('Should default maxDate to today when not supplied', () => {
    const { maxDate: _omit, ...optionsWithoutMaxDate } = departureOptions
    const result = validateDateInput(
      { day: '1', month: '1', year: '2099' },
      'tripDepartureDate',
      optionsWithoutMaxDate
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Date you left for your trip must be today or in the past'
    )
  })

  test('Should reject a date earlier than notBeforeDate', () => {
    const result = validateDateInput(
      { day: '1', month: '8', year: '2025' },
      'tripReturnDate',
      {
        subject: 'the date you returned from your trip',
        partSubject: 'Date you left for your trip',
        formatMessage:
          'Date you returned from your trip must be in the format 31 3 2019',
        maxDate: '2026-01-01',
        maxDateMessage:
          'Date you returned from your trip must be today or in the past',
        notBeforeDate: '2025-08-10',
        notBeforeMessage:
          'Date you returned from your trip must be the same as or after the date you left'
      }
    )

    expect(result.isValid).toBe(false)
    expect(result.errorMessage).toBe(
      'Date you returned from your trip must be the same as or after the date you left'
    )
    expect(result.fieldErrors).toEqual({ day: true, month: true, year: true })
  })

  test('Should accept a date on or after notBeforeDate', () => {
    const result = validateDateInput(
      { day: '10', month: '8', year: '2025' },
      'tripReturnDate',
      {
        subject: 'the date you returned from your trip',
        partSubject: 'Date you left for your trip',
        maxDate: '2026-01-01',
        notBeforeDate: '2025-08-10'
      }
    )

    expect(result.isValid).toBe(true)
    expect(result.isoDate).toBe('2025-08-10')
  })

  test('Should reject a date later than notAfterDate and accept one on it', () => {
    const options = {
      subject: 'the date you returned from your trip',
      partSubject: 'Date you left for your trip',
      maxDate: '2026-01-01',
      notAfterDate: '2025-08-31',
      notAfterMessage: 'Your trip cannot be longer than 30 days'
    }

    const rejected = validateDateInput(
      { day: '1', month: '9', year: '2025' },
      'tripReturnDate',
      options
    )
    const accepted = validateDateInput(
      { day: '31', month: '8', year: '2025' },
      'tripReturnDate',
      options
    )

    expect(rejected.isValid).toBe(false)
    expect(rejected.errorMessage).toBe(
      'Your trip cannot be longer than 30 days'
    )
    expect(accepted.isValid).toBe(true)
  })
})

describe('#addDaysToIsoDate', () => {
  test.each([
    ['2026-11-16', -365, '2025-11-16'],
    ['2024-03-01', -365, '2023-03-02'],
    ['2025-10-01', 30, '2025-10-31'],
    ['2025-12-20', 30, '2026-01-19']
  ])('Should add %s + %s days = %s', (isoDate, days, expected) => {
    expect(addDaysToIsoDate(isoDate, days)).toBe(expected)
  })
})

describe('#formatIsoDate', () => {
  test('Should format an ISO date as "D Month YYYY"', () => {
    expect(formatIsoDate('2025-07-24')).toBe('24 July 2025')
  })
})

describe('#todayIsoDate', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  test('Should return the current UTC date as YYYY-MM-DD', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-05T23:30:00Z'))

    expect(todayIsoDate()).toBe('2026-03-05')
  })
})
