import { load } from 'cheerio'

import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import {
  mockGearsReferenceData,
  restoreGearsReferenceDataMock
} from '#/test-helpers/mock-gears-reference-data.js'
import { seedFavouriteGears } from '#/test-helpers/seed-favourite-gears.js'

function nextCookie(response, previousCookie) {
  const setCookie = response.headers['set-cookie']
  return setCookie ? setCookie[0].split(';')[0] : previousCookie
}

// Default favourites cannot be added again, so remove one before re-adding it.
async function cookieWithoutFavourite(server, gearIds) {
  const response = await server.inject({
    method: 'POST',
    url: '/remove-gear',
    payload: { gearIds }
  })
  return nextCookie(response)
}

beforeEach(() => mockGearsReferenceData())
afterEach(() => restoreGearsReferenceDataMock())

describe('#addGearController', () => {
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
      url: '/add-gear'
    })

    expect(result).toEqual(expect.stringContaining('What gear did you use? |'))
    expect(statusCode).toBe(statusCodes.ok)
  })

  test('Should render the reference number as the caption and the question as the page heading', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/add-gear'
    })
    const $ = load(result)

    expect($('h1').text()).toContain('What gear did you use?')
    expect($('[data-testid="app-add-gear-caption"]').text().trim()).toBe(
      'A1234520260727150815'
    )
  })

  test('Should render the search input with a placeholder and no separate field label', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/add-gear'
    })
    const $ = load(result)

    expect($('#gear').attr('placeholder')).toBe(
      'Start typing to display the list'
    )
    expect($('#gear').attr('data-show-all-on-focus')).toBeUndefined()
    expect($('#gear').attr('data-min-length')).toBe('1')
    expect($('#gear').attr('aria-expanded')).toBe('false')
    expect($('#gear-results').attr('hidden')).toBeDefined()
    expect($('body').text()).not.toContain('Gear type')
  })

  test('Should render the Back link to the gear selection page', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/add-gear'
    })
    const $ = load(result)

    expect(
      $('[data-testid="app-page-navigation-back-link"]').attr('href')
    ).toBe('/gear-selection')
  })

  test('Should point Back to the account when Add gear was opened from the account', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/add-gear?return=/account'
    })
    const $ = load(result)

    expect(
      $('[data-testid="app-page-navigation-back-link"]').attr('href')
    ).toBe('/account')
  })

  test('Should list catalogue gear not already favourited in the search data', async () => {
    const favouriteCookie = await seedFavouriteGears(server)
    const { result } = await server.inject({
      method: 'GET',
      url: '/add-gear',
      headers: { cookie: favouriteCookie }
    })
    const $ = load(result)
    const labels = JSON.parse($('[data-port-search-data]').text())

    expect(labels).toContain('Set net')
    expect(labels).toContain('Drifting longlines')
    expect(labels).toContain('Nets (Gillnets and Trammels)')
    expect(labels).not.toContain('Beam trawl')
  })
})

describe('#addGearSubmitController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should re-render with an error summary when the field is empty', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/add-gear',
      payload: { gear: '' }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Select the gear you want to add'
    )
  })

  test('Should re-render with an error summary for an unrecognised gear name', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/add-gear',
      payload: { gear: 'Not a real gear type' }
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary').text()).toContain(
      'Select the gear you want to add'
    )
  })

  test('Should add the matched gear to favourites and redirect to gear selection', async () => {
    const setResponse = await server.inject({
      method: 'POST',
      url: '/add-gear',
      payload: { gear: 'Set net' }
    })

    expect(setResponse.statusCode).toBe(303)
    expect(setResponse.headers.location).toBe('/gear-selection')

    const cookie = setResponse.headers['set-cookie'][0].split(';')[0]
    const { result } = await server.inject({
      method: 'GET',
      url: '/gear-selection',
      headers: { cookie }
    })
    const $ = load(result)

    expect($('input[value="set-net"]')).toHaveLength(1)
  })

  test('Should match gear names case-insensitively and not add duplicates', async () => {
    const first = await server.inject({
      method: 'POST',
      url: '/add-gear',
      payload: { gear: 'set net' }
    })
    let cookie = nextCookie(first)

    const confirm = await server.inject({
      method: 'POST',
      url: '/add-gear',
      payload: {},
      headers: { cookie }
    })
    cookie = nextCookie(confirm, cookie)

    await server.inject({
      method: 'POST',
      url: '/add-gear',
      payload: { gear: 'Set net' },
      headers: { cookie }
    })

    const { result } = await server.inject({
      method: 'GET',
      url: '/gear-selection',
      headers: { cookie }
    })
    const $ = load(result)

    expect($('input[value="set-net"]')).toHaveLength(1)
  })

  test('Should redirect back to check your answers when a return query is supplied', async () => {
    const { statusCode, headers } = await server.inject({
      method: 'POST',
      url: '/add-gear?return=/check-answers',
      payload: { gear: 'Tangle net' }
    })

    expect(statusCode).toBe(303)
    expect(headers.location).toBe('/check-answers')
  })

  test('Should add gear to favourites without asking its measurements', async () => {
    const addResponse = await server.inject({
      method: 'POST',
      url: '/add-gear',
      payload: { gear: 'Dredge' },
      headers: { cookie: await cookieWithoutFavourite(server, 'dredge') }
    })

    expect(addResponse.statusCode).toBe(303)
    expect(addResponse.headers.location).toBe('/gear-selection')

    // Measurements are asked when the gear is used on a trip.
    const { result } = await server.inject({
      method: 'GET',
      url: '/gear-selection',
      headers: { cookie: nextCookie(addResponse) }
    })
    const $ = load(result)
    expect($('input[value="dredge"]')).toHaveLength(1)
    expect($('#dredge-numberOfDredges').val()).toBeUndefined()
  })

  test('Should add favourite gear whose measurements are all per-trip without a measurement page', async () => {
    const addResponse = await server.inject({
      method: 'POST',
      url: '/add-gear',
      payload: { gear: 'Handlines and pole lines (hand operated)' },
      headers: {
        cookie: await cookieWithoutFavourite(server, 'handlines-pole-lines')
      }
    })

    expect(addResponse.statusCode).toBe(303)
    expect(addResponse.headers.location).toBe('/gear-selection')
    const { result } = await server.inject({
      method: 'GET',
      url: '/gear-selection',
      headers: { cookie: nextCookie(addResponse) }
    })
    expect(load(result)('input[value="handlines-pole-lines"]')).toHaveLength(1)
  })

  test('Should show "no details required" for gear with no measurements and save it on confirm', async () => {
    const addResponse = await server.inject({
      method: 'POST',
      url: '/add-gear',
      payload: { gear: 'Miscellaneous gear (diving)' },
      headers: {
        cookie: await cookieWithoutFavourite(
          server,
          'miscellaneous-gear-diving'
        )
      }
    })
    const cookie = nextCookie(addResponse)
    expect(addResponse.statusCode).toBe(303)
    expect(addResponse.headers.location).toBe('/gear-selection')

    const gearSelectionResponse = await server.inject({
      method: 'GET',
      url: '/gear-selection',
      headers: { cookie }
    })
    expect(
      load(gearSelectionResponse.result)(
        'input[value="miscellaneous-gear-diving"]'
      )
    ).toHaveLength(1)
  })

  test('Should ask the trip measurements for new favourite gear with mesh size first', async () => {
    const addResponse = await server.inject({
      method: 'POST',
      url: '/add-gear',
      payload: { gear: 'Bottom otter trawl' },
      headers: {
        cookie: await cookieWithoutFavourite(server, 'bottom-otter-trawl')
      }
    })
    expect(addResponse.headers.location).toBe('/gear-selection')

    const { result } = await server.inject({
      method: 'GET',
      url: '/gear-selection',
      headers: { cookie: nextCookie(addResponse) }
    })
    const $ = load(result)

    expect(
      $('input[id^="bottom-otter-trawl-"]')
        .map((_i, el) => $(el).attr('id'))
        .get()
    ).toEqual([
      'bottom-otter-trawl-meshSize',
      'bottom-otter-trawl-numberOfTrawlNets'
    ])
  })

  test('Should honour a return query when adding gear to favourites', async () => {
    const addResponse = await server.inject({
      method: 'POST',
      url: '/add-gear?return=/check-answers',
      payload: { gear: 'Dredge' },
      headers: { cookie: await cookieWithoutFavourite(server, 'dredge') }
    })

    expect(addResponse.statusCode).toBe(303)
    expect(addResponse.headers.location).toBe('/check-answers')
  })

  test('Should reject a gear that is already a favourite without creating a duplicate', async () => {
    const addResponse = await server.inject({
      method: 'POST',
      url: '/add-gear?return=/account',
      payload: { gear: 'Dredge' },
      headers: { cookie: await cookieWithoutFavourite(server, 'dredge') }
    })
    let cookie = nextCookie(addResponse)

    const repeatResponse = await server.inject({
      method: 'POST',
      url: '/add-gear?return=/account',
      payload: { gear: 'Dredge' },
      headers: { cookie }
    })
    cookie = nextCookie(repeatResponse, cookie)
    const $error = load(repeatResponse.result)

    expect(repeatResponse.statusCode).toBe(statusCodes.badRequest)
    expect($error('.govuk-error-summary').text()).toContain(
      'Dredge has already been added to your gear'
    )

    const { result } = await server.inject({
      method: 'GET',
      url: '/gear-selection',
      headers: { cookie }
    })
    const $ = load(result)

    expect($('input[value="dredge"]')).toHaveLength(1)
    expect($('#numberOfDredges')).toHaveLength(0)
  })

  test('Should return to the account after adding gear from the account', async () => {
    const addResponse = await server.inject({
      method: 'POST',
      url: '/add-gear?return=/account',
      payload: { gear: 'Dredge' },
      headers: { cookie: await cookieWithoutFavourite(server, 'dredge') }
    })

    expect(addResponse.statusCode).toBe(303)
    expect(addResponse.headers.location).toBe('/account')
  })
})

describe('#addGearSubmitController with fixed measurements', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  beforeEach(() => {
    restoreGearsReferenceDataMock()
    mockGearsReferenceData({ fixedMeasurementIds: ['numberOfDredges'] })
  })

  async function startAddingDredge() {
    const addResponse = await server.inject({
      method: 'POST',
      url: '/add-gear?return=/account',
      payload: { gear: 'Dredge' },
      headers: { cookie: await cookieWithoutFavourite(server, 'dredge') }
    })
    return { addResponse, cookie: nextCookie(addResponse) }
  }

  test('Should ask only the fixed measurements when adding gear to favourites', async () => {
    const { addResponse, cookie } = await startAddingDredge()

    expect(addResponse.statusCode).toBe(303)
    expect(addResponse.headers.location).toBe(
      '/add-gear?return=%2Faccount&step=measurements'
    )

    const { result } = await server.inject({
      method: 'GET',
      url: addResponse.headers.location,
      headers: { cookie }
    })
    const $ = load(result)

    expect($('h1').text()).toContain('Enter the measurements for dredge')
    expect($('#numberOfDredges')).toHaveLength(1)
    expect($('#numberOfTimesShot')).toHaveLength(0)
  })

  test('Should require the fixed measurement before saving the favourite', async () => {
    const { addResponse, cookie } = await startAddingDredge()

    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: addResponse.headers.location,
      payload: { numberOfDredges: '' },
      headers: { cookie }
    })

    expect(statusCode).toBe(statusCodes.badRequest)
    expect(load(result)('.govuk-error-summary').text()).toContain(
      'Enter the number of dredges'
    )
  })

  test('Should save the fixed measurement with the favourite and ask only per-trip measurements on the trip', async () => {
    const { addResponse, cookie } = await startAddingDredge()
    const saveResponse = await server.inject({
      method: 'POST',
      url: addResponse.headers.location,
      payload: { numberOfDredges: '2' },
      headers: { cookie }
    })

    expect(saveResponse.statusCode).toBe(303)
    expect(saveResponse.headers.location).toBe('/account')

    const { result } = await server.inject({
      method: 'GET',
      url: '/gear-selection',
      headers: { cookie: nextCookie(saveResponse, cookie) }
    })
    const $ = load(result)

    expect($('input[value="dredge"]')).toHaveLength(1)
    expect($('body').text()).toContain('Number of dredges: 2')
    expect($('#dredge-numberOfDredges')).toHaveLength(0)
    expect($('#dredge-numberOfTimesShot')).toHaveLength(1)
  })
})
