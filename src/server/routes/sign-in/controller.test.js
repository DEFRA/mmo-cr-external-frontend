import { load } from 'cheerio'

import { createServer } from '#/server/server.js'
import { statusCodes } from '#/server/common/constants/status-codes.js'
import { signedOut } from '#/test-helpers/authentication.js'

describe('#signInController', () => {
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
      url: '/sign-in',
      headers: signedOut
    })

    expect(result).toEqual(expect.stringContaining('Sign in |'))
    expect(statusCode).toBe(statusCodes.ok)
  })

  test('Should render a Back link to the guidance page', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/sign-in',
      headers: signedOut
    })
    const $ = load(result)
    const $backLink = $('[data-testid="app-page-navigation-back-link"]')

    expect($backLink).toHaveLength(1)
    expect($backLink.attr('href')).toBe('/')
    expect($backLink.text().trim()).toBe('Back')

    const guidance = await server.inject({
      method: 'GET',
      url: $backLink.attr('href'),
      headers: signedOut
    })
    expect(guidance.statusCode).toBe(statusCodes.ok)
    expect(load(guidance.result)('h1').text()).toContain(
      'How to record your catch'
    )
  })

  test('Should link to the forgotten-password form', async () => {
    const { result } = await server.inject({
      method: 'GET',
      url: '/sign-in',
      headers: signedOut
    })
    const $ = load(result)

    expect($('a[href="/forgotten-password"]').text()).toBe(
      'Forgotten your password?'
    )
    expect(
      $('a[href="/forgotten-password"]').hasClass(
        'govuk-link--no-visited-state'
      )
    ).toBe(true)
  })

  test('Should show the sign-in form and help in Welsh', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/sign-in',
      headers: { ...signedOut, cookie: 'lang=cy' }
    })
    const $ = load(response.result)

    expect($('h1').text().trim()).toBe('Mewngofnodi')
    expect($('label[for="email"]').text().trim()).toBe('Cyfeiriad e-bost')
    expect($('label[for="password"]').text().trim()).toBe('Cyfrinair')
    expect($('form button').text().trim()).toBe('Mewngofnodi')
    expect($('h2').text()).toContain('Cael trafferth mewngofnodi?')
    expect($('a[href="/forgotten-password"]').text()).toBe(
      "Wedi anghofio'ch cyfrinair?"
    )
    expect($('details').text()).toContain('Creu cyfrif')
    expect($('details').text()).toContain('Perchennog llong:')
    expect($('details').text()).toContain('Sgipper neu asiant:')
  })

  test('Should show field and summary errors in Welsh', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/sign-in',
      headers: { ...signedOut, cookie: 'lang=cy' },
      payload: { email: '', password: '' }
    })
    const $ = load(response.result)

    expect(response.statusCode).toBe(400)
    expect($('.govuk-error-summary').text()).toContain('Mae problem wedi codi')
    expect($('.govuk-error-summary').text()).toContain(
      'Rhowch eich cyfeiriad e-bost'
    )
    expect($('.govuk-error-summary').text()).toContain('Rhowch eich cyfrinair')
    expect($('#email-error').text()).toContain('Rhowch eich cyfeiriad e-bost')
    expect($('#password-error').text()).toContain('Rhowch eich cyfrinair')
    expect($('#email-error .govuk-visually-hidden').text()).toBe('Gwall:')
    expect($('#password-error .govuk-visually-hidden').text()).toBe('Gwall:')
  })

  describe('Sign in form', () => {
    let $

    beforeAll(async () => {
      const { result } = await server.inject({
        method: 'GET',
        url: '/sign-in',
        headers: signedOut
      })
      $ = load(result)
    })

    test('Should render the expected heading', () => {
      expect($('[data-testid="app-heading-title"]').text().trim()).toBe(
        'Sign in'
      )
    })

    test('Should render an email input with the expected attributes and label', () => {
      const $email = $('input#email')

      expect($email.attr('type')).toBe('email')
      expect($email.attr('name')).toBe('email')
      expect($email.attr('autocomplete')).toBe('username')
      expect($email.attr('value')).toBeUndefined()
      expect($('label[for="email"]').text().trim()).toBe('Email address')
    })

    test('Should render a password input with the expected attributes and label', () => {
      const $password = $('input#password')

      expect($password.attr('type')).toBe('password')
      expect($password.attr('name')).toBe('password')
      expect($password.attr('autocomplete')).toBe('current-password')
      expect($password.attr('value')).toBeUndefined()
      expect($('label[for="password"]').text().trim()).toBe('Password')
    })

    test('Should render a Sign in submit button', () => {
      expect($('form button, form input[type="submit"]').text().trim()).toBe(
        'Sign in'
      )
    })

    test('Should render the "Having trouble signing in?" heading', () => {
      expect(
        $('h2').filter(
          (_i, el) => $(el).text().trim() === 'Having trouble signing in?'
        )
      ).toHaveLength(1)
    })

    test('Should show the account registration guidance collapsed', () => {
      const $details = $('details.govuk-details')

      expect($details.attr('open')).toBeUndefined()
      expect($details.find('summary').text().trim()).toBe('Create an account')
      expect($details.text()).toContain(
        'You will receive an email invitation to register when your vessel is added to the system.'
      )
      expect($details.text()).toContain(
        'Ask your vessel owner to add you. They can do this from their account.'
      )
    })
  })
})
