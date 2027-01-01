// @ts-nocheck
import {
  postcssPointerFocus,
  scopeFocusSelector
} from './postcss-pointer-focus.js'

const guard = ':where(:active, :not(.app-pointer-focus *))'

describe('postcss-pointer-focus', () => {
  test('Should scope :focus selectors so they are hidden after a pointer release', () => {
    expect(scopeFocusSelector('.govuk-input:focus')).toBe(
      `.govuk-input:focus${guard}`
    )
    expect(
      scopeFocusSelector(
        '.govuk-radios__input:focus + .govuk-radios__label::before'
      )
    ).toBe(`.govuk-radios__input:focus${guard} + .govuk-radios__label::before`)
    expect(scopeFocusSelector('a:not(:hover):not(:focus)')).toBe(
      `a:not(:hover):not(:focus${guard})`
    )
  })

  test('Should scope the accessible-autocomplete focused input class', () => {
    expect(scopeFocusSelector('.autocomplete__input--focused')).toBe(
      `.autocomplete__input--focused${guard}`
    )
  })

  test('Should leave other focus-related selectors untouched', () => {
    for (const selector of [
      '.govuk-form-group:focus-within',
      'a:focus-visible',
      '.govuk-button::-moz-focus-inner',
      '.autocomplete__option--focused'
    ]) {
      expect(scopeFocusSelector(selector)).toBe(selector)
    }
  })

  test('Should not scope a rule twice', () => {
    const rule = { selector: '.govuk-link:focus' }
    const plugin = postcssPointerFocus()

    plugin.Rule(rule)
    plugin.Rule(rule)

    expect(rule.selector).toBe(`.govuk-link:focus${guard}`)
  })
})
