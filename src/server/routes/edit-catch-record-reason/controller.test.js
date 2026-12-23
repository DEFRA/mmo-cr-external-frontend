import { load } from 'cheerio'

import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'

describe('#editCatchRecordReasonController', () => {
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
      url: '/records/submitted-1/edit-reason'
    })

    expect(result).toEqual(
      expect.stringContaining('Why are you editing this catch record? |')
    )
    expect(statusCode).toBe(statusCodes.ok)
  })

  test('Should render the notification, reference, heading, textarea and button', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/records/submitted-1/edit-reason'
    })
    const $ = load(result)

    expect(
      $('.govuk-notification-banner__heading')
        .text()
        .replace(/\s+/g, ' ')
        .trim()
    ).toBe(
      'This catch record was submitted for a trip that ended on 22 July 2026.'
    )
    expect($('[data-testid="app-edit-reason-caption"]').text().trim()).toBe(
      'A1234520260727150815'
    )
    expect($('h1').text().trim()).toBe('Why are you editing this catch record?')
    expect($('textarea#editReason')).toHaveLength(1)
    expect($('textarea#editReason').attr('rows')).toBe('9')
    expect($('.govuk-notification-banner')).toHaveLength(1)
    expect(
      $('.govuk-notification-banner').closest('.govuk-grid-column-two-thirds')
    ).toHaveLength(1)
    expect(
      $('#editReason-hint li')
        .map((_, element) => $(element).text().trim())
        .get()
    ).toEqual([
      'what you are changing',
      'why are you changing it',
      'which office requested it, if applicable',
      'the date change was made'
    ])
    expect(
      $('.govuk-warning-text__text').text().replace(/\s+/g, ' ').trim()
    ).toBe(
      'Warning You must have a valid reason for editing this catch record. Editing a catch record without a valid reason may be an offence and could result in enforcement action.'
    )
    expect(
      $('.govuk-warning-text').prev('.govuk-form-group').find('#editReason')
    ).toHaveLength(1)
    expect($('.govuk-button').text().trim()).toBe('Save and continue')
  })

  test('Should render the Back link to Catch Record Details for the selected record', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/records/submitted-1/edit-reason'
    })
    const $ = load(result)

    expect(
      $('[data-testid="app-page-navigation-back-link"]').attr('href')
    ).toBe('/records/submitted-1')
  })

  test('Should render the Figma edit-reason content for a late record', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/records/late-1/edit-reason'
    })
    const $ = load(result)

    expect($('[data-testid="app-edit-reason-caption"]').text().trim()).toBe(
      'CC-2026-123456'
    )
    expect($('h1').text().trim()).toBe('Why are you editing this record?')
    expect($('.govuk-notification-banner')).toHaveLength(0)
  })

  test('Should 404 for an unknown record', async () => {
    const { statusCode } = await server.inject({
      method: 'GET',
      url: '/records/unknown-1/edit-reason'
    })

    expect(statusCode).toBe(statusCodes.notFound)
  })
})

describe('#editCatchRecordReasonSubmitController', () => {
  let server

  beforeAll(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterAll(async () => {
    await server.stop({ timeout: 0 })
  })

  test('Should redirect to Editing catch record on a valid reason', async () => {
    const { statusCode, headers } = await server.inject({
      method: 'POST',
      url: '/records/submitted-1/edit-reason',
      payload: { editReason: 'Corrected the recorded weight' }
    })

    expect(statusCode).toBe(303)
    expect(headers.location).toBe('/records/submitted-1/edit-review')
  })

  test('Should re-render with an accessible error when the reason is missing', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/records/submitted-1/edit-reason',
      payload: {}
    })
    const $ = load(result)

    expect(statusCode).toBe(statusCodes.badRequest)
    expect($('.govuk-error-summary')).toHaveLength(1)
    expect($('.govuk-error-summary').text()).toContain(
      'Enter the reason for editing this catch record'
    )
    expect($('.govuk-error-message')).toHaveLength(1)
    expect($('textarea#editReason').attr('aria-describedby')).toContain(
      'editReason-error'
    )
    expect($('.govuk-error-summary a').attr('href')).toBe('#editReason')
    expect($('.govuk-warning-text')).toHaveLength(1)
  })

  test('Should reject a reason longer than the maximum length', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/records/submitted-1/edit-reason',
      payload: { editReason: 'a'.repeat(201) }
    })

    expect(statusCode).toBe(statusCodes.badRequest)
    expect(load(result)('.govuk-error-message').text()).toContain(
      'Enter a reason for editing this catch record (200 characters or fewer)'
    )
  })

  test('Should accept a reason of exactly the maximum length', async () => {
    const { statusCode } = await server.inject({
      method: 'POST',
      url: '/records/submitted-1/edit-reason',
      payload: { editReason: 'a'.repeat(200) }
    })

    expect(statusCode).toBe(303)
  })

  test('Should accept a reason containing special characters and line breaks', async () => {
    const { statusCode } = await server.inject({
      method: 'POST',
      url: '/records/submitted-1/edit-reason',
      payload: {
        editReason:
          "@Corrected the weight (cod), as requested by MMO's office.\r\nRef #12/12"
      }
    })

    expect(statusCode).toBe(303)
  })

  test('Should apply the length limit after collapsing whitespace around line breaks', async () => {
    const { statusCode } = await server.inject({
      method: 'POST',
      url: '/records/submitted-1/edit-reason',
      payload: { editReason: `${'a'.repeat(198)} \r\n\t b` }
    })

    expect(statusCode).toBe(303)
  })

  test('Should reject a long run of spaces without a line break', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/records/submitted-1/edit-reason',
      payload: { editReason: `a${' '.repeat(20000)}b` }
    })

    expect(statusCode).toBe(statusCodes.badRequest)
    expect(load(result)('.govuk-error-message').text()).toContain(
      'Enter a reason for editing this catch record (200 characters or fewer)'
    )
  })

  test('Should reject a reason with characters the Catch Recording API does not accept', async () => {
    const { statusCode, result } = await server.inject({
      method: 'POST',
      url: '/records/submitted-1/edit-reason',
      payload: { editReason: 'Corrected\u200Bweight' }
    })

    expect(statusCode).toBe(statusCodes.badRequest)
    expect(load(result)('.govuk-error-message').text()).toContain(
      'Reason for editing must not include invisible or formatting characters'
    )
  })

  test('Should 404 for an unknown record on submit', async () => {
    const { statusCode } = await server.inject({
      method: 'POST',
      url: '/records/unknown-1/edit-reason',
      payload: { editReason: 'A reason' }
    })

    expect(statusCode).toBe(statusCodes.notFound)
  })

  test('Should not place the reason in the redirect query string', async () => {
    const { headers } = await server.inject({
      method: 'POST',
      url: '/records/submitted-1/edit-reason',
      payload: { editReason: 'Corrected the recorded weight' }
    })

    expect(headers.location).not.toContain('Corrected')
    expect(headers.location).not.toContain('?')
  })
})
