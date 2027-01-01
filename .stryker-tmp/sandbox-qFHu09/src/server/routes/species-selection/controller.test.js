// @ts-nocheck
import { load } from 'cheerio'

import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { speciesSelectionController } from './controller.js'
import { runAsSignedInUser } from '#/test-helpers/authentication.js'
import {
  mockSpeciesReferenceData,
  restoreSpeciesReferenceDataMock,
  SPECIES_IDS
} from '#/test-helpers/mock-species-reference-data.js'

beforeEach(() => mockSpeciesReferenceData())
afterEach(() => restoreSpeciesReferenceDataMock())

describe('#speciesSelectionController', () => {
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
      url: '/species-selection'
    })

    expect(result).toEqual(
      expect.stringContaining('Which species did you catch? |')
    )
    expect(statusCode).toBe(statusCodes.ok)
  })

  test.each([
    ['pots', 'Pots'],
    ['dredge', 'Dredge'],
    ['api-seine', 'Seine nets']
  ])(
    'Should use the selected gear in the question for %s',
    async (id, name) => {
      const state = {
        selectedGearIds: [id],
        selectedGearNamesById: { [id]: name }
      }
      const request = { yar: { get: () => state, set: vi.fn() } }
      const h = { view: vi.fn() }

      await runAsSignedInUser(() =>
        speciesSelectionController.handler(request, h)
      )

      expect(h.view).toHaveBeenCalledWith(
        'species-selection/index',
        expect.objectContaining({
          heading: `Which species did you catch with ${name.toLowerCase()}?`,
          pageTitle: `Which species did you catch with ${name.toLowerCase()}?`
        })
      )
    }
  )

  test('Should default the Back link to statistical area when no journey state exists', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/species-selection'
    })
    const $ = load(result)

    expect(
      $('[data-testid="app-page-navigation-back-link"]').attr('href')
    ).toBe('/statistical-area')
  })

  test('Should point the Back link to the alternative statistical area after the Other branch', async () => {
    const setResponse = await server.inject({
      method: 'POST',
      url: '/statistical-area',
      payload: { statisticalArea: 'other' }
    })
    const cookie = setResponse.headers['set-cookie'][0].split(';')[0]

    const { result } = await server.inject({
      method: 'GET',
      url: '/species-selection',
      headers: { cookie }
    })
    const $ = load(result)

    expect(
      $('[data-testid="app-page-navigation-back-link"]').attr('href')
    ).toBe('/statistical-area-other')
  })

  test('Should link Add species and Remove species to their respective routes', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/species-selection'
    })
    const $ = load(result)

    expect($('a[href="/add-species?return=/species-selection"]')).toHaveLength(
      1
    )
    expect(
      $('a[href="/remove-species?return=/species-selection"]')
    ).toHaveLength(1)
  })

  test('Should hide Remove species when there are no favourite species', async () => {
    const removeResponse = await server.inject({
      method: 'POST',
      url: '/remove-species',
      payload: {
        speciesIds: [SPECIES_IDS.cod, SPECIES_IDS.haddock, SPECIES_IDS.mackerel]
      }
    })
    const cookie = removeResponse.headers['set-cookie'][0].split(';')[0]

    const { result } = await server.inject({
      method: 'GET',
      url: '/species-selection',
      headers: { cookie }
    })
    const $ = load(result)

    expect($('input[type="checkbox"][name="speciesIds"]')).toHaveLength(0)
    expect($('a[href="/add-species?return=/species-selection"]')).toHaveLength(
      1
    )
    expect(
      $('a[href="/remove-species?return=/species-selection"]')
    ).toHaveLength(0)
  })

  test('Should render the 3 species checkboxes with stable ids in order', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/species-selection'
    })
    const $ = load(result)
    const checkboxes = $('input[type="checkbox"][name="speciesIds"]')

    expect(checkboxes).toHaveLength(3)
    expect(checkboxes.map((_, el) => $(el).attr('value')).get()).toEqual([
      SPECIES_IDS.cod,
      SPECIES_IDS.haddock,
      SPECIES_IDS.mackerel
    ])
  })

  test('Should hide the cod weight fields conditional when cod is not selected', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/species-selection'
    })
    const $ = load(result)

    expect(
      $('#speciesIds-conditional-1').hasClass(
        'govuk-checkboxes__conditional--hidden'
      )
    ).toBe(true)
  })

  test('Should restore previously-selected species and weights as checked/pre-filled', async () => {
    const setResponse = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '120.5'
      }
    })
    const cookie = setResponse.headers['set-cookie'][0].split(';')[0]

    const { result } = await server.inject({
      method: 'GET',
      url: '/species-selection',
      headers: { cookie }
    })
    const $ = load(result)

    expect($(`input[value="${SPECIES_IDS.cod}"]`).prop('checked')).toBe(true)
    expect($(`#weightAboveMinimum-${SPECIES_IDS.cod}`).attr('value')).toBe(
      '120.5'
    )
    expect(
      $('#speciesIds-conditional-1').hasClass(
        'govuk-checkboxes__conditional--hidden'
      )
    ).toBe(false)
  })
})

describe('#speciesSelectionSubmitController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should render the below-minimum weight field expanded when it already has a value', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightBelowMinimum-cod': '8.2'
      }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($(`#weightBelowMinimum-${SPECIES_IDS.cod}`)).toHaveLength(1)
    expect(
      $(`#weightBelowMinimum-${SPECIES_IDS.cod}-group`).hasClass(
        'govuk-visually-hidden'
      )
    ).toBe(false)
  })

  test('Should render the legally-discarded weight field expanded when it already has a value', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightDiscarded-cod': '3.1'
      }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($(`#weightDiscarded-${SPECIES_IDS.cod}`)).toHaveLength(1)
    expect(
      $(`#weightDiscarded-${SPECIES_IDS.cod}-group`).hasClass(
        'govuk-visually-hidden'
      )
    ).toBe(false)
  })

  test('Should render the js-weight-toggle links for revealing the optional weight fields', async () => {
    const { result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: { speciesIds: 'cod', speciesAction: 'continue' }
    })
    const $ = load(result)

    expect(
      $(
        `a.js-weight-toggle[data-target="weightBelowMinimum-${SPECIES_IDS.cod}-group"]`
      ).text()
    ).toBe('Add weight below minimum size retained (kg)')
    expect(
      $(
        `a.js-weight-toggle[data-target="weightDiscarded-${SPECIES_IDS.cod}-group"]`
      ).text()
    ).toBe('Add weight legally discarded (kg)')
  })

  test.each(['', '8.2', 'invalid'])(
    'Should place optional weight links below their inputs when the value is "%s"',
    async (weight) => {
      const { result } = await server.inject({
        method: 'POST',
        url: '/species-selection',
        payload: {
          speciesIds: 'cod',
          speciesAction: 'continue',
          'weightBelowMinimum-cod': weight,
          'weightDiscarded-cod': weight
        }
      })
      const $ = load(result)

      for (const field of ['weightBelowMinimum', 'weightDiscarded']) {
        const groupId = `${field}-${SPECIES_IDS.cod}-group`
        const $group = $(`#${groupId}`)
        const $link = $group.next('.app-weight-toggle').find('a')

        expect($group.find(`#${field}-${SPECIES_IDS.cod}`)).toHaveLength(1)
        expect($link).toHaveLength(1)
        expect($link.attr('data-target')).toBe(groupId)
        expect($link.text()).toBe(
          $link.attr(weight ? 'data-remove-text' : 'data-add-text')
        )
        expect($group.hasClass('govuk-visually-hidden')).toBe(!weight)
      }
    }
  )

  test('Should redirect to catch not landed when the below-minimum and legally-discarded weights are both provided', async () => {
    const { statusCode, headers } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '120.5',
        'weightBelowMinimum-cod': '8.2',
        'weightDiscarded-cod': '3.1'
      }
    })

    expect(statusCode).toBe(303)
    expect(headers.location).toBe('/catch-not-landed')
  })

  test('Should redirect to catch not landed when cod is selected with a valid weight', async () => {
    const { statusCode, headers } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '120.5'
      }
    })

    expect(statusCode).toBe(303)
    expect(headers.location).toBe('/catch-not-landed')
  })

  test('Should redirect back to check your answers when a return query is supplied', async () => {
    const { statusCode, headers } = await server.inject({
      method: 'POST',
      url: '/species-selection?return=/check-answers',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '120.5'
      }
    })

    expect(statusCode).toBe(303)
    expect(headers.location).toBe('/check-answers')
  })

  test('Should redirect to catch not landed when a non-cod species is selected with a valid weight', async () => {
    const { statusCode, headers } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'had',
        speciesAction: 'continue',
        'weightAboveMinimum-had': '4.2'
      }
    })

    expect(statusCode).toBe(303)
    expect(headers.location).toBe('/catch-not-landed')
  })

  test('Should re-render the page with an error summary when no species is selected', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: { speciesAction: 'continue' }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary')).toHaveLength(1)
    expect($('.govuk-error-summary').text()).toContain(
      'Select at least one species'
    )
    expect($('.govuk-error-summary a').attr('href')).toBe('#speciesIds')
  })

  test('Should show the no-species validation errors in Welsh', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      headers: { cookie: 'lang=cy' },
      payload: { speciesAction: 'continue' }
    })
    const $ = load(result)
    const errorText = 'Dewiswch o leiaf un rhywogaeth'

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary__title').text().trim()).toBe(
      'Mae problem wedi codi'
    )
    expect($('.govuk-error-summary a').text().trim()).toBe(errorText)
    expect($('#speciesIds-error').text()).toContain(errorText)
  })

  test('Should ignore an unknown speciesId rather than error', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: { speciesIds: 'mon', speciesAction: 'continue' }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Select at least one species'
    )
  })

  test('Should re-render with a named field error when cod is selected but the primary weight is missing', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: { speciesIds: 'cod', speciesAction: 'continue' }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Enter the weight above minimum size retained'
    )
    expect($(`#weightAboveMinimum-${SPECIES_IDS.cod}-error`)).toHaveLength(1)
  })

  test('Should re-render with a named field error when the below-minimum weight has too many decimal places', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '120.5',
        'weightBelowMinimum-cod': '12.345'
      }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Weight for atlantic cod (COD) must be a number with up to 1 decimal place'
    )
    expect($(`#weightBelowMinimum-${SPECIES_IDS.cod}-error`)).toHaveLength(1)
  })

  test('Should re-render with a named field error when the legally-discarded weight has too many decimal places', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '120.5',
        'weightDiscarded-cod': '12.345'
      }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Weight for atlantic cod (COD) must be a number with up to 1 decimal place'
    )
    expect($(`#weightDiscarded-${SPECIES_IDS.cod}-error`)).toHaveLength(1)
  })

  test('Should reject a weight of 0', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '0'
      }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Weight for atlantic cod (COD) must be more than 0kg'
    )
  })

  test('Should reject a negative weight', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '-8'
      }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Weight for atlantic cod (COD) must be more than 0kg'
    )
  })

  test('Should reject a non-numeric weight', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': 'A1'
      }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Weight for atlantic cod (COD) must be a whole number'
    )
  })

  test('Should reject a weight over 10,000kg', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '10000.1'
      }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Weight for atlantic cod (COD) must be 10,000kg or less'
    )
  })

  test('Should accept a weight of exactly 10,000kg', async () => {
    const { statusCode, headers } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '10000'
      }
    })

    expect(statusCode).toBe(303)
    expect(headers.location).toBe('/catch-not-landed')
  })

  test('Should reject when the legally-discarded weight is the same as the above-minimum weight', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '10',
        'weightDiscarded-cod': '10'
      }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Weight above minimum size retained must be higher than weight legally discarded for atlantic cod (COD)'
    )
  })

  test('Should reject when the legally-discarded weight is higher than the above-minimum weight', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '10',
        'weightDiscarded-cod': '10.5'
      }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Weight above minimum size retained must be higher than weight legally discarded for atlantic cod (COD)'
    )
  })

  test('Should accept when the legally-discarded weight is lower than the above-minimum weight', async () => {
    const { statusCode, headers } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: {
        speciesIds: 'cod',
        speciesAction: 'continue',
        'weightAboveMinimum-cod': '10.5',
        'weightDiscarded-cod': '10'
      }
    })

    expect(statusCode).toBe(303)
    expect(headers.location).toBe('/catch-not-landed')
  })

  test('Should reject an unknown speciesAction value', async () => {
    const { statusCode } = await server.inject({
      method: 'POST',
      url: '/species-selection',
      payload: { speciesIds: 'cod', speciesAction: 'not-a-real-action' }
    })

    expect(statusCode).toBe(statusCodes.badRequest)
  })
})
