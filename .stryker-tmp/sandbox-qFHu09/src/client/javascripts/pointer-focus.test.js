// @ts-nocheck
// @vitest-environment jsdom
import { initialisePointerFocus } from './pointer-focus.js'

const pointerFocusClass = 'app-pointer-focus'

describe('Pointer focus', () => {
  let input
  let button

  beforeAll(() => {
    document.body.innerHTML =
      '<input type="text" id="field" /><button type="button">Go</button>'
    input = document.getElementById('field')
    button = document.querySelector('button')
    initialisePointerFocus()
  })

  beforeEach(() => {
    document.documentElement.classList.remove(pointerFocusClass)
  })

  const press = (target, key, options = {}) =>
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, ...options })
    )

  const isPointerMode = () =>
    document.documentElement.classList.contains(pointerFocusClass)

  test('Should hide focus styles after a pointer interaction', () => {
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }))

    expect(isPointerMode()).toBe(true)
  })

  test('Should keep focus styles hidden while typing in a clicked text field', () => {
    input.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    press(input, 'a')
    press(input, 'ArrowDown')

    expect(isPointerMode()).toBe(true)
  })

  test('Should keep focus styles hidden while typing in a clicked textarea', () => {
    const textarea = document.createElement('textarea')
    document.body.append(textarea)
    textarea.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    press(textarea, 'a')

    expect(isPointerMode()).toBe(true)
    textarea.remove()
  })

  test('Should restore focus styles when navigating with Tab', () => {
    input.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    press(input, 'Tab')

    expect(isPointerMode()).toBe(false)
  })

  test('Should restore focus styles for keyboard use outside text fields', () => {
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    press(button, 'Enter')

    expect(isPointerMode()).toBe(false)
  })

  test('Should ignore modifier keys and shortcuts', () => {
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    press(button, 'Control', { ctrlKey: true })
    press(button, 'Meta')
    press(button, 'c', { metaKey: true })

    expect(isPointerMode()).toBe(true)
  })
})
