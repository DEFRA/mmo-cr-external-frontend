import { load } from 'cheerio'

import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'

describe('#statisticalAreaOtherController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should provide expected response', async () => {
    const { result, statusCode } = await server.inject({
      method: 'GET',
      url: '/statistical-area-other'
    })

    expect(result).toEqual(
      expect.stringContaining(
        'Select the statistical sub area where the majority of your catch was caught |'
      )
    )
    expect(statusCode).toBe(statusCodes.ok)
  })

  test('Should render the manual entry input and Back link', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/statistical-area-other'
    })
    const $ = load(result)

    expect($('label[for="alternativeStatisticalArea"]').text().trim()).toBe(
      'Statistical sub area - For example, 46E45'
    )
    expect($('#alternativeStatisticalArea').attr('placeholder')).toBe(
      'Start typing to display the list'
    )
    expect(
      $('#alternativeStatisticalArea').hasClass('app-autocomplete__input')
    ).toBe(true)
    expect($('.app-autocomplete__arrow').attr('aria-hidden')).toBe('true')
    expect(
      $('[data-statistical-area-search-panel]').attr('hidden')
    ).toBeDefined()
    expect($('#statistical-area-results').attr('role')).toBe('listbox')
    expect($('input[type="radio"]')).toHaveLength(10)
    expect($('input[type="radio"]:checked')).toHaveLength(0)
    expect(
      $('[data-testid="app-page-navigation-back-link"]').attr('href')
    ).toBe('/statistical-area')
  })

  test('Should pre-fill the input with a previously-saved value', async () => {
    const setResponse = await server.inject({
      method: 'POST',
      url: '/statistical-area-other',
      payload: {
        statisticalArea: 'other',
        alternativeStatisticalArea: '30F04'
      }
    })
    const cookie = setResponse.headers['set-cookie'][0].split(';')[0]

    const { result } = await server.inject({
      method: 'GET',
      url: '/statistical-area-other',
      headers: { cookie }
    })
    const $ = load(result)

    expect($('#alternativeStatisticalArea').attr('value')).toBe('30F04')
    expect(
      $('[data-statistical-area-search-panel]').attr('hidden')
    ).toBeUndefined()
    expect($('input[value="other"]').prop('checked')).toBe(true)
  })

  test('Should render coordinates for a previously-saved manual entry without JavaScript', async () => {
    const setResponse = await server.inject({
      method: 'POST',
      url: '/statistical-area-other',
      payload: {
        statisticalArea: 'other',
        alternativeStatisticalArea: '30F04'
      }
    })
    const cookie = setResponse.headers['set-cookie'][0].split(';')[0]

    const { result } = await server.inject({
      method: 'GET',
      url: '/statistical-area-other',
      headers: { cookie }
    })
    const $ = load(result)

    const coordinates = $('[data-statistical-area-coordinates]')
    expect(coordinates.attr('hidden')).toBeUndefined()
    expect(
      $('[data-statistical-area-coordinates-value]').text().trim()
    ).toMatch(/^-?\d+\.\d{4}, -?\d+\.\d{4}$/)
  })

  test('Should render coordinates for a previously-selected known area without JavaScript', async () => {
    const { result: initialResult } = await server.inject({
      method: 'GET',
      url: '/statistical-area-other'
    })
    const knownAreaCode = load(initialResult)('input[type="radio"]')
      .filter((_, element) => element.attribs.value !== 'other')
      .first()
      .attr('value')

    const setResponse = await server.inject({
      method: 'POST',
      url: '/statistical-area-other',
      payload: { statisticalArea: knownAreaCode }
    })
    const cookie = setResponse.headers['set-cookie'][0].split(';')[0]

    const { result } = await server.inject({
      method: 'GET',
      url: '/statistical-area-other',
      headers: { cookie }
    })
    const $ = load(result)

    expect($(`input[value="${knownAreaCode}"]`).attr('checked')).toBe('checked')
    expect(
      $('[data-statistical-area-coordinates]').attr('hidden')
    ).toBeUndefined()
    expect(
      $('[data-statistical-area-coordinates-value]').text().trim()
    ).toMatch(/^-?\d+\.\d{4}, -?\d+\.\d{4}$/)
  })
})

describe('#statisticalAreaOtherSubmitController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should resolve a selected API area by code and GUID item route', async () => {
    const feature = {
      type: 'Feature',
      id: 'area-guid',
      properties: {
        id: 'area-guid',
        code: '27D86',
        name: 'ICES subrectangle 27D86',
        areaType: 'ices-subrectangle',
        parentCode: '27D8',
        parentName: 'ICES rectangle 27D8',
        centroid: { longitude: -4.5, latitude: 50.25 }
      },
      geometry: { type: 'Polygon', coordinates: [] }
    }
    const fetchMock = vi.fn((url) =>
      Promise.resolve({
        ok: true,
        status: 200,
        headers: { get: () => '"areas-v1"' },
        json: async () =>
          url.endsWith('/area-guid')
            ? feature
            : {
                type: 'FeatureCollection',
                metadata: { dataset: 'map-statistical-areas' },
                features: [feature]
              }
      })
    )
    vi.stubGlobal('fetch', fetchMock)

    try {
      const { statusCode } = await server.inject({
        method: 'POST',
        url: '/statistical-area-other',
        payload: {
          statisticalArea: 'other',
          alternativeStatisticalArea: '27D86'
        }
      })
      expect(statusCode).toBe(303)
      expect(fetchMock.mock.calls.map(([url]) => url)).toContain(
        'http://localhost:3002/api/v1/reference-data/map/statistical-areas?query=27D86'
      )
      expect(fetchMock.mock.calls.map(([url]) => url)).toContain(
        'http://localhost:3002/api/v1/reference-data/map/statistical-areas/area-guid'
      )
    } finally {
      vi.unstubAllGlobals()
    }
  })

  test('Should use bundled coordinates when the API collection has no matching code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          type: 'FeatureCollection',
          metadata: { dataset: 'map-statistical-areas' },
          features: []
        })
      })
    )

    try {
      const response = await server.inject({
        method: 'POST',
        url: '/statistical-area-other',
        payload: {
          statisticalArea: 'other',
          alternativeStatisticalArea: '30F04'
        }
      })

      expect(response.statusCode).toBe(statusCodes.seeOther)
      expect(response.headers.location).toBe('/species-selection')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  test('Should fall back to bundled coordinates when reference data is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

    try {
      const response = await server.inject({
        method: 'POST',
        url: '/statistical-area-other',
        payload: {
          statisticalArea: 'other',
          alternativeStatisticalArea: '30F04'
        }
      })

      expect(response.statusCode).toBe(statusCodes.seeOther)
      expect(response.headers.location).toBe('/species-selection')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  test('Should redirect back to check your answers when a valid area and return query are supplied', async () => {
    const { statusCode, headers } = await server.inject({
      method: 'POST',
      url: '/statistical-area-other?return=/check-answers',
      payload: { statisticalArea: 'other', alternativeStatisticalArea: '30F02' }
    })

    expect(statusCode).toBe(303)
    expect(headers.location).toBe('/check-answers')
  })

  test('Should redirect to the species selection page on a valid reference-data submission', async () => {
    const { statusCode, headers } = await server.inject({
      method: 'POST',
      url: '/statistical-area-other',
      payload: {
        statisticalArea: 'other',
        alternativeStatisticalArea: '30F04'
      }
    })

    expect(statusCode).toBe(303)
    expect(headers.location).toBe('/species-selection')
  })

  test('Should re-render the page with an error summary when no area is entered', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/statistical-area-other',
      payload: { statisticalArea: 'other' }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary')).toHaveLength(1)
    expect($('.govuk-error-summary').text()).toContain(
      'Enter a valid statistical sub area code.'
    )
    expect($('.govuk-error-message')).toHaveLength(1)
  })

  test('Should re-render the page with a format error for an incorrectly formatted area', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/statistical-area-other',
      payload: {
        statisticalArea: 'other',
        alternativeStatisticalArea: 'ABCDE'
      }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary')).toHaveLength(1)
    expect($('.govuk-error-summary').text()).toContain(
      'Enter a statistical subrectangle in the correct format, for example 38E84'
    )
  })

  test('Should re-render the page with an invalid-code error for an unknown area', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/statistical-area-other',
      payload: {
        statisticalArea: 'other',
        alternativeStatisticalArea: '99Z99'
      }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Enter a valid statistical sub area code.'
    )
  })

  test('Should show the selection error when no statistical subrectangle is selected', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/statistical-area-other',
      payload: {}
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Select a statistical subrectangle'
    )
    expect($('#statisticalArea-error').text()).toContain(
      'Select a statistical subrectangle'
    )
  })

  test('Should preserve the submitted value in the input after a validation error', async () => {
    const { result } = await server.inject({
      method: 'POST',
      url: '/statistical-area-other',
      payload: {
        statisticalArea: 'other',
        alternativeStatisticalArea: 'ABCDE'
      }
    })
    const $ = load(result)

    expect($('#alternativeStatisticalArea').attr('value')).toBe('ABCDE')
  })

  test.each([
    [
      "' AND '1'='2",
      'Enter a statistical subrectangle in the correct format, for example 38E84'
    ],
    ['99Z99', 'Enter a valid statistical sub area code.'],
    ['', 'Enter a valid statistical sub area code.']
  ])(
    'Should keep Other selected and the input visible after an error for %j',
    async (alternativeStatisticalArea, errorText) => {
      const { result } = await server.inject({
        method: 'POST',
        url: '/statistical-area-other',
        payload: { statisticalArea: 'other', alternativeStatisticalArea }
      })
      const $ = load(result)

      expect(
        $('input[name="statisticalArea"][value="other"]').attr('checked')
      ).toBeDefined()
      expect(
        $('[data-statistical-area-search-panel]').attr('hidden')
      ).toBeUndefined()
      expect($('#alternativeStatisticalArea').attr('value') ?? '').toBe(
        alternativeStatisticalArea
      )
      expect($('#alternativeStatisticalArea-error').text()).toContain(errorText)
    }
  )

  test('Should redirect to species-selection when a valid reference-data subrectangle code is selected', async () => {
    const { statusCode, headers } = await server.inject({
      method: 'POST',
      url: '/statistical-area-other',
      payload: { statisticalArea: '30F04' }
    })

    expect(statusCode).toBe(303)
    expect(headers.location).toBe('/species-selection')
  })

  test('Should return a bad request when an unknown reference-data subrectangle code is selected', async () => {
    const { statusCode } = await server.inject({
      method: 'POST',
      url: '/statistical-area-other',
      payload: { statisticalArea: '99Z99' }
    })

    expect(statusCode).toBe(statusCodes.badRequest)
  })
})
